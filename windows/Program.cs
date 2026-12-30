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
        var probe = args.SequenceEqual(new[] { "--self-test" });
        var profile = probe
            ? Directory.CreateTempSubdirectory("LeoLive-Probe-").FullName
            : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "LeoLivePilot", "WebView2");
        using var form = new Form { Text = "Leo Live", WindowState = FormWindowState.Maximized };
        using var view = new WebView2 { Dock = DockStyle.Fill };
        form.Controls.Add(view);
        var result = 1;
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
                web.WebResourceRequested += (_, e) =>
                {
                    var uri = new Uri(e.Request.Uri);
                    if (uri.GetLeftPart(UriPartial.Authority) != "https://" + Host)
                    {
                        if (probe && uri.Scheme is "http" or "https")
                            e.Response = env.CreateWebResourceResponse(null, 503, "Offline", "");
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
                    await Ready(web, "/", Trace);
                    web.Navigate(Home + "methoden");
                    await Ready(web, "/methoden", Trace);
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
        Application.Run(form);
        return result;
    }

    private static async Task Ready(CoreWebView2 web, string path, Action<string> trace)
    {
        for (int i = 0; i < 120; i++)
        {
            await Task.Delay(250);
            var ready = await web.ExecuteScriptAsync(
                $"location.pathname === '{path}' && document.title.includes('Leo Live') && " +
                "isSecureContext && !!crypto.subtle && !!indexedDB && " +
                "document.body.innerText.includes('Festlegen und starten')");
            if (ready == "true") return;
        }
        trace(await web.ExecuteScriptAsync("JSON.stringify([location.pathname,document.readyState,isSecureContext,!!crypto.subtle,document.querySelectorAll('input').length,document.title.includes('Leo Live')])"));
        throw new TimeoutException();
    }
}
