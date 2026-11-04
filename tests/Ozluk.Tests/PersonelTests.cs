using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class PersonelTests
{
    [Fact]
    public void Kolonlar_id_ile_baslar_foto_ve_rv_icermez_tekrarsizdir()
    {
        var k = PersonelService.Kolonlar;
        Assert.Equal("id", k[0]);
        Assert.DoesNotContain("foto", k);
        Assert.DoesNotContain("rv", k);
        Assert.Equal(k.Length, k.Distinct().Count());
        Assert.Equal(38, k.Length);
    }

    [Fact]
    public void Sayfa_sql_sirali_ve_parametreli_foto_yok()
    {
        var s = PersonelService.SayfaSql();
        Assert.Contains("TOP (@n)", s);
        Assert.Contains("id > @son", s);
        Assert.Contains("ORDER BY id", s);
        Assert.DoesNotContain("foto", s);
        Assert.DoesNotMatch(@"\brv\b", s);
    }

    [Theory]
    [InlineData(0, 1000)]
    [InlineData(-5, 1000)]
    [InlineData(50, 50)]
    [InlineData(99999, 2000)]
    public void Sayfa_boyutu_sinirlanir(int girdi, int beklenen) =>
        Assert.Equal(beklenen, PersonelService.Sinirla(girdi));

    [Fact]
    public void Degerler_arayuz_bicimine_cevrilir()
    {
        Assert.Null(PersonelService.Deger(null));
        Assert.Null(PersonelService.Deger(DBNull.Value));
        Assert.Equal("2024-03-05", PersonelService.Deger(new DateTime(2024, 3, 5)));
        Assert.Equal("2024-03-05", PersonelService.Deger(new DateOnly(2024, 3, 5)));
        Assert.Equal(1, PersonelService.Deger(true));
        Assert.Equal("ç", PersonelService.Deger("ç"));
        Assert.Equal(3, PersonelService.Deger(3));
    }
}
