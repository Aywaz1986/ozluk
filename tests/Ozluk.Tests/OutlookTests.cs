using Xunit;

namespace Ozluk.Tests;

public class OutlookTests
{
    [Fact]
    public void Alicilar_ayrilir_ve_temizlenir()
    {
        var l = OzlukDemo.OutlookService.Alicilar(" a@b.com; c.d@e.org ,f@g.net ");
        Assert.Equal(new[] { "a@b.com", "c.d@e.org", "f@g.net" }, l);
    }

    [Theory]
    [InlineData("abc")]
    [InlineData("a@b")]
    [InlineData("a b@c.com")]
    public void Gecersiz_adres_reddedilir(string t)
    {
        var e = Assert.Throws<OzlukDemo.OzlukException>(() => OzlukDemo.OutlookService.Alicilar(t));
        Assert.Equal("dogrulama", e.Code);
    }

    [Fact]
    public void Alici_bos_olabilir_ama_en_fazla_20()
    {
        Assert.Empty(OzlukDemo.OutlookService.Alicilar(""));
        Assert.Empty(OzlukDemo.OutlookService.Alicilar(null));
        var cok = string.Join(";", Enumerable.Range(0, 21).Select(i => $"u{i}@k.com"));
        Assert.Throws<OzlukDemo.OzlukException>(() => OzlukDemo.OutlookService.Alicilar(cok));
    }

    [Theory]
    [InlineData(@"..\..\x.xlsx", "x.xlsx")]
    [InlineData("a/b/c.pdf", "c.pdf")]
    [InlineData("", "ek.bin")]
    [InlineData("rapor:2026?.xlsx", "rapor_2026_.xlsx")]
    public void Dosya_adi_guvenli(string g, string b) => Assert.Equal(b, OzlukDemo.OutlookService.GuvenliAd(g));

    [Fact]
    public void Ek_sinirlari()
    {
        var buyuk = new[] { new OzlukDemo.OutlookService.Ek("a", new byte[26 * 1024 * 1024]) };
        Assert.Throws<OzlukDemo.OzlukException>(() => OzlukDemo.OutlookService.EkleriDogrula(buyuk));
        var cok = Enumerable.Range(0, 11).Select(i => new OzlukDemo.OutlookService.Ek("a" + i, new byte[1])).ToList();
        Assert.Throws<OzlukDemo.OzlukException>(() => OzlukDemo.OutlookService.EkleriDogrula(cok));
    }

    [Fact]
    public void Komutlar_kayitli_ve_otomatik_gonderim_yok()
    {
        var r = new OzlukDemo.CommandRegistry();
        OzlukDemo.SystemCommands.Register(r);
        Assert.NotNull(r.Find("outlookTaslak"));
        Assert.NotNull(r.Find("outlookVar"));
        // güvenlik: kod yalnızca Display/Save çağırır; Send hiçbir yerde yok
        var d = new DirectoryInfo(AppContext.BaseDirectory);
        while (d != null && !File.Exists(Path.Combine(d.FullName, "src", "Ozluk.App", "Services", "OutlookService.cs"))) d = d.Parent;
        if (d == null) return;   // kaynak yoksa (yalnızca derlenmiş çıktı) atla
        var kaynak = File.ReadAllText(Path.Combine(d.FullName, "src", "Ozluk.App", "Services", "OutlookService.cs"));
        Assert.DoesNotContain(".Send(", kaynak);
    }
}
