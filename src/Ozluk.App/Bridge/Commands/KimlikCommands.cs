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
        // Yetkisiz hesap: bağlantıyı bırak (kayıt okuma/yazma komutları RequireSql ile reddedilir)
        r.Register("baglantiKapat", (st, a) => { st.Sql = null; return Task.FromResult<object?>(new { tamam = true }); });
        r.Register("surumKontrol", async (st, a) =>
        {
            var s = await SurumDenetleAsync(st.RequireSql);
            if (s.Engelle) st.Sql = null;   // engellenen sürüm sunucudan veri okuyamaz
            return new { durum = s.Durum, mesaj = s.Mesaj, engelle = s.Engelle, uygulama = AppInfo.Version };
        });
        r.Register("kullaniciListe", async (st, a) => await new KimlikService(st.RequireSql).KullaniciListeAsync());
        r.Register("kullaniciRozet", async (st, a) => await new KimlikService(st.RequireSql).KullaniciRozetAsync());
        r.Register("kullaniciYaz", async (st, a) => new { sayi = await new KimlikService(st.RequireSql).KullaniciYazAsync(a.GetProperty("ops")) });
        r.Register("kullaniciKaldir", async (st, a) => new { sayi = await new KimlikService(st.RequireSql).KullaniciKaldirAsync(Args.S(a, "hesap")) });
        r.Register("asgariSurumOku", async (st, a) => await new KimlikService(st.RequireSql).AsgariSurumOkuAsync());
        r.Register("asgariSurumAyarla", async (st, a) => await new KimlikService(st.RequireSql).AsgariSurumAyarlaAsync(Args.S(a, "surum")));
        r.Register("gorunenPersonel", async (st, a) => new { sayi = await new KimlikService(st.RequireSql).GorunenPersonelAsync() });
    }
}
