# Abre Casa: levanta el servidor si hace falta y abre la app en una ventana tipo aplicación.
$ErrorActionPreference = 'SilentlyContinue'
$root = Split-Path -Parent $PSScriptRoot
$healthUrl = 'http://127.0.0.1:8787/api/health'
$appUrl = 'http://localhost:5173'
$log = Join-Path $env:TEMP 'casa-dev.log'

function Test-CasaApi {
  try {
    $response = Invoke-WebRequest -UseBasicParsing -Uri $healthUrl -TimeoutSec 2
    return $response.StatusCode -eq 200
  } catch {
    return $false
  }
}

function Test-CasaWeb {
  $listening = Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue
  return [bool]$listening
}

function Start-CasaService([string]$script) {
  $command = "cmd.exe /c cd /d `"$root`" && npm run $script > `"$log`" 2>&1"
  try {
    $created = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $command }
    if ($created -and $created.ReturnValue -eq 0) { return }
  } catch {
    # Sin WMI: se intenta con Start-Process.
  }
  Start-Process -FilePath $env:ComSpec -ArgumentList "/c `"$command`"" -WindowStyle Hidden
}

$apiUp = Test-CasaApi
$webUp = Test-CasaWeb

if (-not $apiUp -or -not $webUp) {
  if ($apiUp) {
    Start-CasaService 'dev:web'
  } else {
    Start-CasaService 'dev'
  }

  for ($i = 0; $i -lt 90; $i++) {
    Start-Sleep -Milliseconds 700
    if ((Test-CasaApi) -and (Test-CasaWeb)) { break }
  }
}

if ((Test-CasaApi) -and (Test-CasaWeb)) {
  $edgeCandidates = @(
    (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'),
    (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe')
  )
  $edge = $edgeCandidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
  if ($edge) {
    Start-Process -FilePath $edge -ArgumentList '--app=http://localhost:5173', '--window-size=1320,900'
  } else {
    Start-Process $appUrl
  }
} else {
  Add-Type -AssemblyName PresentationFramework
  [System.Windows.MessageBox]::Show(
    "No se pudo iniciar Casa.`n`nRevisa el log:`n$log",
    'Casa',
    'OK',
    'Warning'
  ) | Out-Null
}
