#define Product "Leo Live Pilot"
[Setup]
AppId=LeoLivePilot
AppName={#Product}
AppVersion={#PilotVersion}
AppVerName={#Product} {#PilotVersion}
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
