using System.Text.Json;
using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class BelgeTests
{
    [Theory]
    [InlineData("application/pdf", true)]
    [InlineData("image/jpeg", true)]
    [InlineData("image/svg+xml", false)]
    [InlineData("text/html", false)]
    [InlineData(null, false)]
    public void Mime_beyaz_liste(string? m, bool beklenen) => Assert.Equal(beklenen, BelgeService.GecerliMime(m));

    [Fact]
    public void Cok_buyuk_kaba_kontrol()
    {
        Assert.False(BelgeService.CokBuyuk(Convert.ToBase64String(new byte[1000])));
        Assert.True(BelgeService.CokBuyuk(new string('A', BelgeService.EnBuyukBayt * 2)));
    }

    [Fact]
    public async Task Ekle_gecersiz_girdiyi_sunucuya_gitmeden_reddeder()
    {
        var b = new BelgeService(null!);
        var e = await Assert.ThrowsAsync<OzlukException>(() => b.EkleAsync(1, "Diğer", "x", "x.svg", "image/svg+xml", 1, "AAAA"));
        Assert.Equal("dogrulama", e.Code);
        e = await Assert.ThrowsAsync<OzlukException>(() => b.EkleAsync(1, "Diğer", "x", "x.pdf", "application/pdf", 1, "***bozuk***"));
        Assert.Equal("dogrulama", e.Code);
        e = await Assert.ThrowsAsync<OzlukException>(() => b.EkleAsync(1, "Diğer", "x", "x.pdf", "application/pdf", 1, ""));
        Assert.Equal("dogrulama", e.Code);
    }

    [Fact]
    public async Task Foto_kimlik_dizisi_ve_boyut_dogrulanir()
    {
        var b = new BelgeService(null!);
        var e = await Assert.ThrowsAsync<OzlukException>(() => b.FotolarAsync(JsonDocument.Parse("{}").RootElement));
        Assert.Equal("dogrulama", e.Code);
        var cok = "[" + string.Join(",", Enumerable.Range(1, BelgeService.EnCokFotoKimlik + 1)) + "]";
        e = await Assert.ThrowsAsync<OzlukException>(() => b.FotolarAsync(JsonDocument.Parse(cok).RootElement));
        Assert.Equal("dogrulama", e.Code);
        Assert.Empty(await b.FotolarAsync(JsonDocument.Parse("[]").RootElement));
    }

    [Fact]
    public void Belge_betigi_tabloya_dogrudan_izin_vermez_ve_yordamlar_owner_ile_calisir()
    {
        var s = Migrator.Scripts().Single(x => x.Surum == 7);
        Assert.Equal("belge_foto", s.Ad);
        Assert.DoesNotContain("GRANT SELECT ON dbo.belgeler", s.Metin);
        Assert.DoesNotContain("GRANT INSERT", s.Metin);
        Assert.DoesNotContain("GRANT DELETE", s.Metin);
        Assert.Equal(5, System.Text.RegularExpressions.Regex.Matches(s.Metin, "WITH EXECUTE AS OWNER").Count);
        Assert.Equal(5, System.Text.RegularExpressions.Regex.Matches(s.Metin, @"GRANT EXECUTE ON dbo\.sp_belge_").Count);
    }
}

public class BirlestirmeTests
{
    [Theory]
    [InlineData(0, 1)]
    [InlineData(1, 0)]
    [InlineData(3, 3)]
    public async Task Tasi_gecersiz_kimligi_reddeder(int k, int h)
    {
        var e = await Assert.ThrowsAsync<OzlukException>(() => new BelgeService(null!).TasiAsync(k, h));
        Assert.Equal("dogrulama", e.Code);
    }

    [Fact]
    public void Birlestirme_betigi_yalniz_yonetici_ve_dogrudan_izin_yok()
    {
        var s = Migrator.Scripts().Single(x => x.Surum == 8);
        Assert.Equal("birlestirme", s.Ad);
        Assert.Contains("rol = N'yonetici'", s.Metin);
        Assert.Contains("WITH EXECUTE AS OWNER", s.Metin);
        Assert.DoesNotContain("GRANT UPDATE", s.Metin);
    }
}
