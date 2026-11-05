using System.Text.Json;
using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class YazmaTests
{
    private static JsonElement J(string s) => JsonDocument.Parse(s).RootElement.Clone();

    [Fact]
    public void Kolon_dogrulama_id_ve_bilinmeyeni_reddeder()
    {
        Assert.True(YazmaService.GecerliKolon("sicil_no"));
        Assert.False(YazmaService.GecerliKolon("id"));
        Assert.False(YazmaService.GecerliKolon("foto"));
        Assert.False(YazmaService.GecerliKolon("rv; DROP TABLE x"));
    }

    [Fact]
    public void Bos_metin_NULL_olur_metin_kirpilir()
    {
        Assert.Null(YazmaService.Cevir("unvan", J("\"  \"")));
        Assert.Null(YazmaService.Cevir("unvan", J("null")));
        Assert.Equal("Şef", YazmaService.Cevir("unvan", J("\" Şef \"")));
    }

    [Fact]
    public void Tarih_ve_sayi_donusumu()
    {
        Assert.Equal(new DateTime(2024, 3, 5), YazmaService.Cevir("dogum_tarihi", J("\"2024-03-05\"")));
        Assert.Throws<OzlukException>(() => YazmaService.Cevir("dogum_tarihi", J("\"05.03.2024\"")));
        Assert.Equal(3, YazmaService.Cevir("cocuk_sayisi", J("3")));
        Assert.Equal(7, YazmaService.Cevir("org_id", J("\"7\"")));
        Assert.Throws<OzlukException>(() => YazmaService.Cevir("cocuk_sayisi", J("\"abc\"")));
    }

    [Fact]
    public void Esitlik_null_ile_bos_metni_ayni_sayar()
    {
        Assert.True(YazmaService.Esit(null, ""));
        Assert.True(YazmaService.Esit(DBNull.Value, " "));
        Assert.True(YazmaService.Esit(new DateTime(2024, 3, 5), "2024-03-05"));
        Assert.True(YazmaService.Esit(0, "0"));
        Assert.False(YazmaService.Esit("a", "b"));
    }

    [Fact]
    public void Yazma_betigi_gomulu_ve_guvenli()
    {
        var s = Migrator.Scripts().Single(x => x.Surum == 3);
        Assert.Equal("yazma", s.Ad);
        Assert.Contains("BEFORE DELETE", s.Metin);
        Assert.Contains("GRANT INSERT, UPDATE, DELETE ON dbo.personeller", s.Metin);
        var b = Migrator.Split(s.Metin).ToList();
        Assert.All(b.Where(x => x.StartsWith("CREATE FUNCTION") || x.StartsWith("CREATE PROCEDURE") || x.StartsWith("ALTER SECURITY")),
            x => Assert.DoesNotContain("GRANT", x.Replace("GRANT EXECUTE ON dbo.sp_gecmis", "")));
    }
}
