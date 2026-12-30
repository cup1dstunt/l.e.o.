$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/EdgePolicy.ps1"
$origin = Get-LiveOrigin 'https://LIVE.example.invalid:443'
if ($origin -cne 'https://live.example.invalid/') { throw 'Normalisierung' }
foreach ($bad in 'http://live.invalid', 'https://a@live.invalid/', 'https://live.invalid/app', 'https://live.invalid/?x=1', 'https://live.invalid/#x') {
    $rejected = $false
    try { $null = Get-LiveOrigin $bad } catch { $rejected = $true }
    if (!$rejected) { throw 'Unerlaubte Adresse' }
}
$ok = '{"url":"https://live.example.invalid","default_launch_container":"window","create_desktop_shortcut":true}'
$other = '{"url":"https://other.invalid/"}'
function Check([string]$InputJson, [string]$Expected) {
    $actual = Get-EdgeState $InputJson $origin
    if ($actual -ne $Expected) { throw "Erwartet $Expected, erhalten $actual" }
}
Check '[]' 'Fehlt'
Check "[$other]" 'Fehlt'
Check "[$ok]" 'Passend'
Check "[$other,$ok]" 'Passend'
Check "[$ok,$ok]" 'Doppelt'
Check 'invalid' 'Ungueltig'
Check '[null]' 'Ungueltig'
Check '[{}]' 'Ungueltig'
Check '[{"url":"https://live.example.invalid/"}]' 'Abweichend'
Check ($ok -replace 'true','false') 'Ungueltig'
Check ("[$ok]" -replace 'true','"true"') 'Abweichend'
$probe = & "$PSScriptRoot/Test-LeoLive.ps1" -LiveUrl $origin
if ($probe.Kontext -notin 'System','Benutzer' -or $probe.PSObject.Properties.Name.Count -ne 5) { throw 'Ausgabe' }
if (($probe | ConvertTo-Json) -match 'https:|HKLM|HKCU') { throw 'Rohdaten in der Ausgabe' }
$probe | Format-List
