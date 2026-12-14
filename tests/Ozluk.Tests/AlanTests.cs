using System.Text.Json;
using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

[Collection("PersonelKolonlar")] // PersonelService.Kolonlar statik: aynı koleksiyondaki sınıflar sırayla çalışır
public class AlanTests
{
    [Theory]
    [InlineData("ek_1", true)]
    [InlineData("ek_123456789", true)]
    [InlineData("ek_", false)]
    [InlineData("ek_1; DROP TABLE x", false)]
    [InlineData("sicil_no", false)]
    [InlineData("EK_1", false)]
    public void Ek_sutun_adi_dogrulama(string k, bool beklenen) => Assert.Equal(beklenen, PersonelService.EkMi(k));

    [Fact]
    public void Ek_sutunlar_kolon_listesine_eklenir_ve_gecersizler_atilir()
    {
        try
        {
            PersonelService.EkAyarla(new[] { "ek_2", "ek_2", "x'; DROP", "ek_5" });
            var k = PersonelService.Kolonlar;
            Assert.Equal(PersonelService.Temel.Length + 2, k.Length);
            Assert.Equal("ek_2", k[^2]);
            Assert.True(YazmaService.GecerliKolon("ek_5"));
            Assert.False(YazmaService.GecerliKolon("ek_9"));
            Assert.Contains("ek_2", PersonelService.SayfaSql(k));
        }
        finally { PersonelService.EkAyarla(Array.Empty<string>()); }
    }

    [Fact]
    public async Task Alan_yaz_dizi_ve_boyut_dogrular()
    {
        var a = new AlanService(null!);
        var e = await Assert.ThrowsAsync<OzlukException>(() => a.YazAsync(JsonDocument.Parse("{}").RootElement));
        Assert.Equal("dogrulama", e.Code);
        var buyuk = "[" + string.Join(",", Enumerable.Repeat("{\"t\":\"l\"}", AlanService.EnCokIslem + 1)) + "]";
        e = await Assert.ThrowsAsync<OzlukException>(() => a.YazAsync(JsonDocument.Parse(buyuk).RootElement));
        Assert.Equal("dogrulama", e.Code);
    }

    [Fact]
    public void Alan_betigi_yalnizca_ek_sutun_ekler_ve_dogrudan_izin_vermez()
    {
        var s = Migrator.Scripts().Single(x => x.Surum == 6);
        Assert.Equal("ozel_alanlar", s.Ad);
        Assert.Contains("EXECUTE AS OWNER", s.Metin);
        Assert.Contains("QUOTENAME(N'ek_'", s.Metin);
        Assert.Contains("yalnızca tüm kurum kapsamlı yönetici", s.Metin);
        Assert.DoesNotContain("GRANT ALTER", s.Metin);
        Assert.DoesNotContain("GRANT INSERT", s.Metin);
    }
}
