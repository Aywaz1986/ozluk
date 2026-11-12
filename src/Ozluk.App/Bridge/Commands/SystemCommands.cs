using System.Runtime.InteropServices;
using System.Security.Principal;

namespace OzlukDemo;

public static class SystemCommands
{
    public static void Register(CommandRegistry r)
    {
        r.Register("yakinlastirOku", (st, a) =>
            Task.FromResult<object?>(new { yuzde = (int)Math.Round((st.ZoomOku?.Invoke() ?? 1.0) * 100), kisisel = st.ZoomKisisel?.Invoke() ?? false }));
        // Kurum varsayılanı: kalıcı yazmadan uygular (kişisel tercih zoom.txt'ye yalnız kullanıcı değiştirince yazılır)
        r.Register("yakinlastirUygula", (st, a) =>
        {
            int y = Math.Clamp(Args.I(a, "yuzde"), ZoomAyar.Min, ZoomAyar.Max);
            double f = st.ZoomUygula?.Invoke(y / 100.0) ?? 1.0;
            return Task.FromResult<object?>(new { yuzde = (int)Math.Round(f * 100) });
        });
        // Kişisel tercihi siler; verilen yuzde (kurum varsayılanı) ya da %100 uygulanır
        r.Register("yakinlastirSifirla", (st, a) =>
        {
            int y = Math.Clamp(Args.I(a, "yuzde", 100), ZoomAyar.Min, ZoomAyar.Max);
            double f = st.ZoomSifirla?.Invoke(y / 100.0) ?? 1.0;
            return Task.FromResult<object?>(new { yuzde = (int)Math.Round(f * 100) });
        });
        r.Register("yakinlastirYaz", (st, a) =>
        {
            int y = Math.Clamp(Args.I(a, "yuzde"), ZoomAyar.Min, ZoomAyar.Max);
            double f = st.ZoomYaz?.Invoke(y / 100.0) ?? 1.0;
            return Task.FromResult<object?>(new { yuzde = (int)Math.Round(f * 100) });
        });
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

        // Klasik Outlook ile taslak (Dilim 11b): pencereyi açar veya Taslaklar'a kaydeder; mail otomatik gönderilmez
        r.Register("outlookVar", (st, a) =>
            Task.FromResult<object?>(new { var = Type.GetTypeFromProgID("Outlook.Application") is not null }));
        r.Register("outlookTaslak", async (st, a) =>
        {
            var ekler = new List<OutlookService.Ek>();
            if (a.ValueKind == System.Text.Json.JsonValueKind.Object && a.TryGetProperty("ek", out var ea) && ea.ValueKind == System.Text.Json.JsonValueKind.Array)
                foreach (var e in ea.EnumerateArray())
                    ekler.Add(new(Args.S(e, "ad"), Convert.FromBase64String(Args.S(e, "veri"))));
            await OutlookService.TaslakAsync(Args.S(a, "to"), Args.S(a, "subject"), Args.S(a, "body"), ekler, Args.B(a, "kaydet"));
            return new { tamam = true };
        });

        r.Register("loadConn", (st, a) =>
        {
            // Ortak varsayılan (exe klasöründeki Ozluk.baglanti.json) önce gelir: yönetici sunucuyu değiştirirse herkes yeni bilgiyle bağlanır
            var ortak = SharedConnection.Load();
            var c = ortak ?? ConnectionStore.Load();
            if (c is null) return Task.FromResult<object?>(null);
            return Task.FromResult<object?>(new
            {
                c.Server, c.Database, c.WindowsAuth, c.User, c.Encrypt, c.Trust,
                hasPassword = !string.IsNullOrEmpty(c.Password),
                kaynak = ortak is not null ? "ortak" : "yerel",
            });
        });

        // Yönetici (bağlıyken) bağlantı bilgisini exe klasörüne varsayılan olarak yazar / siler
        r.Register("varsayilanBaglantiYaz", async (st, a) =>
        {
            var ben = await new KimlikService(st.RequireSql).BenAsync();
            var aktif = ben.TryGetValue("aktif", out var av) && (av is true || (av is not null && av is not false && Convert.ToInt32(av) == 1));
            if (!aktif || ben.GetValueOrDefault("rol") as string != "yonetici") throw new OzlukException("yetki", "Varsayılan bağlantıyı yalnızca yönetici kaydedebilir.");
            var yol = SharedConnection.DefaultPath;
            try { SharedConnection.Write(yol, Args.S(a, "server"), Args.S(a, "database"), Args.B(a, "encrypt", true), Args.B(a, "trust")); }
            catch (UnauthorizedAccessException) { throw new OzlukException("dosya", "Klasöre yazma izniniz yok: " + Path.GetDirectoryName(yol)); }
            catch (IOException ex) { throw new OzlukException("dosya", "Dosya yazılamadı: " + ex.Message); }
            return new { yol };
        });
        r.Register("varsayilanBaglantiDurum", (st, a) =>
            Task.FromResult<object?>(new { var = SharedConnection.Load() is not null, yol = SharedConnection.DefaultPath }));

        r.Register("clearConn", (st, a) =>
        {
            ConnectionStore.Clear();
            return Task.FromResult<object?>(new { cleared = true });
        });
    }
}
