[CmdletBinding()]
param(
    [switch]$Install,
    [switch]$Uninstall,
    [string]$TaskName = 'Treinador Ruan Business - Local Stack'
)

$ErrorActionPreference = 'Stop'
if ($Install -eq $Uninstall) {
    throw 'Informe exatamente uma opção: -Install ou -Uninstall.'
}

$projectRoot = Split-Path -Parent $PSScriptRoot
$startupScript = Join-Path $PSScriptRoot 'start-local-stack.ps1'
if (-not (Test-Path -LiteralPath $startupScript)) {
    throw "Script de inicialização não encontrado: $startupScript"
}

if ($Uninstall) {
    $existing = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
    if ($existing) {
        Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
        Write-Output "Tarefa removida: $TaskName"
    } else {
        Write-Output "Tarefa não encontrada: $TaskName"
    }
    exit 0
}

$powerShell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$arguments = '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "' + $startupScript + '"'
$action = New-ScheduledTaskAction -Execute $powerShell -Argument $arguments -WorkingDirectory $projectRoot
$user = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 5) -MultipleInstances IgnoreNew
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Description 'Inicia a API local e o n8n do Treinador Ruan Business sem ativar workflows.' -Force | Out-Null
Write-Output "Tarefa registrada para o logon do usuário atual: $TaskName"
Write-Output 'A tarefa não foi executada nesta etapa. Para remover, use -Uninstall.'