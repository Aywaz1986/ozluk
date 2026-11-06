using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class LogTests
{
    [Theory]
    [InlineData("2026-13-01", "2026-12-01")]
    [InlineData("01.11.2026", "2026-12-01")]
    [InlineData("2026-12-01", "2026-11-01")]
    [InlineData("", "2026-11-01")]
    public async Task Gecersiz_aralik_reddedilir(string bas, string bit)
    {
        var e = await Assert.ThrowsAsync<OzlukException>(() => new LogService(null!).ListeAsync(bas, bit, 0, 5000));
        Assert.Equal("dogrulama", e.Code);
    }

    [Fact]
    public void Betik_log_yetkisi_ve_kapsam_denetler()
    {
        var s = Migrator.Scripts().Single(x => x.Surum == 13);
        Assert.Equal("log_oku", s.Ad);
        Assert.Contains("fn_yetki(N'log')", s.Metin);
        Assert.Contains("WITH EXECUTE AS OWNER", s.Metin);
        Assert.DoesNotContain("GRANT SELECT", s.Metin);
    }
}
