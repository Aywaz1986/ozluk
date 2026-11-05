using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class AyarTests
{
    [Theory]
    [InlineData("kurallar", true)]
    [InlineData("durum_gruplari", true)]
    [InlineData("a1_b2", true)]
    [InlineData("", false)]
    [InlineData("Kurallar", false)]
    [InlineData("a b", false)]
    [InlineData("x';DROP TABLE y--", false)]
    public void Anahtar_dogrulama(string k, bool beklenen) => Assert.Equal(beklenen, AyarService.GecerliAnahtar(k));

    [Fact]
    public void Ayar_betigi_gomulu_ve_yordamlar_yetki_denetler()
    {
        var s = Migrator.Scripts().Single(x => x.Surum == 4);
        Assert.Equal("ayarlar", s.Ad);
        Assert.Contains("Ortak ayarı yalnızca yönetici", s.Metin);
        Assert.DoesNotContain("GRANT SELECT ON dbo.ayarlar", s.Metin);
        Assert.DoesNotContain("GRANT INSERT", s.Metin);
        var b = Migrator.Split(s.Metin).ToList();
        Assert.All(b.Where(x => x.StartsWith("CREATE PROCEDURE")),
            x => Assert.Equal(1, System.Text.RegularExpressions.Regex.Matches(x, @"(?m)^CREATE PROCEDURE").Count));
    }
}
