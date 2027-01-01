export function stundenDownload(name: string, inhalt: string) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(new Blob([inhalt], { type: 'application/octet-stream' }));
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
