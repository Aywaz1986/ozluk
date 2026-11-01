using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class MigratorTests
{
    [Fact]
    public void Betikler_gomulu_ve_numarali_sirali()
    {
        var s = Migrator.Scripts();
        Assert.NotEmpty(s);
        Assert.Equal(s.Select(x => x.Surum).OrderBy(x => x), s.Select(x => x.Surum));
        Assert.Equal(1, s[0].Surum);
    }

    [Fact]
    public void Her_betik_GO_ile_bloklara_ayrilir_ve_bos_blok_yoktur()
    {
        foreach (var sc in Migrator.Scripts())
        {
            var bloklar = Migrator.Split(sc.Metin).ToList();
            Assert.NotEmpty(bloklar);
            Assert.All(bloklar, b => Assert.False(string.IsNullOrWhiteSpace(b)));
            Assert.DoesNotContain(bloklar, b => b.Trim().Equals("GO", StringComparison.OrdinalIgnoreCase));
        }
    }

    [Fact]
    public void Ilk_betik_sekiz_tabloyu_olusturur()
    {
        var m = Migrator.Scripts()[0].Metin;
        foreach (var t in new[] { "personeller", "organizasyon", "ayarlar", "alan_tanimlari", "belgeler",
                                  "islem_log", "personel_degisiklik", "bilgi_talepleri" })
            Assert.Contains("CREATE TABLE dbo." + t, m);
    }

    [Fact]
    public void Log_tablolari_kullaniciyi_sunucudan_yazar()
    {
        var m = Migrator.Scripts()[0].Metin;
        Assert.Contains("DEFAULT SUSER_SNAME()", m);
    }
}
