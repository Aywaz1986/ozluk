using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class Dilim11Tests
{
    [Fact]
    public void Belge_imza_betigi_dogrudan_izin_vermez_ve_icerik_okumaz()
    {
        var s = Migrator.Scripts().Single(x => x.Surum == 14);
        Assert.Equal("belge_imza", s.Ad);
        Assert.Contains("WITH EXECUTE AS OWNER", s.Metin);
        Assert.Contains("GRANT EXECUTE ON dbo.sp_belge_imza", s.Metin);
        Assert.DoesNotContain("b.veri", s.Metin);
        Assert.DoesNotContain("GRANT SELECT", s.Metin);
    }

    [Theory]
    [InlineData("0.1.25", true)]
    [InlineData("0.0.0", true)]
    [InlineData("1.2", true)]
    [InlineData("abc", false)]
    [InlineData("", false)]
    public void Asgari_surum_bicimi(string v, bool gecerli) => Assert.Equal(gecerli, Surum.TryParse(v, out _));

    [Fact]
    public void Asgari_surum_calisan_surumden_buyuk_olamaz()
    {
        Assert.True(Surum.Karsilastir("99.0.0", AppInfo.Version) > 0);
        Assert.True(Surum.Karsilastir("0.0.0", AppInfo.Version) <= 0);
    }

    [Fact]
    public void Asgari_surum_komutlari_kayitli()
    {
        var r = new CommandRegistry();
        KimlikCommands.Register(r);
        Assert.True(r.Find("asgariSurumOku") is not null);
        Assert.True(r.Find("asgariSurumAyarla") is not null);
    }
}
