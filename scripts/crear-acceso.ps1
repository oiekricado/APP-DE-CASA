# Crea (o recrea) el acceso directo "Casa" en el escritorio de Windows.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$desktop = [Environment]::GetFolderPath('Desktop')
$vbs = Join-Path $root 'Iniciar Casa.vbs'
$icon = Join-Path $root 'web\public\casa.ico'

if (-not (Test-Path $vbs)) {
  throw "No se encontró Iniciar Casa.vbs en $root"
}

$shell = New-Object -ComObject WScript.Shell
$shortcutPath = Join-Path $desktop 'Casa.lnk'
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = "$env:SystemRoot\System32\wscript.exe"
$shortcut.Arguments = "`"$vbs`""
$shortcut.WorkingDirectory = $root
if (Test-Path $icon) { $shortcut.IconLocation = "$icon,0" }
$shortcut.Description = 'Abrir Casa'
$shortcut.WindowStyle = 1
$shortcut.Save()

Write-Host "Acceso creado: $shortcutPath"
