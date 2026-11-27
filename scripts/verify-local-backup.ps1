[CmdletBinding()]
param([Parameter(Mandatory = $true)][string]$BackupDirectory)

$ErrorActionPreference = 'Stop'
$directory = (Resolve-Path -LiteralPath $BackupDirectory).Path
$manifestPath = Join-Path $directory 'manifest.json'
if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) { throw 'manifest.json ausente.' }

$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
foreach ($file in $manifest.files) {
    $filePath = Join-Path $directory $file.name
    if (-not (Test-Path -LiteralPath $filePath -PathType Leaf)) { throw "Arquivo ausente: $($file.name)" }
    $actual = Get-FileHash -LiteralPath $filePath -Algorithm SHA256
    if ($actual.Hash -ne $file.sha256) { throw "SHA-256 divergente: $($file.name)" }
    Write-Output "SHA256_OK=$($file.name)"
}

$dump = Join-Path $directory 'treinador_ruan.postgres.dump'
$n8nArchive = Join-Path $directory 'n8n_local_data.tar.gz'
if (-not (Test-Path -LiteralPath $dump -PathType Leaf)) { throw 'Dump PostgreSQL ausente.' }
if (-not (Test-Path -LiteralPath $n8nArchive -PathType Leaf)) { throw 'Arquivo n8n ausente.' }

$testDatabase = 'restore_verify_' + [guid]::NewGuid().ToString('N').Substring(0, 12)
$postgresDumpPath = "/tmp/$testDatabase.dump"
$restoreTag = 'n8n-restore-verify-' + [guid]::NewGuid().ToString('N').Substring(0, 12)
$remoteArchive = "/tmp/$restoreTag.tar.gz"
$remoteDirectory = "/tmp/$restoreTag"
$remoteVerifier = "/tmp/$restoreTag.cjs"
$remoteDecrypted = "/tmp/$restoreTag.credentials.decrypted.json"
$remoteUserFolder = "/tmp/$restoreTag/user"
$remoteServerLog = "/tmp/$restoreTag/server.log"
$remoteServerPid = "/tmp/$restoreTag/server.pid"
$localVerifier = Join-Path $env:TEMP ($restoreTag + '.cjs')
$databaseCreated = $false
$isolatedServerStarted = $false

$verifierSource = @"
const fs = require("fs");
const path = require("path");
const sqlite3 = require("/usr/local/lib/node_modules/n8n/node_modules/sqlite3");

function findDatabase(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const candidate = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const found = findDatabase(candidate);
      if (found) return found;
    } else if (entry.isFile() && entry.name === "database.sqlite") {
      return candidate;
    }
  }
  return null;
}

const databasePath = findDatabase(process.argv[2]);
if (!databasePath) throw new Error("database.sqlite não encontrado no backup extraído.");

const database = new sqlite3.Database(databasePath, sqlite3.OPEN_READONLY, error => {
  if (error) throw error;
  database.get("PRAGMA quick_check", (checkError, check) => {
    if (checkError) throw checkError;
    if (!check || check.quick_check !== "ok") throw new Error("Integridade SQLite inválida.");
    database.all("SELECT name FROM sqlite_master WHERE type = 'table'", (tablesError, tables) => {
      if (tablesError) throw tablesError;
      const tableNames = new Set(tables.map(table => table.name));
      for (const table of ["workflow_entity", "credentials_entity"]) {
        if (!tableNames.has(table)) throw new Error("Tabela n8n ausente: " + table);
      }
      database.all("SELECT name, active FROM workflow_entity", (workflowsError, workflows) => {
        if (workflowsError) throw workflowsError;
        const expected = [
          "Treinador Ruan - WhatsApp Outbox Worker",
          "Treinador Ruan - API Health Monitor"
        ];
        const missing = expected.filter(name => !workflows.some(workflow => workflow.name === name));
        if (missing.length) throw new Error("Workflows esperados ausentes: " + missing.join(", "));
        if (workflows.some(workflow => Number(workflow.active) !== 0)) {
          throw new Error("Um workflow protegido está ativo no backup.");
        }
        database.get(
          "SELECT COUNT(*) AS total, MIN(length(data)) AS min_payload FROM credentials_entity",
          (credentialsError, summary) => {
            if (credentialsError) throw credentialsError;
            if (!summary || Number(summary.total) < 1 || Number(summary.min_payload) < 16) {
              throw new Error("Payload criptografado de credenciais ausente ou inválido.");
            }
            console.log(JSON.stringify({
              sqlite_integrity: check.quick_check,
              workflow_count: workflows.length,
              expected_workflows_verified: expected.length,
              expected_workflows_inactive: true,
              credential_count: Number(summary.total),
              encrypted_payloads_present: true,
              secret_values_disclosed: false,
              isolated_restore: true
            }));
            database.close();
          }
        );
      });
    });
  });
});
"@

try {
    docker cp $dump "treinador-ruan-postgres:$postgresDumpPath"
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao copiar dump para validação.' }
    docker exec treinador-ruan-postgres createdb -U treinador_ruan $testDatabase
    if ($LASTEXITCODE -ne 0) { throw 'Não foi possível criar banco temporário para restore.' }
    $databaseCreated = $true
    docker exec treinador-ruan-postgres pg_restore -U treinador_ruan --exit-on-error --no-owner --no-privileges -d $testDatabase $postgresDumpPath
    if ($LASTEXITCODE -ne 0) { throw 'Restore PostgreSQL em banco temporário falhou.' }
    $tableCount = docker exec treinador-ruan-postgres psql -U treinador_ruan -d $testDatabase -Atc "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public'"
    if ($LASTEXITCODE -ne 0 -or [int]$tableCount -lt 1) { throw 'Nenhuma tabela pública encontrada após restore.' }
    Write-Output "POSTGRES_RESTORE_TEST_OK TABLES=$tableCount"

    docker cp $n8nArchive "treinador-ruan-n8n-local:$remoteArchive"
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao copiar arquivo n8n para validação.' }
    docker exec treinador-ruan-n8n-local sh -lc "mkdir -p '$remoteDirectory' && tar -xzf '$remoteArchive' -C '$remoteDirectory'"
    if ($LASTEXITCODE -ne 0) { throw 'Extração do backup n8n em diretório isolado falhou.' }

    Set-Content -LiteralPath $localVerifier -Value $verifierSource -Encoding UTF8
    docker cp $localVerifier "treinador-ruan-n8n-local:$remoteVerifier"
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao copiar verificador n8n.' }
    docker exec treinador-ruan-n8n-local node $remoteVerifier $remoteDirectory
    if ($LASTEXITCODE -ne 0) { throw 'Validação SQLite/workflows/credenciais do backup n8n falhou.' }

    $findDatabaseScript = "const fs=require('fs'),path=require('path');function f(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory()){const x=f(p);if(x)return x}else if(e.isFile()&&e.name==='database.sqlite')return p}return null};const p=f(process.argv[1]);if(!p)process.exit(2);process.stdout.write(p)"
    $isolatedDatabase = docker exec treinador-ruan-n8n-local node -e $findDatabaseScript $remoteDirectory
    if ($LASTEXITCODE -ne 0 -or -not $isolatedDatabase) { throw 'Não foi possível localizar o banco n8n isolado.' }

    $encryptionKeyLine = Select-String -LiteralPath 'infra\n8n\.env.local' -Pattern '^N8N_ENCRYPTION_KEY=(.+)$' | Select-Object -First 1
    if (-not $encryptionKeyLine) { throw 'N8N_ENCRYPTION_KEY não encontrada no ambiente local.' }
    $localEncryptionKey = $encryptionKeyLine.Matches[0].Groups[1].Value.Trim().Trim('"').Trim("'")
    if ($localEncryptionKey.Length -lt 32) { throw 'N8N_ENCRYPTION_KEY local ausente ou inválida.' }
    $localKeyBytes = [System.Text.Encoding]::UTF8.GetBytes($localEncryptionKey)
    $sha256 = [System.Security.Cryptography.SHA256]::Create()
    try { $localKeyHash = [BitConverter]::ToString($sha256.ComputeHash($localKeyBytes)).Replace('-', '') } finally { $sha256.Dispose() }

    $dpapiPath = Join-Path $directory 'n8n-encryption-key.dpapi'
    if (-not (Test-Path -LiteralPath $dpapiPath -PathType Leaf)) { throw 'Arquivo DPAPI da chave n8n ausente.' }
    $dpapiSecureKey = ConvertTo-SecureString -String (Get-Content -LiteralPath $dpapiPath -Raw) -ErrorAction Stop
    $dpapiPointer = [IntPtr]::Zero
    try {
        $dpapiPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($dpapiSecureKey)
        $dpapiPlainKey = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($dpapiPointer)
        $dpapiBytes = [System.Text.Encoding]::UTF8.GetBytes($dpapiPlainKey)
        $sha256 = [System.Security.Cryptography.SHA256]::Create()
        try { $dpapiKeyHash = [BitConverter]::ToString($sha256.ComputeHash($dpapiBytes)).Replace('-', '') } finally { $sha256.Dispose() }
        if ($dpapiKeyHash -ne $localKeyHash) { throw 'A chave DPAPI do backup não corresponde à chave configurada localmente.' }
    } finally {
        if ($dpapiPointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($dpapiPointer) }
        $dpapiPlainKey = $null
        $dpapiSecureKey = $null
        $dpapiBytes = $null
    }
    Write-Output 'N8N_DPAPI_KEY_MATCH_OK'

    $containerKeyHash = docker exec treinador-ruan-n8n-local node -e "const c=require('crypto');const k=process.env.N8N_ENCRYPTION_KEY||'';if(k.length<32)process.exit(3);process.stdout.write(c.createHash('sha256').update(k).digest('hex').toUpperCase())"
    if ($LASTEXITCODE -ne 0 -or $containerKeyHash.Trim() -ne $localKeyHash) {
        throw 'A chave DPAPI restaurada não corresponde à chave carregada pelo n8n.'
    }
    Write-Output 'N8N_ENCRYPTION_KEY_MATCH_OK'

    docker exec treinador-ruan-n8n-local node -e "const net=require('net');const ports=[17891,17892];let i=0;function next(){if(i===ports.length)return process.exit(0);const p=ports[i++],s=net.createServer();s.once('error',()=>process.exit(1));s.listen(p,'127.0.0.1',()=>s.close(next))}next()"
    if ($LASTEXITCODE -ne 0) { throw 'Portas temporarias 17891/17892 ocupadas; restore isolado cancelado.' }

    $startCommand = 'mkdir -p ' + $remoteUserFolder + '; export DB_TYPE=sqlite DB_SQLITE_DATABASE=' + $isolatedDatabase + ' N8N_USER_FOLDER=' + $remoteUserFolder + ' N8N_PORT=17891 N8N_LISTEN_ADDRESS=127.0.0.1 N8N_RUNNERS_ENABLED=false N8N_RUNNERS_BROKER_PORT=17892 N8N_DIAGNOSTICS_ENABLED=false N8N_PERSONALIZATION_ENABLED=false N8N_TEMPLATES_ENABLED=false; nohup n8n start > ' + $remoteServerLog + ' 2>&1 & echo $! > ' + $remoteServerPid
    docker exec -d treinador-ruan-n8n-local sh -lc $startCommand
    if ($LASTEXITCODE -ne 0) { throw 'Nao foi possivel iniciar o n8n isolado.' }
    $isolatedServerStarted = $true

    $isolatedHealthy = $false
    for ($attempt = 0; $attempt -lt 35; $attempt++) {
        Start-Sleep -Seconds 2
        docker exec treinador-ruan-n8n-local node -e "fetch('http://127.0.0.1:17891/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
        if ($LASTEXITCODE -eq 0) { $isolatedHealthy = $true; break }
    }
    if (-not $isolatedHealthy) { throw 'A instancia n8n restaurada nao ficou healthy.' }
    Write-Output 'N8N_ISOLATED_SERVER_HEALTHY_OK'
    docker exec -e 'DB_TYPE=sqlite' -e "DB_SQLITE_DATABASE=$isolatedDatabase" treinador-ruan-n8n-local n8n export:credentials --all --decrypted --output=$remoteDecrypted
    if ($LASTEXITCODE -ne 0) { throw 'n8n não conseguiu descriptografar as credenciais do backup isolado.' }
    $credentialValidation = "const fs=require('fs');const x=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));if(!Array.isArray(x)||x.length<1||!x.every(c=>c&&typeof c.data==='object'&&c.data!==null))throw Error('Estrutura descriptografada inválida');console.log(JSON.stringify({credential_count:x.length,decryption_succeeded:true,secret_values_disclosed:false}));"
    docker exec treinador-ruan-n8n-local node -e $credentialValidation $remoteDecrypted
    if ($LASTEXITCODE -ne 0) { throw 'A estrutura das credenciais descriptografadas não passou na validação.' }
    Write-Output 'N8N_CREDENTIAL_DECRYPTION_TEST_OK'
    Write-Output 'N8N_ISOLATED_RESTORE_TEST_OK'
    Write-Output 'VERIFICATION_OK'
}
finally {
    if ($databaseCreated) { docker exec treinador-ruan-postgres dropdb -U treinador_ruan --if-exists $testDatabase | Out-Null }
    docker exec -u 0 treinador-ruan-postgres rm -f $postgresDumpPath | Out-Null
    if ($isolatedServerStarted) {
        $stopCommand = 'if [ -f ' + $remoteServerPid + ' ]; then kill $(cat ' + $remoteServerPid + ') 2>/dev/null || true; fi'
        docker exec treinador-ruan-n8n-local sh -lc $stopCommand 2>$null | Out-Null
    }
    docker exec -u 0 treinador-ruan-n8n-local sh -lc "rm -rf '$remoteDirectory' '$remoteArchive' '$remoteVerifier' '$remoteDecrypted'" | Out-Null
    Remove-Item -LiteralPath $localVerifier -Force -ErrorAction SilentlyContinue
}



