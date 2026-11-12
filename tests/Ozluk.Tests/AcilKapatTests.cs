using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class AcilKapatTests
{
    [Fact]
    public void Betik19_AyrilanKendiKartinaGiremez()
    {
        var m = Migrator.Scripts().Single(x => x.Surum == 19).Metin;
        Assert.Contains("WHERE @ayrilis IS NULL", m);   // ayrılış tarihi doluysa fn_kendi satır vermez
        Assert.Contains("dbo.fn_satir(org_id, kullanici_adi, ayrilis_tarihi, 0)", m);
        // policy → fn_satir → fn_kendi sırasıyla kaldırılır, ters sırayla kurulur (şema bağlı zincir)
        int p = m.IndexOf("DROP SECURITY POLICY IF EXISTS dbo.pol_personeller", StringComparison.Ordinal);
        int s = m.IndexOf("DROP FUNCTION IF EXISTS dbo.fn_satir", StringComparison.Ordinal);
        int k = m.IndexOf("DROP FUNCTION IF EXISTS dbo.fn_kendi", StringComparison.Ordinal);
        int ck = m.IndexOf("CREATE FUNCTION dbo.fn_kendi", StringComparison.Ordinal);
        int cs = m.IndexOf("CREATE FUNCTION dbo.fn_satir", StringComparison.Ordinal);
        int cp = m.IndexOf("CREATE SECURITY POLICY dbo.pol_personeller", StringComparison.Ordinal);
        Assert.True(p >= 0 && p < s && s < k && k < ck && ck < cs && cs < cp);
    }

    [Fact]
    public void Betik19_SpBen_KapaliAlaniYoneticiyiKilitlemez()
    {
        var m = Migrator.Scripts().Single(x => x.Surum == 19).Metin;
        Assert.Contains("anahtar = N'acil_kapat'", m);
        Assert.Contains("ISNULL(k.rol, N'') <> N'yonetici'", m);
        Assert.Contains("AS kapali", m);
        Assert.Contains("AS kapali_mesaj", m);
    }
}

public class OnaysizHakTests
{
    [Fact]
    public void Betik20_YazmaAnahtariVeBlokYuklemi()
    {
        var m = Migrator.Scripts().Single(x => x.Surum == 20).Metin;
        Assert.Contains("dbo.fn_yaz(org_id, kullanici_adi, ayrilis_tarihi) ON dbo.personeller AFTER UPDATE", m);
        Assert.Contains("SESSION_CONTEXT(N'yaz_anahtar')", m);
        Assert.DoesNotContain("GRANT", m);   // anahtar tablosuna kimseye izin verilmez
        // anahtar yalnızca try içinde yazılır, hem sonda hem hata yolunda silinir
        Assert.Equal(2, System.Text.RegularExpressions.Regex.Matches(m, @"@key = N'yaz_anahtar', @value = NULL").Count);
    }

    [Theory]
    [InlineData("N'kullanici_adi'")]
    [InlineData("N'org_id'")]
    [InlineData("N'ayrilis_tarihi'")]
    [InlineData("N'foto'")]
    public void Betik20_KimlikVeYetkiAlanlariDegistirilemez(string alan)
    {
        var m = Migrator.Scripts().Single(x => x.Surum == 20).Metin;
        int i = m.IndexOf("alan IN (N'id'", StringComparison.Ordinal);
        Assert.True(i > 0 && m.IndexOf(alan, i, 250, StringComparison.Ordinal) > 0);
    }

    [Fact]
    public void Betik20_OnayliVeOnaysizHaklarIslenir()
    {
        var m = Migrator.Scripts().Single(x => x.Surum == 20).Metin;
        Assert.Contains("j.hak IN (N'onayli', N'onaysiz')", m);
        Assert.Contains("Onaysız hak: doğrudan işlendi", m);
    }
}

public class DosyaTalebiTests
{
    [Theory]
    [InlineData("foto", true)]
    [InlineData("belge:Diploma", true)]
    [InlineData("belge:", false)]
    [InlineData("gsm_no", false)]
    [InlineData(null, false)]
    public void DosyaAlanGecerli(string? alan, bool beklenen) => Assert.Equal(beklenen, DegisiklikService.DosyaAlanGecerli(alan));

    [Fact]
    public void Betik21_HakVeBoyutSunucudaDenetlenir_KararDosyayiSiler()
    {
        var m = Migrator.Scripts().Single(x => x.Surum == 21).Metin;
        Assert.Contains("personel_belge_hak", m);
        Assert.Contains("6 * 1024 * 1024", m);
        Assert.Contains("DELETE dbo.talep_dosyalari WHERE talep_id = @id", m);
        Assert.Contains("GRANT EXECUTE ON dbo.sp_dosya_talep_gonder", m);
        Assert.DoesNotContain("GRANT SELECT", m);   // dosya tablosuna doğrudan izin yok
    }
}

public class BelgeAdlandirTests
{
    [Fact]
    public void Betik22_YalnizcaAdDegisir_KapsamVeYetkiDenetlenir()
    {
        var m = Migrator.Scripts().Single(x => x.Surum == 22).Metin;
        Assert.Contains("fn_yetki(N'edit')", m);
        Assert.Contains("fn_kapsam(p.org_id, 1)", m);
        Assert.Contains("UPDATE b SET dosya_adi = o.ad", m);
        Assert.DoesNotContain("veri =", m);   // içeriğe dokunulmaz
        Assert.Contains("GRANT EXECUTE ON dbo.sp_belge_adlandir", m);
    }
}

public class ZoomAyarTests
{
    [Theory]
    [InlineData(0.1, 0.5)]
    [InlineData(1.0, 1.0)]
    [InlineData(1.254, 1.25)]
    [InlineData(9.0, 2.0)]
    public void Sinirla(double girdi, double beklenen) => Assert.Equal(beklenen, ZoomAyar.Sinirla(girdi));

    [Fact]
    public void YazOku_DosyadanGeriGelir_BozukDosyadaYuzde100()
    {
        var d = Path.Combine(Path.GetTempPath(), "ozluk-zoom-" + Guid.NewGuid().ToString("N") + ".txt");
        try
        {
            Assert.Equal(1.0, ZoomAyar.Oku(d));            // dosya yok
            ZoomAyar.Yaz(d, 1.5);
            Assert.Equal(1.5, ZoomAyar.Oku(d));
            File.WriteAllText(d, "bozuk");
            Assert.Equal(1.0, ZoomAyar.Oku(d));
        }
        finally { File.Delete(d); }
    }
}

public class Collation23Tests
{
    [Fact]
    public void Betik23_GeciciTabloSutunlariVeritabaniHarmanlamasinda()
    {
        var m = Migrator.Scripts().Single(x => x.Surum == 23).Metin;
        int i = m.IndexOf("CREATE TABLE #l", StringComparison.Ordinal);
        var satir = m[i..m.IndexOf(';', i)];
        Assert.Contains("alan NVARCHAR(60) COLLATE DATABASE_DEFAULT", satir);
        Assert.Contains("hak NVARCHAR(12) COLLATE DATABASE_DEFAULT", satir);
    }

    [Fact]
    public void YeniGeciciTablolar_MetinSutunlarindaHarmanlamaBelirtilir()
    {
        // 023 ve sonrası betiklerde (020 içindeki eski yordam 023 ile değiştirildi) metin sütunlu geçici tablo açılıyorsa COLLATE DATABASE_DEFAULT şart (tempdb Latin1_General_CI_AS)
        foreach (var s in Migrator.Scripts().Where(x => x.Surum >= 23))
            foreach (System.Text.RegularExpressions.Match t in System.Text.RegularExpressions.Regex.Matches(s.Metin, @"CREATE TABLE #\w+ \(([^;]*)\);"))
                foreach (var kol in t.Groups[1].Value.Split(", ").Where(k => k.Contains("NVARCHAR")))
                    Assert.Contains("COLLATE DATABASE_DEFAULT", kol);
    }
}

public class KullaniciKaldir24Tests
{
    [Fact]
    public void Betik_YoneticiKendiniVePersoneliKaldiramaz_SonYoneticiKorunur()
    {
        var m = Migrator.Scripts().Single(x => x.Surum == 24).Metin;
        Assert.Contains("sp_kullanici_kaldir", m);
        Assert.Contains("rol = N'yonetici' AND kapsam_org_id IS NULL", m);
        Assert.Contains("@hesap = ORIGINAL_LOGIN()", m);
        Assert.Contains("rol <> N'personel'", m);
        Assert.Contains("En az bir etkin", m);
        Assert.Contains("GRANT EXECUTE ON dbo.sp_kullanici_kaldir TO ozluk_kullanici", m);
    }
}

public class ZoomKisisel22Tests
{
    [Fact]
    public void KisiselVar_YazinceTrue_SilinceFalse()
    {
        var d = Path.Combine(Path.GetTempPath(), "ozluk-zoom-" + Guid.NewGuid().ToString("N") + ".txt");
        try
        {
            Assert.False(ZoomAyar.KisiselVar(d));
            ZoomAyar.Yaz(d, 1.25);
            Assert.True(ZoomAyar.KisiselVar(d));
            ZoomAyar.Sil(d);
            Assert.False(ZoomAyar.KisiselVar(d));
            ZoomAyar.Sil(d); // yokken de hata vermez
        }
        finally { if (File.Exists(d)) File.Delete(d); }
    }
}
