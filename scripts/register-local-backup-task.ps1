[CmdletBinding()]
param(
    [switch]$Install,
    [switch]$Uninstall,
    [string]$TaskName = 'Treinador Ruan Business - Daily Backup',
    [int]$Hour = 3,
    [int]$Minute = 15
)
$ErrorActionPreference = 'Stop'
if ($Install -eq $Uninstall) { throw 'Informe exatamente -Install ou -Uninstall.' }
if ($Hour -lt 0 -or $Hour -gt 23 -or $Minute -lt 0 -or $Minute -gt 59) { throw 'Horário inválido.' }
if ($Uninstall) {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
    Write-Output "Tarefa removida (se existia): $TaskName"
    exit 0
}
$script = Join-Path $PSScriptRoot 'backup-local-data.ps1'
$powerShell = Join-Path $env:SystemRoot 'System32WindowsPowerShell1.0powershell.exe'
$action = New-ScheduledTaskAction -Execute $powerShell -Argument ('-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "' + $script + '"') -WorkingDirectory (Split-Path -Parent $PSScriptRoot)
$trigger = New-ScheduledTaskTrigger -Daily -At ([datetime]::Today.AddHours($Hour).AddMinutes($Minute))
$user = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Description 'Backup diário local do PostgreSQL e n8n; não envia mensagens nem ativa workflows.' -Force | Out-Null
Write-Output "Tarefa diária registrada às $($Hour.ToString('00')):$($Minute.ToString('00')) para $user."
Write-Output 'A tarefa não foi executada durante o registro. Para remover, use -Uninstall.'