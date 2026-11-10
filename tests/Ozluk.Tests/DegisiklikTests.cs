using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class DegisiklikTests
{
    [Theory]
    [InlineData("onaylandi", true)]
    [InlineData("reddedildi", true)]
    [InlineData("bekliyor", false)]
    [InlineData("yerine", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void KararGecerli_YalnizOnayVeRed(string? k, bool beklenen) => Assert.Equal(beklenen, DegisiklikService.KararGecerli(k));

    [Fact]
    public void Betik18_PersonelYalnizcaHakliAlanlariGonderir()
    {
        var m = Migrator.Scripts().Single(x => x.Surum == 18).Metin;
        Assert.Contains("hak = N'onayli'", m);                              // sunucuda hak denetimi
        Assert.Contains("fn_yetki(N'onay')", m);                            // onay yetkisi sunucuda zorunlu
        Assert.Contains("Kendi talebinizi kendiniz onaylayamazsınız", m);   // iki göz (yönetici hariç)
        Assert.DoesNotContain("GRANT SELECT ON dbo.degisiklik_talepleri", m);
        Assert.DoesNotContain("GRANT UPDATE", m);
        Assert.Contains("N'kullanici_adi'", m);                             // kimlik alanı değiştirilemez
    }
}
