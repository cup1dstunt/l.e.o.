using Microsoft.Web.WebView2.Core;
using Microsoft.VisualBasic.ApplicationServices;

// Explorer-Aufrufe im selben Windows-Profil erreichen das laufende Fenster.
// Keine zweite Instanz mit einem konkurrierenden Stand des Tresors starten.
internal sealed class LiveFenster : WindowsFormsApplicationBase
{
    internal LiveFenster(Form form, bool probe, Action<string[]> empfangen)
    {
        IsSingleInstance = !probe;
        MainForm = form;
        StartupNextInstance += (_, e) =>
        {
            e.BringToForeground = true;
            empfangen(e.CommandLine.ToArray());
        };
    }
}

internal sealed class StundenStart
{
    private string? pfad;
    private const int Grenze = 4 * 1024 * 1024;

    internal void Vormerken(string[] args)
    {
        if (args is not [var file]) return;
        // Auch eingebundene Laufwerke. Keine URLs, Geräte, UNC-Pfade oder alternativen Datenströme.
        pfad = Path.IsPathFullyQualified(file) && Path.GetExtension(file).Equals(".leo-stunde", StringComparison.OrdinalIgnoreCase)
            && file.Length > 3 && char.IsAsciiLetter(file[0]) && file[1] == ':' && !file[2..].Contains(':')
            ? file : "";
    }

    // Nur ein Abruf aus der lokalen App nach dem Entsperren. Kein Pfad aus der Webansicht.
    internal async Task Antworten(CoreWebView2Environment env, CoreWebView2WebResourceRequestedEventArgs e)
    {
        var pause = e.GetDeferral();
        const string headers = "Cache-Control: no-store\r\nContent-Type: application/octet-stream\r\nX-Content-Type-Options: nosniff";
        try
        {
            if (e.Request.Method != "POST" || !e.Request.Headers.Contains("X-Leo-Start")
                || e.Request.Headers.GetHeader("X-Leo-Start") != "1")
            {
                e.Response = env.CreateWebResourceResponse(null, 403, "Forbidden", headers);
                return;
            }
            var datei = pfad;
            pfad = null;
            if (datei is null)
            {
                e.Response = env.CreateWebResourceResponse(null, 204, "No Content", headers);
                return;
            }
            var inhalt = await Task.Run(() =>
            {
                using var stream = File.OpenRead(datei);
                if (stream.Length is <= 0 or > Grenze) throw new InvalidDataException();
                var bytes = new byte[(int)stream.Length];
                stream.ReadExactly(bytes);
                return bytes;
            });
            e.Response = env.CreateWebResourceResponse(new MemoryStream(inhalt), 200, "OK", headers);
        }
        catch (Exception)
        {
            e.Response = env.CreateWebResourceResponse(null, 400, "Invalid file", headers);
        }
        finally { pause.Complete(); }
    }
}
