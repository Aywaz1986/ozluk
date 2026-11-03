using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class SqlServiceTests
{
    [Fact]
    public void Satir_surumu_sekiz_bayta_cevrilir()
    {
        Assert.Equal(new byte[] { 0, 0, 0, 0, 0, 0, 0x07, 0xD1 }, SqlService.RvBytes("0x00000000000007D1"));
        Assert.Equal(8, SqlService.RvBytes("00000000000007d1").Length);
    }

    [Theory]
    [InlineData("")]
    [InlineData("0x12")]
    [InlineData("0xZZZZZZZZZZZZZZZZ")]
    public void Gecersiz_satir_surumu_reddedilir(string v)
    {
        Assert.Throws<OzlukException>(() => SqlService.RvBytes(v));
    }
}
