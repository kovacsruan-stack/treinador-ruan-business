[CmdletBinding()]
param([Parameter(Mandatory = $true)][string]$BackupDirectory)
$ErrorActionPreference = 'Stop'
$directory = (Resolve-Path -LiteralPath $BackupDirectory).Path
$encryptedPath = Join-Path $directory 'n8n-encryption-key.dpapi'
if (-not (Test-Path $encryptedPath)) { throw 'Arquivo DPAPI não encontrado.' }
$encrypted = Get-Content -LiteralPath $encryptedPath -Raw
$secure = ConvertTo-SecureString -String $encrypted
$pointer = [IntPtr]::Zero
try {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    $envPath = Join-Path (Split-Path -Parent $PSScriptRoot) 'infra/n8n/.env.local'
    $lines = if (Test-Path $envPath) { @(Get-Content -LiteralPath $envPath) } else { @() }
    $found = $false
    $updated = foreach ($line in $lines) {
        if ($line -match '^N8N_ENCRYPTION_KEY=') { $found = $true; 'N8N_ENCRYPTION_KEY=' + $plain } else { $line }
    }
    if (-not $found) { $updated += 'N8N_ENCRYPTION_KEY=' + $plain }
    Set-Content -LiteralPath $envPath -Value $updated -Encoding UTF8
    Write-Output 'N8N_ENCRYPTION_KEY restaurada no .env.local sem exibir o valor.'
} finally {
    if ($pointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
    $plain = $null
    $secure = $null
}