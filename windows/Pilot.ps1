# Nur im kurzlebigen Windows-Testsystem. Keine Installation im Schulnetz.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$version = "0.1.$env:GITHUB_RUN_NUMBER"
dotnet publish LeoLive.csproj -c Release -r win-x64 --self-contained true -p:Version=$version -o publish
if ($LASTEXITCODE) { throw 'dotnet publish' }
Move-Item www publish/www
if (!(Select-String -Quiet -SimpleMatch 'live-leo-' publish/www/service-worker.js)) { throw 'Live-Cache fehlt' }
if (!(Select-String -Quiet -SimpleMatch '<title>Leo Live</title>' publish/www/index.html)) { throw 'Falsche Edition' }
$compiler = "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe"
& $compiler "/DPilotVersion=$version" LeoLive.iss
if ($LASTEXITCODE) { throw 'ISCC' }
function Run-Checked([string]$File, [string]$Arguments) {
    $proc = Start-Process -FilePath $File -ArgumentList $Arguments -PassThru
    if (!$proc.WaitForExit(90000)) { throw 'Zeitlimit im Test' }
    if ($proc.ExitCode -ne 0) {
        Get-ChildItem "$env:TEMP/LeoLive-Probe-*/Probe.txt" | Get-Content | Write-Host
        throw "Test fehlgeschlagen: $File ($($proc.ExitCode))"
    }
}
$setup = "$PSScriptRoot\Output\LeoLive-Pilot-x64.exe"
$dir = "$env:ProgramFiles\LeoLivePilot"
if (Test-Path $dir) { throw 'Vorhandene Installation' }
$silent = '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-'
$profileA = [guid]::NewGuid().ToString('N')
$profileB = [guid]::NewGuid().ToString('N')
Run-Checked $setup $silent
try {
    if (!(Test-Path "$env:ProgramData\Microsoft\Windows\Start Menu\Programs\Leo Live Pilot.lnk")) { throw 'Startmenue' }
    $classes = 'HKLM:\Software\Classes'
    $open = (Get-Item "$classes\LeoLivePilot.Stunde\shell\open\command").GetValue('')
    if ($open -ne ('"' + $dir + '\LeoLive.exe" "%1"')) { throw 'Dateiaufruf' }
    if ((Get-Item "$classes\.leo-stunde").GetValue('') -ne 'LeoLivePilot.Stunde') { throw 'Dateityp' }
    Write-Host 'A: leeres Profil einrichten'
    Run-Checked "$dir\LeoLive.exe" "--self-test $profileA"
    Run-Checked $setup $silent
    Write-Host 'B: nach erneuter Installation mit leerem Profil starten'
    Run-Checked "$dir\LeoLive.exe" "--self-test $profileB"
    Write-Host 'A: vorhandenen Tresor nach Profilwechsel entsperren'
    Run-Checked "$dir\LeoLive.exe" "--self-test-reopen $profileA"
} finally {
    Run-Checked "$dir\unins000.exe" $silent
}
if (Test-Path "$dir\LeoLive.exe") { throw 'Deinstallation' }
if (Test-Path "$classes\LeoLivePilot.Stunde") { throw 'Dateizuordnung verblieben' }
(Get-FileHash $setup -Algorithm SHA256).Hash + '  LeoLive-Pilot-x64.exe' | Set-Content Output/SHA256.txt -Encoding ascii
