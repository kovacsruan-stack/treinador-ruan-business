[CmdletBinding()]
param([string]$ProjectRoot = (Split-Path -Parent $PSScriptRoot))
$ErrorActionPreference = 'Stop'
$ProjectRoot = (Resolve-Path $ProjectRoot).Path
$envFile = Join-Path $ProjectRoot '.env'
$entrypoint = Join-Path $ProjectRoot 'dist/src/main.js'
$logDirectory = Join-Path $ProjectRoot 'logs'
if (-not (Test-Path $envFile)) { throw 'Arquivo .env não encontrado.' }
if (-not (Test-Path $entrypoint)) { throw 'Build ausente. Execute npm run build antes de iniciar a API.' }
$envLines = Get-Content -LiteralPath $envFile
$internalKeyLine = $envLines | Where-Object { $_ -match '^INTERNAL_API_KEY=' } | Select-Object -First 1
if (-not $internalKeyLine -or (($internalKeyLine -split '=', 2)[1]).Trim().Length -lt 32) { throw 'INTERNAL_API_KEY ausente ou menor que 32 caracteres.' }
$portLine = $envLines | Where-Object { $_ -match '^PORT=' } | Select-Object -First 1
$port = if ($portLine) { [int](($portLine -split '=', 2)[1]).Trim() } else { 3000 }
$listener = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -First 1
if ($listener) { Write-Output "API já está escutando na porta $port (PID $($listener.OwningProcess))." }
else {
    New-Item -ItemType Directory -Force -Path $logDirectory | Out-Null
    $stdout = Join-Path $logDirectory 'api-prod.out.log'
    $stderr = Join-Path $logDirectory 'api-prod.err.log'
    $process = Start-Process -FilePath 'node.exe' -ArgumentList ('"' + $entrypoint + '"') -WorkingDirectory $ProjectRoot -WindowStyle Hidden -RedirectStandardOutput $stdout -RedirectStandardError $stderr -PassThru
    $ready = $false
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
        Start-Sleep -Seconds 1
        $listener = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($listener) { $ready = $true; break }
        if ($process.HasExited) { break }
    }
    if (-not $ready) {
        $tail = if (Test-Path $stderr) { (Get-Content $stderr -Tail 20) -join [Environment]::NewLine } else { 'Sem log de erro disponível.' }
        throw "API não iniciou. $tail"
    }
    Write-Output "API iniciada (PID $($listener.OwningProcess)) na porta $port."
}
$composeFile = Join-Path $ProjectRoot 'infra/n8n/docker-compose.local.yml'
$localEnv = Join-Path $ProjectRoot 'infra/n8n/.env.local'
if ((Test-Path $composeFile) -and (Test-Path $localEnv)) {
    $composeJson = docker compose --env-file $localEnv -f $composeFile config --format json
    if ($LASTEXITCODE -ne 0) { throw 'Configuracao do Docker Compose invalida.' }
    $composeConfig = $composeJson | ConvertFrom-Json
    $configuredKey = [string]$composeConfig.services.n8n.environment.N8N_ENCRYPTION_KEY
    if ($configuredKey.Length -lt 32) { throw 'N8N_ENCRYPTION_KEY ausente ou invalida na configuracao resolvida.' }

    $existingContainerEnv = docker inspect --format '{{json .Config.Env}}' treinador-ruan-n8n-local 2>$null
    if ($LASTEXITCODE -eq 0 -and $existingContainerEnv) {
        $containerEnv = $existingContainerEnv | ConvertFrom-Json
        $containerKeyLine = $containerEnv | Where-Object { $_ -like 'N8N_ENCRYPTION_KEY=*' } | Select-Object -First 1
        if (-not $containerKeyLine) { throw 'Container n8n existente sem chave explicita; inicializacao bloqueada.' }
        $containerKey = ($containerKeyLine -split '=', 2)[1]
        $sha256 = [System.Security.Cryptography.SHA256]::Create()
        try {
            $configuredHash = [BitConverter]::ToString($sha256.ComputeHash([Text.Encoding]::UTF8.GetBytes($configuredKey))).Replace('-', '')
            $containerHash = [BitConverter]::ToString($sha256.ComputeHash([Text.Encoding]::UTF8.GetBytes($containerKey))).Replace('-', '')
        } finally { $sha256.Dispose() }
        if ($configuredHash -ne $containerHash) {
            throw 'A chave resolvida pelo Compose difere da chave do container existente; inicializacao bloqueada para proteger credenciais.'
        }
    }

    docker compose --env-file $localEnv -f $composeFile up -d
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao iniciar n8n via Docker Compose.' }
    Write-Output 'n8n local solicitado ao Docker Compose.'
}
try {
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:$port/api/v1/health/ready" -UseBasicParsing -TimeoutSec 8
    Write-Output "Readiness HTTP $($response.StatusCode): $($response.Content)"
} catch { throw "Readiness da API falhou: $($_.Exception.Message)" }
