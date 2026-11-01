using System.Runtime.InteropServices;
using System.Security.Principal;

namespace OzlukDemo;

public static class SystemCommands
{
    public static void Register(CommandRegistry r)
    {
        r.Register("ping", (st, a) =>
            Task.FromResult<object?>(new { pong = true, time = DateTime.Now.ToString("HH:mm:ss.fff") }));

        r.Register("runtime", (st, a) =>
            Task.FromResult<object?>(new
            {
                uygulamaSurumu = AppInfo.Version,
                webview2Kaynak = st.Runtime.Source,
                webview2Surum = st.Runtime.Version,
                webview2Klasor = st.Runtime.Folder,
                dotnet = Environment.Version.ToString(),
                os = RuntimeInformation.OSDescription,
                exe = Environment.ProcessPath,
                kullanici = Environment.UserName,
                yonetici = new WindowsPrincipal(WindowsIdentity.GetCurrent()).IsInRole(WindowsBuiltInRole.Administrator),
            }));

        r.Register("loadConn", (st, a) =>
        {
            var c = ConnectionStore.Load();
            if (c is null) return Task.FromResult<object?>(null);
            return Task.FromResult<object?>(new
            {
                c.Server, c.Database, c.WindowsAuth, c.User, c.Encrypt, c.Trust,
                hasPassword = !string.IsNullOrEmpty(c.Password),
            });
        });

        r.Register("clearConn", (st, a) =>
        {
            ConnectionStore.Clear();
            return Task.FromResult<object?>(new { cleared = true });
        });
    }
}
