using System.Text.Json;
using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class TalepTests
{
    [Fact]
    public async Task Yaz_dizi_ve_boyut_dogrular()
    {
        var t = new TalepService(null!);
        var e = await Assert.ThrowsAsync<OzlukException>(() => t.YazAsync(JsonDocument.Parse("{}").RootElement));
        Assert.Equal("dogrulama", e.Code);
        var buyuk = "[" + string.Join(",", Enumerable.Repeat("{\"t\":\"u\"}", TalepService.EnCokIslem + 1)) + "]";
        e = await Assert.ThrowsAsync<OzlukException>(() => t.YazAsync(JsonDocument.Parse(buyuk).RootElement));
        Assert.Equal("dogrulama", e.Code);
    }

    [Fact]
    public void Gunluk_beyaz_listesinde_bilgi_talebi_var()
        => Assert.Contains("Bilgi talebi", YazmaService.IzinliGunlukTurleri);

    [Fact]
    public void Talep_betigi_tabloya_dogrudan_izin_vermez_yanit_yalniz_yonetici_ik()
    {
        var s = Migrator.Scripts().Single(x => x.Surum == 9);
        Assert.Equal("talepler", s.Ad);
        Assert.Equal(2, System.Text.RegularExpressions.Regex.Matches(s.Metin, "WITH EXECUTE AS OWNER").Count);
        Assert.Contains("CASE WHEN @rol IN (N'yonetici', N'ik') THEN t.yanit END", s.Metin);
        Assert.DoesNotContain("GRANT SELECT", s.Metin);
        Assert.DoesNotContain("GRANT INSERT", s.Metin);
    }
}
