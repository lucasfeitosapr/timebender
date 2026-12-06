<#
.SYNOPSIS
  Makes a TimeBender shortcut (milestone 2, step 06): double-click it to build if needed,
  start the server and open the page. Run once; run again with -Force after moving the repo.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\make-shortcut.ps1 -Vault "C:\path\to\vault"

.NOTES
  Works in Windows PowerShell 5.1 and PowerShell 7. Writes one .lnk file and nothing else.
  The window starts minimized; closing it stops TimeBender.
#>
param(
    [Parameter(Mandatory = $true)][string]$Vault,
    [string]$Destination = [Environment]::GetFolderPath("Desktop"),
    [string]$Name = "TimeBender",
    [int]$Port = 0,
    [switch]$Force
)

$ErrorActionPreference = "Stop"

$repo = Split-Path -Parent $PSScriptRoot
$launcher = Join-Path $repo "TimeBender.cmd"
if (-not (Test-Path -LiteralPath $launcher)) { throw "Launcher not found: $launcher" }

$vaultPath = (Resolve-Path -LiteralPath $Vault).Path
if (-not (Test-Path -LiteralPath $vaultPath -PathType Container)) { throw "Vault folder not found: $Vault" }

$lnk = Join-Path $Destination "$Name.lnk"
if ((Test-Path -LiteralPath $lnk) -and -not $Force) {
    throw "$lnk already exists. Run again with -Force to replace it."
}

$arguments = "--vault `"$vaultPath`""
if ($Port -gt 0) { $arguments += " --port $Port" }

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($lnk)
$shortcut.TargetPath = $launcher
$shortcut.Arguments = $arguments
$shortcut.WorkingDirectory = $repo
$shortcut.WindowStyle = 7  # minimized: the server window stays out of the way
$shortcut.Description = "TimeBender: start and open (close its window to stop)"
$shortcut.Save()

Write-Output "Shortcut written: $lnk"
Write-Output "  runs: $launcher $arguments"
