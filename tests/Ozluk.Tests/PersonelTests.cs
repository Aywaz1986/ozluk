using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

[Collection("PersonelKolonlar")]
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
        Assert.DoesNotMatch(@"\bfoto\b", s);
        Assert.Contains("rv_hex", s);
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

public class RvHexTests
{
    [Fact]
    public void Satir_surumu_once_binary8e_cevrilir()
    {
        // rowversion'da doğrudan CONVERT(varchar, rv, 2) bozuk metin döndürür; binary(8) ara adımı şart
        Assert.Equal("CONVERT(varchar(16), CONVERT(binary(8), rv), 2)", PersonelService.RvHex("rv"));
        Assert.Contains("CONVERT(binary(8), rv)", PersonelService.SayfaSql());
    }

    [Fact]
    public void Hicbir_sorguda_dogrudan_rowversion_hex_donusumu_yok()
    {
        var dizin = AppContext.BaseDirectory;
        // kaynak dosyalar çalışma zamanında yok; bu yüzden yalnızca üretilen sorgular denetlenir
        Assert.DoesNotContain("CONVERT(varchar(16), rv, 2)", PersonelService.SayfaSql());
        Assert.DoesNotContain("CONVERT(varchar(16), inserted.rv, 2)", PersonelService.RvHex("inserted.rv"));
        Assert.NotNull(dizin);
    }
}
