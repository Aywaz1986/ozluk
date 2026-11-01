using System.Text.Json;
using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class ArgsTests
{
    private static JsonElement J(string json) => JsonDocument.Parse(json).RootElement.Clone();

    [Fact]
    public void Eksik_veya_yanlis_turde_degerler_varsayilan_doner()
    {
        var a = J("{\"s\":5,\"i\":\"x\",\"b\":\"evet\"}");
        Assert.Equal("d", Args.S(a, "s", "d"));
        Assert.Equal(7, Args.I(a, "i", 7));
        Assert.True(Args.B(a, "b", true));
        Assert.Equal("", Args.S(default, "yok"));
    }

    [Fact]
    public void Dogru_turdeki_degerler_okunur()
    {
        var a = J("{\"s\":\"metin\",\"i\":42,\"b\":true}");
        Assert.Equal("metin", Args.S(a, "s"));
        Assert.Equal(42, Args.I(a, "i"));
        Assert.True(Args.B(a, "b"));
    }
}

public class CommandRegistryTests
{
    [Fact]
    public void Ayni_komut_iki_kez_kaydedilemez()
    {
        var r = new CommandRegistry();
        r.Register("x", (s, a) => Task.FromResult<object?>(null));
        Assert.Throws<InvalidOperationException>(() => r.Register("x", (s, a) => Task.FromResult<object?>(null)));
    }

    [Fact]
    public void Bilinmeyen_komut_null_doner()
    {
        Assert.Null(new CommandRegistry().Find("yok"));
    }

    [Fact]
    public void Tum_uygulama_komutlari_cakismadan_kaydolur()
    {
        var r = new CommandRegistry();
        SystemCommands.Register(r);
        DemoSqlCommands.Register(r);
        SchemaCommands.Register(r);
        foreach (var ad in new[] { "ping", "runtime", "connect", "semaDurum", "semaUygula" })
            Assert.NotNull(r.Find(ad));
    }
}
