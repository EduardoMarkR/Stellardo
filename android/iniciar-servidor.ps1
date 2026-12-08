param([string]$Emails = $env:STELLARDO_PILOT_EMAILS)

$ErrorActionPreference = 'Stop'
if (!$Emails) { $Emails = Read-Host 'Digite os dois Gmail autorizados, separados por vírgula' }
$env:STELLARDO_PILOT_EMAILS = $Emails
$env:STELLARDO_PILOT_PORT = '4187'
$env:STELLARDO_PILOT_DATA_FILE = '.stellardo-pilot/android-contas.json'
Push-Location (Join-Path $PSScriptRoot '..')
try { node piloto-https.mjs; exit $LASTEXITCODE }
finally { Pop-Location }
