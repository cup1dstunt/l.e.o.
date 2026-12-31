using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class Program
{
    private const string Host = "leo-live.invalid";
    private const string Home = "https://" + Host + "/";
    private static readonly string Assets = Path.Combine(AppContext.BaseDirectory, "www");

    [STAThread]
    static int Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        var reopen = args is ["--self-test-reopen", _];
        var probe = reopen || args is ["--self-test"] or ["--self-test", _];
        // Der Test kann nur ein eigenes, temporäres Profil auswählen. Nie Pfade aus Argumenten öffnen.
        var id = Guid.NewGuid();
        if (probe && args.Length == 2 && !Guid.TryParseExact(args[1], "N", out id)) return 1;
        var profile = probe
            ? Path.Combine(Path.GetTempPath(), $"LeoLive-Probe-{id:N}")
            : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "LeoLivePilot", "WebView2");
        if (probe)
        {
            if (Directory.Exists(profile) != reopen) return 1;
            Directory.CreateDirectory(profile);
        }
        using var form = new Form { Text = "Leo Live", WindowState = FormWindowState.Maximized };
        using var view = new WebView2 { Dock = DockStyle.Fill };
        form.Controls.Add(view);
        var start = new StundenStart();
        if (probe)
        {
            var datei = Path.Combine(profile, "Übung mit Leerzeichen.leo-stunde");
            File.WriteAllText(datei, """
                {"format":"leo-stunde","version":1,"thema":"Wasserprobe","ziel":"","tafel":"","phasen":[],"aktivitaeten":[],"zuordnung":[]}
                """);
            start.Vormerken([datei]);
        }
        else start.Vormerken(args);
        var result = probe ? 1 : 0;
        void Trace(string message)
        {
            if (probe) File.AppendAllText(Path.Combine(profile, "Probe.txt"), message + Environment.NewLine);
        }
        form.Shown += async (_, _) =>
        {
            try
            {
                var env = await CoreWebView2Environment.CreateAsync(null, profile);
                await view.EnsureCoreWebView2Async(env);
                var web = view.CoreWebView2;
                web.Settings.AreHostObjectsAllowed = false;
                web.Settings.IsWebMessageEnabled = false;
                web.Settings.IsPasswordAutosaveEnabled = false;
                web.Settings.IsGeneralAutofillEnabled = false;
                web.Settings.AreDevToolsEnabled = false;
                web.Settings.AreDefaultContextMenusEnabled = false;
                web.NavigationStarting += (_, e) =>
                {
                    e.Cancel = !e.Uri.StartsWith(Home, StringComparison.OrdinalIgnoreCase);
                    Trace($"Start: {new Uri(e.Uri).GetLeftPart(UriPartial.Path)} cancel={e.Cancel}");
                };
                web.NewWindowRequested += (_, e) => e.Handled = true;
                // Nur installierte Dateien ausliefern. Keine angeforderten Pfade ans Dateisystem geben.
                var files = Directory.EnumerateFiles(Assets, "*", SearchOption.AllDirectories)
                    .ToDictionary(file => "/" + Path.GetRelativePath(Assets, file).Replace('\\', '/'));
                web.AddWebResourceRequestedFilter(probe ? "*" : Home + "*", CoreWebView2WebResourceContext.All);
                web.WebResourceRequested += async (_, e) =>
                {
                    var uri = new Uri(e.Request.Uri);
                    if (uri.GetLeftPart(UriPartial.Authority) != "https://" + Host)
                    {
                        if (probe && uri.Scheme is "http" or "https")
                            e.Response = env.CreateWebResourceResponse(null, 503, "Offline", "");
                        return;
                    }
                    if (uri.AbsolutePath == "/stundenstart")
                    {
                        await start.Antworten(env, e);
                        return;
                    }
                    var path = Uri.UnescapeDataString(uri.AbsolutePath);
                    if (e.ResourceContext == CoreWebView2WebResourceContext.Document && !Path.HasExtension(path))
                        path = "/index.html";
                    if (!files.TryGetValue(path, out var file) || e.Request.Method != "GET")
                    {
                        Trace($"Missing: {path}");
                        e.Response = env.CreateWebResourceResponse(null, 404, "Not Found", "");
                        return;
                    }
                    Trace($"Local: {path}");
                    var mime = Path.GetExtension(file).ToLowerInvariant() switch
                    {
                        ".html" => "text/html; charset=utf-8",
                        ".js" or ".mjs" => "text/javascript; charset=utf-8",
                        ".css" => "text/css; charset=utf-8",
                        ".svg" => "image/svg+xml",
                        ".png" => "image/png",
                        ".woff2" => "font/woff2",
                        ".json" => "application/json",
                        ".webmanifest" => "application/manifest+json",
                        ".wasm" => "application/wasm",
                        _ => "application/octet-stream"
                    };
                    e.Response = env.CreateWebResourceResponse(new MemoryStream(File.ReadAllBytes(file)),
                        200, "OK", $"Content-Type: {mime}\r\nCache-Control: no-store");
                };
                if (probe)
                {
                    web.NavigationCompleted += (_, e) => Trace($"Navigation: {e.IsSuccess} {e.WebErrorStatus}");
                    web.WebResourceResponseReceived += (_, e) =>
                    {
                        if (e.Response.StatusCode >= 400) Trace($"HTTP {e.Response.StatusCode}");
                    };
                }
                web.Navigate(Home);
                if (probe)
                {
                    await Ready(web, reopen
                        ? "document.querySelector('form button[type=submit]')?.innerText.trim() === 'Entsperren'"
                        : "document.body?.innerText.includes('Festlegen und starten')", Trace);
                    // Nur synthetische Daten. Die zufällige Testkennung dient beim zweiten Start erneut als Testpasswort.
                    var submitted = await web.ExecuteScriptAsync($$"""
                        (() => {
                            const inputs = document.querySelectorAll('input[type=password]');
                            const submit = document.querySelector('form button[type=submit]');
                            if (inputs.length !== {{(reopen ? 1 : 2)}} || !submit) return false;
                            const pw = '{{id.ToString("N")}}';
                            for (const input of inputs) {
                                input.value = pw;
                                input.dispatchEvent(new Event('input', { bubbles: true }));
                            }
                            submit.click();
                            return true;
                        })()
                        """);
                    if (submitted != "true") throw new InvalidOperationException();
                    await Ready(web, "document.body?.innerText.includes('Jetzt starten')", Trace);
                    await Ready(web, "document.querySelector('dialog[open]')?.innerText.includes('Wasserprobe')", Trace);
                    await web.ExecuteScriptAsync("document.querySelector('dialog[open] button.haupt').click()");
                    await Ready(web, "document.querySelector('.stundenplan')?.innerText.includes('Wasserprobe')", Trace);
                    Trace("Stundendatei nach Vorschau geöffnet");
                    web.Navigate(Home + "methoden");
                    await Ready(web, "location.pathname === '/methoden' && !!document.querySelector('[data-test=schnell-namen]')", Trace);
                    await web.ExecuteScriptAsync("""
                        indexedDB.databases().then(dbs => {
                            if (!dbs.some(db => db.name === 'leo-live') || dbs.some(db => db.name === 'leo')) return;
                            const req = indexedDB.open('leo-live');
                            req.onsuccess = () => {
                                const db = req.result;
                                const key = db.transaction('tresor').objectStore('tresor').get('haupt');
                                key.onsuccess = () => { window.liveTestOk = !!key.result; db.close(); };
                            };
                        });
                        """);
                    await Ready(web, "window.liveTestOk === true", Trace);
                    result = 0;
                    form.Close();
                }
                else result = 0;
            }
            catch (Exception ex)
            {
                // Keine Profildaten oder Adressen protokollieren.
                Trace(ex.GetType().Name);
                result = ex is WebView2RuntimeNotFoundException ? 2 : 1;
                form.Close();
            }
        };
        if (probe) Application.Run(form);
        else new LiveFenster(form, next =>
        {
            if (next.Length != 1) return;
            start.Vormerken(next);
            if (view.CoreWebView2 is { } web)
                _ = web.ExecuteScriptAsync("window.dispatchEvent(new Event('leo-stundenstart'))");
        }).Run(args);
        return result;
    }

    private static async Task Ready(CoreWebView2 web, string condition, Action<string> trace)
    {
        for (int i = 0; i < 120; i++)
        {
            await Task.Delay(250);
            var ready = await web.ExecuteScriptAsync(
                "isSecureContext && !!crypto.subtle && !!indexedDB && (" + condition + ")");
            if (ready == "true") return;
        }
        trace(await web.ExecuteScriptAsync("JSON.stringify([location.pathname,document.readyState,isSecureContext,!!crypto.subtle,document.querySelectorAll('input').length,document.title.includes('Leo Live')])"));
        throw new TimeoutException();
    }
}
