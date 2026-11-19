namespace OzlukDemo;

/// <summary>"Sunucu denetimi" komutu; asıl iş SunucuDenetimi sınıfındadır (SQL testlerinde doğrudan sınanır).</summary>
public static class SaglikCommands
{
    public static void Register(CommandRegistry r)
    {
        r.Register("sunucuDenetimi", async (st, a) => await SunucuDenetimi.CalistirAsync(st.RequireSql));
        // Bağlantı sınaması SQL'e bağlı olmadan çalışır (bağlanamayan bilgisayarda ağın neresinde koptuğunu gösterir). Sunucu verilmezse kayıtlı/ortak bağlantı kullanılır.
        r.Register("baglantiSinama", async (st, a) =>
        {
            var server = Args.S(a, "server").Trim();
            ConnInfo? c;
            if (server.Length > 0)
            {
                if (server.Length > 200 || server.Any(char.IsControl)) throw new OzlukException("dogrulama", "Sunucu adı geçersiz.");
                c = new ConnInfo(server, Args.S(a, "database", "master").Trim(), Args.B(a, "windowsAuth", true), Args.S(a, "user"), Args.S(a, "password"), Args.B(a, "encrypt", true), Args.B(a, "trust"));
            }
            else c = SharedConnection.Load() ?? ConnectionStore.Load();
            if (c is null) throw new OzlukException("dogrulama", "Bu bilgisayar için sunucu bağlantısı tanımlı değil.");
            return await BaglantiSinamasi.CalistirAsync(c);
        });
    }
}
