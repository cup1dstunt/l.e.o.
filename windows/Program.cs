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
                web.NavigationStarting += (_, e) => e.Cancel = !e.Uri.StartsWith(Home, StringComparison.OrdinalIgnoreCase);
                web.NewWindowRequested += (_, e) => e.Handled = true;
                web.SetVirtualHostNameToFolderMapping(Host, Assets, CoreWebView2HostResourceAccessKind.Deny);
                // SvelteKit verarbeitet auch bei Neuladen die Route im Fenster.
                web.AddWebResourceRequestedFilter(Home + "*", CoreWebView2WebResourceContext.Document);
                web.WebResourceRequested += (_, e) =>
                {
                    if (!e.Request.Uri.StartsWith(Home, StringComparison.OrdinalIgnoreCase)) return;
                    var path = new Uri(e.Request.Uri).AbsolutePath;
                    if (Path.HasExtension(path)) return;
                    e.Response = env.CreateWebResourceResponse(
                        new MemoryStream(File.ReadAllBytes(Path.Combine(Assets, "index.html"))),
                        200, "OK", "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store");
                };
                if (probe) await web.CallDevToolsProtocolMethodAsync("Network.enable", "{}");
                if (probe) await web.CallDevToolsProtocolMethodAsync("Network.emulateNetworkConditions",
                    """{"offline":true,"latency":0,"downloadThroughput":0,"uploadThroughput":0}""");
                web.Navigate(Home);
                if (probe)
                {
                    await Ready(web, "/");
                    web.Navigate(Home + "methoden");
                    await Ready(web, "/methoden");
                    result = 0;
                    form.Close();
                }
                else result = 0;
            }
            catch (Exception ex)
            {
                // Keine Profildaten oder Adressen protokollieren.
                if (probe) File.WriteAllText(Path.Combine(profile, "Fehler.txt"), ex.GetType().Name);
                result = ex is WebView2RuntimeNotFoundException ? 2 : 1;
                form.Close();
            }
        };
        Application.Run(form);
        return result;
    }

    private static async Task Ready(CoreWebView2 web, string path)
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
        throw new TimeoutException();
    }
}
