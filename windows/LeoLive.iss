#define Product "Leo Live Pilot"
[Setup]
AppId=LeoLivePilot
AppName={#Product}
AppVersion={#PilotVersion}
AppVerName={#Product} {#PilotVersion}
ChangesAssociations=yes
DefaultDirName={autopf}\LeoLivePilot
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
UninstallDisplayIcon={app}\LeoLive.exe
OutputBaseFilename=LeoLive-Pilot-x64
Compression=lzma2/fast
SolidCompression=yes
CloseApplications=yes
RestartApplications=no
UsePreviousAppDir=no
DisableDirPage=yes
DisableProgramGroupPage=yes

[Files]
Source: "publish\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion

[Icons]
Name: "{commonprograms}\{#Product}"; Filename: "{app}\LeoLive.exe"
Name: "{commondesktop}\{#Product}"; Filename: "{app}\LeoLive.exe"

[Registry]
Root: HKLM; Subkey: "Software\Classes\.leo-stunde\OpenWithProgids"; ValueType: string; ValueName: "LeoLivePilot.Stunde"; ValueData: ""; Flags: uninsdeletevalue uninsdeletekeyifempty
Root: HKLM; Subkey: "Software\Classes\.leo-stunde"; ValueType: string; ValueName: ""; ValueData: "LeoLivePilot.Stunde"; Flags: createvalueifdoesntexist uninsdeletekeyifempty
Root: HKLM; Subkey: "Software\Classes\LeoLivePilot.Stunde"; ValueType: string; ValueName: ""; ValueData: "Leo Live Unterrichtsstunde"; Flags: uninsdeletekey
Root: HKLM; Subkey: "Software\Classes\LeoLivePilot.Stunde\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\LeoLive.exe"" ""%1"""

[Code]
procedure CurUninstallStepChanged(Step: TUninstallStep);
var
  Prog: String;
begin
  if (Step = usUninstall) and RegQueryStringValue(HKLM, 'Software\Classes\.leo-stunde', '', Prog) and (Prog = 'LeoLivePilot.Stunde') then
    RegDeleteValue(HKLM, 'Software\Classes\.leo-stunde', '');
end;
