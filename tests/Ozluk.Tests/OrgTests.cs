using System.Text.Json;
using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class OrgTests
{
    [Fact]
    public void Islem_sayisi()
    {
        Assert.Equal(2, OrgService.IslemSayisi(JsonDocument.Parse("[{\"t\":\"a\"},{\"t\":\"l\"}]").RootElement));
        Assert.Equal(-1, OrgService.IslemSayisi(JsonDocument.Parse("{}").RootElement));
    }

    [Fact]
    public async Task Dizi_olmayan_veya_cok_buyuk_liste_reddedilir()
    {
        var o = new OrgService(null!);
        var e = await Assert.ThrowsAsync<OzlukException>(() => o.YazAsync(JsonDocument.Parse("{}").RootElement));
        Assert.Equal("dogrulama", e.Code);
        var buyuk = "[" + string.Join(",", Enumerable.Repeat("{\"t\":\"l\"}", OrgService.EnCokIslem + 1)) + "]";
        e = await Assert.ThrowsAsync<OzlukException>(() => o.YazAsync(JsonDocument.Parse(buyuk).RootElement));
        Assert.Equal("dogrulama", e.Code);
    }

    [Fact]
    public void Org_betigi_gomulu_ve_tabloya_dogrudan_izin_yok()
    {
        var s = Migrator.Scripts().Single(x => x.Surum == 5);
        Assert.Equal("organizasyon", s.Ad);
        Assert.Contains("yalnızca tüm kurum kapsamlı yönetici", s.Metin);
        Assert.DoesNotContain("GRANT INSERT", s.Metin);
        Assert.DoesNotContain("GRANT UPDATE", s.Metin);
        Assert.DoesNotContain("GRANT DELETE", s.Metin);
    }
}
