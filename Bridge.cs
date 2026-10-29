using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;

namespace OzlukDemo;

/// <summary>
/// Arayüz (JavaScript) ile C# arasındaki köprü. İstek: {id, cmd, args}; yanıt: {id, ok, ms, data|error}.
/// Gerçek uygulamada eski database.js çağrılarının yerini bu köprü alacak.
/// </summary>
public class Bridge
{
    private readonly CoreWebView2 _wv;
    private readonly WebViewLocator.Result _loc;
    private SqlService? _sql;

    public Bridge(CoreWebView2 wv, WebViewLocator.Result loc) { _wv = wv; _loc = loc; }

    public async Task HandleAsync(string json)
    {
        int id = 0;
        try
        {
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            id = root.GetProperty("id").GetInt32();
            var cmd = root.GetProperty("cmd").GetString() ?? "";
            var args = root.TryGetProperty("args", out var a) ? a.Clone() : default;

            var sw = Stopwatch.StartNew();
            var data = await DispatchAsync(cmd, args);
            Reply(new { id, ok = true, ms = sw.ElapsedMilliseconds, data });
        }
        catch (Exception ex)
        {
            Reply(new { id, ok = false, error = ex.Message });
        }
    }

    private void Reply(object o) => _wv.PostWebMessageAsJson(JsonSerializer.Serialize(o));

    private static string S(JsonElement a, string k, string d = "") =>
        a.ValueKind == JsonValueKind.Object && a.TryGetProperty(k, out var v) && v.ValueKind == JsonValueKind.String
            ? v.GetString() ?? d : d;
    private static int I(JsonElement a, string k, int d = 0) =>
        a.ValueKind == JsonValueKind.Object && a.TryGetProperty(k, out var v) && v.TryGetInt32(out var n) ? n : d;
    private static bool B(JsonElement a, string k, bool d = false) =>
        a.ValueKind == JsonValueKind.Object && a.TryGetProperty(k, out var v)
            && (v.ValueKind == JsonValueKind.True || v.ValueKind == JsonValueKind.False) ? v.GetBoolean() : d;

    private SqlService Sql => _sql ?? throw new InvalidOperationException("Önce SQL Server'a bağlanın.");

    private async Task<object?> DispatchAsync(string cmd, JsonElement a)
    {
        switch (cmd)
        {
            case "ping":
                return new { pong = true, time = DateTime.Now.ToString("HH:mm:ss.fff") };

            case "runtime":
                return new
                {
                    webview2Kaynak = _loc.Source,
                    webview2Surum = _loc.Version,
                    webview2Klasor = _loc.Folder,
                    dotnet = Environment.Version.ToString(),
                    os = RuntimeInformation.OSDescription,
                    exe = Environment.ProcessPath,
                    kullanici = Environment.UserName,
                    yonetici = new System.Security.Principal.WindowsPrincipal(
                        System.Security.Principal.WindowsIdentity.GetCurrent())
                        .IsInRole(System.Security.Principal.WindowsBuiltInRole.Administrator),
                };

            case "loadConn":
            {
                var c = ConnectionStore.Load();
                return c is null ? null : new
                {
                    c.Server, c.Database, c.WindowsAuth, c.User, c.Encrypt, c.Trust,
                    hasPassword = !string.IsNullOrEmpty(c.Password),
                };
            }

            case "clearConn":
                ConnectionStore.Clear();
                return new { cleared = true };

            case "connect":
            {
                var saved = B(a, "useSaved") ? ConnectionStore.Load() : null;
                var pwd = S(a, "password");
                if (pwd == "" && saved is not null) pwd = saved.Password;

                var c = new ConnInfo(
                    S(a, "server"), S(a, "database"), B(a, "windowsAuth"),
                    S(a, "user"), pwd, B(a, "encrypt", true), B(a, "trust"));
                var svc = new SqlService(c);
                var info = await svc.InfoAsync();     // bağlantı sınaması
                _sql = svc;
                if (B(a, "remember")) ConnectionStore.Save(c);
                return info;
            }

            case "initSchema": await Sql.InitSchemaAsync(); return new { created = true };
            case "dropSchema": await Sql.DropSchemaAsync(); return new { dropped = true };

            case "addPerson":
                return new { id = await Sql.AddPersonAsync(S(a, "sicil"), S(a, "ad"), S(a, "bolum")) };

            case "listPeople": return await Sql.ListPeopleAsync();

            case "updateBolum":
                return new { rv = await Sql.UpdateBolumAsync(I(a, "id"), S(a, "bolum"), S(a, "rv")) };

            case "blobTest": return await Sql.BlobTestAsync(I(a, "sizeKb", 1024));

            default:
                throw new InvalidOperationException("Bilinmeyen komut: " + cmd);
        }
    }
}
