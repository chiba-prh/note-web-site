# Registers the "note-web-site-run:" link for the current Windows user (no admin rights needed).
# Opening that link starts tools/run-now.vbs, which starts the scheduled task note-web-site-publish now.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\register-run-button.ps1            register
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\register-run-button.ps1 -Remove    unregister
param([switch]$Remove)

$key = 'HKCU:\Software\Classes\note-web-site-run'
if ($Remove) {
  if (Test-Path $key) { Remove-Item $key -Recurse -Force }
  'removed'
  return
}
$vbs = Join-Path $PSScriptRoot 'run-now.vbs'
New-Item -Path "$key\shell\open\command" -Force | Out-Null
Set-Item -Path $key -Value 'URL:note-web-site run now'
New-ItemProperty -Path $key -Name 'URL Protocol' -Value '' -PropertyType String -Force | Out-Null
Set-Item -Path "$key\shell\open\command" -Value ('"{0}\System32\wscript.exe" "{1}" "%1"' -f $env:SystemRoot, $vbs)
'registered: ' + (Get-Item "$key\shell\open\command").GetValue('')
