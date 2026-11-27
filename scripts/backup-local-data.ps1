[CmdletBinding()]
param(
    [string]$BackupRoot = (Join-Path (Split-Path -Parent $PSScriptRoot) 'backups/local'),
    [int]$RetentionDays = 14
)

$ErrorActionPreference = 'Stop'
if ($RetentionDays -lt 1 -or $RetentionDays -gt 365) {
    throw 'RetentionDays deve estar entre 1 e 365.'
}

$projectRoot = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $projectRoot 'infra/n8n/.env.local'
$composeFile = Join-Path $projectRoot 'infra/n8n/docker-compose.local.yml'
if (-not (Test-Path (Join-Path $projectRoot 'docker-compose.yml')) -or
    -not (Test-Path $composeFile) -or
    -not (Test-Path $envFile)) {
    throw 'Compose ou .env.local não encontrado.'
}

$keyLines = @(Get-Content -LiteralPath $envFile | Where-Object { $_ -match '^N8N_ENCRYPTION_KEY=' })
if ($keyLines.Count -ne 1) {
    throw "Esperada exatamente uma N8N_ENCRYPTION_KEY; encontradas $($keyLines.Count)."
}
$keyValue = ($keyLines[0] -split '=', 2)[1].Trim()
if ($keyValue.Length -lt 32) {
    throw 'N8N_ENCRYPTION_KEY inválida; backup seguro cancelado.'
}

$hashAlgorithm = [System.Security.Cryptography.SHA256]::Create()
try {
    $localKeyHash = [BitConverter]::ToString(
        $hashAlgorithm.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($keyValue))
    ).Replace('-', '')
} finally {
    $hashAlgorithm.Dispose()
}

$containerKeyHash = docker exec treinador-ruan-n8n-local node -e "const c=require('crypto');const k=process.env.N8N_ENCRYPTION_KEY||'';if(k.length<32)process.exit(3);process.stdout.write(c.createHash('sha256').update(k).digest('hex').toUpperCase())"
if ($LASTEXITCODE -ne 0 -or $containerKeyHash.Trim() -ne $localKeyHash) {
    throw 'A chave do .env.local não corresponde à chave carregada pelo n8n; backup cancelado para evitar uma cópia irrecuperável.'
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$destination = Join-Path $BackupRoot $stamp
if (Test-Path -LiteralPath $destination) {
    throw "Diretório de backup já existe: $destination"
}
New-Item -ItemType Directory -Force -Path $destination | Out-Null
$destinationCreated = $true
$currentUser = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$pgTempPath = '/tmp/treinador_ruan.dump'
$n8nTempPath = '/tmp/n8n_local_data.tar.gz'

try {
    & icacls $destination /inheritance:r /grant:r "$($currentUser):(OI)(CI)F" '*S-1-5-32-544:(OI)(CI)F' | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw 'Não foi possível restringir ACL do backup.'
    }

    $pgDump = Join-Path $destination 'treinador_ruan.postgres.dump'
    docker exec treinador-ruan-postgres pg_dump -U treinador_ruan -d treinador_ruan -Fc -Z 6 -f $pgTempPath
    if ($LASTEXITCODE -ne 0) { throw 'pg_dump falhou.' }
    docker cp "treinador-ruan-postgres:$pgTempPath" $pgDump
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $pgDump)) {
        throw 'Falha ao copiar dump PostgreSQL.'
    }

    $n8nArchive = Join-Path $destination 'n8n_local_data.tar.gz'
    docker exec treinador-ruan-n8n-local tar -czf $n8nTempPath -C /home/node/.n8n .
    if ($LASTEXITCODE -ne 0) { throw 'Não foi possível compactar o volume n8n.' }
    docker cp "treinador-ruan-n8n-local:$n8nTempPath" $n8nArchive
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $n8nArchive)) {
        throw 'Não foi possível copiar o backup n8n.'
    }

    $secureKey = ConvertTo-SecureString -String $keyValue -AsPlainText -Force
    $encryptedKey = ConvertFrom-SecureString -SecureString $secureKey
    $keyBackupPath = Join-Path $destination 'n8n-encryption-key.dpapi'
    Set-Content -LiteralPath $keyBackupPath -Value $encryptedKey -NoNewline

    $manifest = [ordered]@{
        createdAt = (Get-Date).ToString('o')
        hostname = $env:COMPUTERNAME
        postgresDatabase = 'treinador_ruan'
        n8nVolume = 'treinador-ruan-n8n-local_n8n_local_data'
        files = @(
            [ordered]@{
                name = 'treinador_ruan.postgres.dump'
                sha256 = (Get-FileHash -LiteralPath $pgDump -Algorithm SHA256).Hash
                bytes = (Get-Item -LiteralPath $pgDump).Length
            },
            [ordered]@{
                name = 'n8n_local_data.tar.gz'
                sha256 = (Get-FileHash -LiteralPath $n8nArchive -Algorithm SHA256).Hash
                bytes = (Get-Item -LiteralPath $n8nArchive).Length
            },
            [ordered]@{
                name = 'n8n-encryption-key.dpapi'
                sha256 = (Get-FileHash -LiteralPath $keyBackupPath -Algorithm SHA256).Hash
                bytes = (Get-Item -LiteralPath $keyBackupPath).Length
            }
        )
        note = 'Encryption key protegida com DPAPI para o usuário Windows atual; restauração requer a mesma conta e máquina. Mantenha também cópia externa em gerenciador de segredos.'
    }

    $manifest | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $destination 'manifest.json') -Encoding UTF8
    Write-Output "BACKUP_OK=$destination"
    Write-Output "POSTGRES_BYTES=$((Get-Item -LiteralPath $pgDump).Length)"
    Write-Output "N8N_BYTES=$((Get-Item -LiteralPath $n8nArchive).Length)"
} catch {
    if ($destinationCreated -and (Test-Path -LiteralPath $destination)) {
        Remove-Item -LiteralPath $destination -Recurse -Force
    }
    throw
} finally {
    docker exec -u 0 treinador-ruan-postgres rm -f $pgTempPath | Out-Null
    docker exec -u 0 treinador-ruan-n8n-local rm -f $n8nTempPath | Out-Null
    $keyValue = $null
    $secureKey = $null
    $encryptedKey = $null
}

Get-ChildItem -LiteralPath $BackupRoot -Directory |
    Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$RetentionDays) } |
    ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force }
