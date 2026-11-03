namespace OzlukDemo;

public static class KimlikCommands
{
    /// <summary>Bağlantı kurulduktan sonra sürüm denetimini yapar; engelliyorsa OzlukException("surum") fırlatır.</summary>
    public static async Task<Surum.Sonuc> SurumDenetleAsync(SqlService sql)
    {
        var b = await new KimlikService(sql).SurumBilgiAsync();
        var hedef = Migrator.Scripts().Max(s => s.Surum);
        return Surum.Denetle(AppInfo.Version, b.Asgari, b.Sema, hedef);
    }

    public static void Register(CommandRegistry r)
    {
        r.Register("ben", async (st, a) => await new KimlikService(st.RequireSql).BenAsync());
        r.Register("surumKontrol", async (st, a) =>
        {
            var s = await SurumDenetleAsync(st.RequireSql);
            return new { durum = s.Durum, mesaj = s.Mesaj, engelle = s.Engelle, uygulama = AppInfo.Version };
        });
        r.Register("kullaniciListe", async (st, a) => await new KimlikService(st.RequireSql).KullaniciListeAsync());
        r.Register("kullaniciKaydet", async (st, a) =>
        {
            int? org = a.TryGetProperty("kapsamOrgId", out var o) && o.ValueKind == System.Text.Json.JsonValueKind.Number ? o.GetInt32() : null;
            return await new KimlikService(st.RequireSql).KullaniciKaydetAsync(
                Args.S(a, "hesap"), Args.S(a, "ad"), Args.S(a, "rol"), org, Args.B(a, "aktif", true));
        });
        r.Register("asgariSurumAyarla", async (st, a) => await new KimlikService(st.RequireSql).AsgariSurumAyarlaAsync(Args.S(a, "surum")));
        r.Register("gorunenPersonel", async (st, a) => new { sayi = await new KimlikService(st.RequireSql).GorunenPersonelAsync() });
    }
}
