[CmdletBinding()]
param(
    [string]$ApiUrl = $env:WHATSAPP_OUTBOX_API_URL
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($ApiUrl)) {
    $ApiUrl = 'http://127.0.0.1:3000/api/v1/internal/whatsapp/outbox/process'
}

[Uri]$apiUri = $null
if (-not [Uri]::TryCreate($ApiUrl, [UriKind]::Absolute, [ref]$apiUri)) {
    throw 'WHATSAPP_OUTBOX_API_URL precisa ser uma URL absoluta válida.'
}

$isLoopback = $apiUri.IsLoopback
if (-not $isLoopback -and $apiUri.Scheme -ne 'https') {
    throw 'A URL remota do worker deve usar HTTPS.'
}

$apiKey = $env:INTERNAL_API_KEY
if ([string]::IsNullOrWhiteSpace($apiKey) -or $apiKey.Length -lt 32) {
    throw 'INTERNAL_API_KEY não está configurada ou não atende ao tamanho mínimo.'
}

try {
    $result = Invoke-RestMethod -Uri $apiUri.AbsoluteUri -Method Post -Headers @{ 'x-internal-api-key' = $apiKey } -ContentType 'application/json' -TimeoutSec 40 -ErrorAction Stop
    [PSCustomObject]@{
        timestamp = [DateTimeOffset]::UtcNow.ToString('o')
        claimed = [int]$result.claimed
        sent = [int]$result.sent
        retrying = [int]$result.retrying
        failed = [int]$result.failed
        dead = [int]$result.dead
    } | ConvertTo-Json -Compress
}
catch {
    $statusCode = $null
    if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
        $statusCode = [int]$_.Exception.Response.StatusCode
    }
    $safeMessage = if ($statusCode) {
        "Falha ao processar outbox WhatsApp. HTTP $statusCode."
    }
    else {
        'Falha de conexão ao processar outbox WhatsApp.'
    }
    Write-Error $safeMessage
    exit 1
}