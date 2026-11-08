using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class SharedConnTests
{
    private static string Gecici() => Path.Combine(Path.GetTempPath(), "ozluk-test-" + Guid.NewGuid().ToString("N") + ".json");

    [Fact]
    public void Yaz_oku_donusu_ve_parola_tutulmaz()
    {
        var p = Gecici();
        try
        {
            SharedConnection.Write(p, " sunucu1,1433 ", "SST_Ozluk", true, true);
            var c = SharedConnection.Read(p)!;
            Assert.Equal("sunucu1,1433", c.Server);
            Assert.Equal("SST_Ozluk", c.Database);
            Assert.True(c.WindowsAuth);
            Assert.True(c.Trust);
            Assert.Equal("", c.Password);
            Assert.Equal("", c.User);
            var metin = File.ReadAllText(p).ToLowerInvariant();
            Assert.DoesNotContain("password", metin);
            Assert.DoesNotContain("parola", metin);
        }
        finally { File.Delete(p); }
    }

    [Fact]
    public void Dosya_yoksa_veya_bozuksa_null()
    {
        Assert.Null(SharedConnection.Read(Gecici()));
        var p = Gecici();
        try
        {
            File.WriteAllText(p, "{ bozuk");
            Assert.Null(SharedConnection.Read(p));
            File.WriteAllText(p, "{\"server\":\"\",\"database\":\"x\"}");
            Assert.Null(SharedConnection.Read(p));
        }
        finally { File.Delete(p); }
    }

    [Theory]
    [InlineData("", "db")]
    [InlineData("srv", "")]
    [InlineData("srv\nx", "db")]
    public void Gecersiz_giris_reddedilir(string s, string d)
    {
        var e = Assert.Throws<OzlukException>(() => SharedConnection.Write(Gecici(), s, d, true, false));
        Assert.Equal("dogrulama", e.Code);
    }

    [Fact]
    public void Komutlar_kayitli()
    {
        var r = new CommandRegistry();
        SystemCommands.Register(r);
        Assert.NotNull(r.Find("varsayilanBaglantiYaz"));
        Assert.NotNull(r.Find("varsayilanBaglantiDurum"));
    }
}
