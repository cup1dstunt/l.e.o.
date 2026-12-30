# Nur lesend, ohne Netzwerkzugriff. Windows PowerShell 5.1 und PowerShell 7.
[CmdletBinding()]
param([Parameter(Mandatory)][string]$LiveUrl)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/EdgePolicy.ps1"
$origin = Get-LiveOrigin $LiveUrl

function Get-PolicyState([string]$Path) {
    try {
        $key = Get-Item -LiteralPath $Path -ErrorAction SilentlyContinue -ErrorVariable problem
        if (!$key) {
            if ($problem.Count -and $problem[0].CategoryInfo.Category -ne 'ObjectNotFound') { return 'Unlesbar' }
            return 'Fehlt'
        }
        $name = 'WebAppInstallForceList'
        if ($key.GetValueNames() -notcontains $name) { return 'Fehlt' }
        if ($key.GetValueKind($name) -ne 'String') { return 'Ungueltig' }
        return Get-EdgeState $key.GetValue($name) $origin
    } catch { return 'Unlesbar' }
}

function Get-WebViewState([string]$Root) {
    # Nur die registrierte Evergreen-Laufzeit. Eine lokal gebundene Version kann fehlen.
    try {
        foreach ($client in Get-ChildItem -LiteralPath "$Root\Microsoft\EdgeUpdate\Clients" -ErrorAction Stop) {
            if ($client.GetValue('name') -like '*WebView2*' -and [version]$client.GetValue('pv') -gt [version]'0.0.0.0') {
                return 'Gefunden'
            }
        }
        return 'NichtNachgewiesen'
    } catch [System.Management.Automation.ItemNotFoundException] { return 'NichtNachgewiesen' }
    catch { return 'Unlesbar' }
}

if ([Environment]::OSVersion.Platform -ne 'Win32NT') { throw 'Windows erforderlich.' }
if ([Environment]::Is64BitOperatingSystem -and ![Environment]::Is64BitProcess) { throw 'Bitte 64-Bit-PowerShell verwenden.' }
$system = [Security.Principal.WindowsIdentity]::GetCurrent().IsSystem
$edge = 'SOFTWARE\Policies\Microsoft\Edge'
$root = if ([Environment]::Is64BitOperatingSystem) { 'HKLM:\SOFTWARE\WOW6432Node' } else { 'HKLM:\SOFTWARE' }
[pscustomobject]@{
    Kontext = if ($system) { 'System' } else { 'Benutzer' }
    EdgeMaschine = Get-PolicyState "HKLM:\$edge"
    EdgeProfil = if ($system) { 'Ausgelassen' } else { Get-PolicyState "HKCU:\$edge" }
    WebView2Maschine = Get-WebViewState $root
    WebView2Profil = if ($system) { 'Ausgelassen' } else { Get-WebViewState 'HKCU:\SOFTWARE' }
}
