using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class KimlikTests
{
    [Theory]
    [InlineData("0.1.25", "0.1.9", 1)]
    [InlineData("0.1.9", "0.1.25", -1)]
    [InlineData("0.1.25", "0.1.25", 0)]
    [InlineData("1.0", "1.0.0", 0)]
    [InlineData("0.1.2", "bozuk", 1)]
    public void Surum_karsilastirma(string a, string b, int beklenen) =>
        Assert.Equal(beklenen, Surum.Karsilastir(a, b));

    [Fact]
    public void Sema_yoksa_engellemez_ama_bildirir()
    {
        var s = Surum.Denetle("0.1.5", null, null, 2);
        Assert.Equal("semaYok", s.Durum); Assert.False(s.Engelle);
    }

    [Fact]
    public void Eski_uygulama_engellenir()
    {
        var s = Surum.Denetle("0.1.5", "0.1.9", 2, 2);
        Assert.Equal("uygulamaEski", s.Durum); Assert.True(s.Engelle);
    }

    [Fact]
    public void Veritabani_semasi_uygulamadan_yeniyse_engellenir()
    {
        var s = Surum.Denetle("0.1.5", "0.0.0", 3, 2);
        Assert.Equal("semaYeni", s.Durum); Assert.True(s.Engelle);
    }

    [Fact]
    public void Sema_eskiyse_engellemez_yoneticiyi_uyarir()
    {
        var s = Surum.Denetle("0.1.5", "0.0.0", 1, 2);
        Assert.Equal("semaEski", s.Durum); Assert.False(s.Engelle);
    }

    [Fact]
    public void Uyumluysa_tamam()
    {
        var s = Surum.Denetle("0.1.5", "0.1.5", 2, 2);
        Assert.Equal("tamam", s.Durum); Assert.False(s.Engelle);
    }

    [Fact]
    public void Roller()
    {
        Assert.True(Yetki.Gecerli("ik")); Assert.False(Yetki.Gecerli("admin")); Assert.False(Yetki.Gecerli(null));
        Assert.True(Yetki.YazabilirMi("ik")); Assert.True(Yetki.YazabilirMi("yonetici")); Assert.False(Yetki.YazabilirMi("goruntuleyici"));
        Assert.True(Yetki.YoneticiMi("yonetici")); Assert.False(Yetki.YoneticiMi("ik"));
    }

    [Fact]
    public void Guvenlik_betigi_gomulu_ve_bloklara_ayrilir()
    {
        var s = Migrator.Scripts().Single(x => x.Surum == 2);
        Assert.Equal("guvenlik", s.Ad);
        var b = Migrator.Split(s.Metin).ToList();
        Assert.Contains(b, x => x.Contains("CREATE SECURITY POLICY"));
        // CREATE FUNCTION/PROCEDURE/POLICY kendi GO bloğunda olmalı
        Assert.All(b.Where(x => x.StartsWith("CREATE FUNCTION") || x.StartsWith("CREATE PROCEDURE") || x.StartsWith("CREATE SECURITY")),
            x => Assert.Equal(1, System.Text.RegularExpressions.Regex.Matches(x, @"(?m)^CREATE (FUNCTION|PROCEDURE|SECURITY)").Count));
    }

    [Fact]
    public void Log_varsayilani_ORIGINAL_LOGIN_kullanir()
    {
        var m = Migrator.Scripts().Single(x => x.Surum == 2).Metin;
        Assert.Contains("DEFAULT ORIGINAL_LOGIN() FOR kullanici", m);
    }

    [Theory]
    [InlineData(false, "yonetici", true)]    // kayıtsız: eşleştirme denenir
    [InlineData(true, "personel", true)]     // personel: eşleşme yenilenir
    [InlineData(true, "yonetici", false)]    // yöneticinin tanımlı hesabına dokunulmaz
    [InlineData(true, "ik", false)]
    public void EslestirGerekir_KayitsizVeyaPersonel(bool kayitli, string rol, bool beklenen)
    {
        var ben = new Dictionary<string, object?> { ["kayitli"] = kayitli, ["rol"] = rol };
        Assert.Equal(beklenen, KimlikService.EslestirGerekir(ben));
    }

    [Fact]
    public void Betik17_PersonelRolu_KapsamVeYetkiVermez()
    {
        var m = Migrator.Scripts().Single(x => x.Surum == 17).Metin;
        Assert.Contains("rol <> N'personel'", m);                 // fn_kapsam personel satırını dışlar
        Assert.Contains("GRANT EXECUTE ON dbo.sp_personel_eslestir", m);
        Assert.DoesNotContain("INSERT dbo.rol_yetki", m);         // personel rolüne yetki kodu verilmez
        Assert.Contains("@yaz = 0 AND EXISTS (SELECT 1 FROM dbo.fn_kendi", m);   // kendi satırı yalnızca okuma
        // fn_yonetici, fn_kapsam'a şema bağlı: önce kaldırılmadan fn_kapsam ALTER edilemez (sunucu hatası 3729 benzeri)
        Assert.True(m.IndexOf("DROP FUNCTION IF EXISTS dbo.fn_yonetici", StringComparison.Ordinal) < m.IndexOf("ALTER FUNCTION dbo.fn_kapsam", StringComparison.Ordinal));
        Assert.True(m.IndexOf("ALTER FUNCTION dbo.fn_kapsam", StringComparison.Ordinal) < m.IndexOf("CREATE FUNCTION dbo.fn_yonetici", StringComparison.Ordinal));
    }
}
