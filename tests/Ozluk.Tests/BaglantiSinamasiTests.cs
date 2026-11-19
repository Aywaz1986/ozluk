using System.Net;
using System.Net.Sockets;
using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class BaglantiSinamasiTests
{
    [Theory]
    [InlineData("TOKA03,50959", "TOKA03", 50959, null)]
    [InlineData("tcp:TOKA03,50959", "TOKA03", 50959, null)]
    [InlineData("TOKA03", "TOKA03", null, null)]
    [InlineData("10.1.2.3,1433", "10.1.2.3", 1433, null)]
    [InlineData("TOKA03:50959", "TOKA03", 50959, null)]
    [InlineData("SUNUCU\\ORNEK", "SUNUCU", null, "ORNEK")]
    [InlineData("  (local) ", "(local)", null, null)]
    [InlineData("TOKA03,abc", "TOKA03", null, null)]
    [InlineData("TOKA03,99999", "TOKA03", null, null)]
    public void SunucuAyir_biçimleri_tanir(string girdi, string host, int? port, string? ornek)
    {
        var h = BaglantiSinamasi.SunucuAyir(girdi);
        Assert.Equal(host, h.Host);
        Assert.Equal(port, h.Port);
        Assert.Equal(ornek, h.Ornek);
    }

    [Fact]
    public void Yerel_adlar_taninir()
    {
        Assert.True(BaglantiSinamasi.YerelMi("."));
        Assert.True(BaglantiSinamasi.YerelMi("(local)"));
        Assert.True(BaglantiSinamasi.YerelMi("localhost"));
        Assert.True(BaglantiSinamasi.YerelMi(Environment.MachineName));
        Assert.False(BaglantiSinamasi.YerelMi("TOKA03"));
    }

    [Fact]
    public async Task Tcp_acik_port_basarili_kapali_port_basarisiz()
    {
        var l = new TcpListener(IPAddress.Loopback, 0);
        l.Start();
        var port = ((IPEndPoint)l.LocalEndpoint).Port;
        var acik = await BaglantiSinamasi.TcpDeneAsync(IPAddress.Loopback, port, 3000);
        Assert.True(acik.Ok);
        l.Stop();
        var kapali = await BaglantiSinamasi.TcpDeneAsync(IPAddress.Loopback, port, 3000);
        Assert.False(kapali.Ok);
        Assert.False(string.IsNullOrEmpty(kapali.Hata));
    }

    private static BaglantiSinamasi.Adim A(string ad, string durum, string ayrinti = "") => new(ad, durum, ayrinti, 0);

    [Fact]
    public void Karar_dns_hatasi()
    {
        var (k, s) = BaglantiSinamasi.KararVer([A("Ad çözümleme", "hata"), A("Port bağlantısı", "hata", "zaman aşımı")], "TOKA03", 50959, "10.0.0.5");
        Assert.Equal("hata", s);
        Assert.Contains("çözülemiyor", k);
    }

    [Fact]
    public void Karar_port_zaman_asimi_ip_yi_ve_portu_soyler()
    {
        var (k, s) = BaglantiSinamasi.KararVer([A("Ad çözümleme", "tamam"), A("Port bağlantısı", "hata", "10.1.1.1:50959 → 0/1 başarılı (zaman aşımı)")], "TOKA03", 50959, "10.0.0.5");
        Assert.Equal("hata", s);
        Assert.Contains("10.0.0.5", k);
        Assert.Contains("50959", k);
        Assert.Contains("ULAŞILAMIYOR", k);
    }

    [Fact]
    public void Karar_port_reddedildi()
    {
        var (k, _) = BaglantiSinamasi.KararVer([A("Port bağlantısı", "hata", "10.1.1.1:50959 → 0/3 başarılı (reddedildi, reddedildi, reddedildi)")], "TOKA03", 50959, "x");
        Assert.Contains("REDDEDİYOR", k);
    }

    [Fact]
    public void Karar_port_acik_sql_hatasi_agdan_ayirir()
    {
        var (k, s) = BaglantiSinamasi.KararVer([A("Ad çözümleme", "tamam"), A("Port bağlantısı", "tamam"), A("SQL oturumu", "hata", "Hata 18456: Login failed")], "TOKA03", 50959, "x");
        Assert.Equal("hata", s);
        Assert.Contains("Ağ bağlantısı sağlam", k);
    }

    [Fact]
    public void Karar_port_acik_sql_zaman_asimi_mtu_dusukse_mtuyu_soyler()
    {
        var (k, s) = BaglantiSinamasi.KararVer([A("Port bağlantısı", "tamam"), A("Paket boyutu (MTU)", "uyari", "Yol MTU'su düşük"), A("SQL oturumu", "hata", "Hata 258: The wait operation timed out")], "TOKA03", 50959, "10.0.0.5");
        Assert.Equal("hata", s);
        Assert.Contains("MTU", k);
        Assert.Contains("ZAMAN AŞIMINA", k);
    }

    [Fact]
    public void Karar_port_acik_sql_zaman_asimi_mtu_normalse_el_sikisma_der()
    {
        var (k, _) = BaglantiSinamasi.KararVer([A("Port bağlantısı", "tamam"), A("Paket boyutu (MTU)", "tamam"), A("SQL oturumu", "hata", "Hata -2: Connection Timeout Expired. pre-login handshake")], "TOKA03", 50959, "x");
        Assert.Contains("el sıkışması", k);
        Assert.DoesNotContain("Ağ bağlantısı sağlam", k);
    }

    [Fact]
    public void Mtu_yorumu()
    {
        Assert.Equal("tamam", BaglantiSinamasi.MtuYorumla(new Dictionary<int, bool> { [1472] = true, [1400] = true, [500] = true }).Durum);
        Assert.Equal("tamam", BaglantiSinamasi.MtuYorumla(new Dictionary<int, bool> { [1472] = false, [1400] = true, [500] = true }).Durum);
        Assert.Equal("uyari", BaglantiSinamasi.MtuYorumla(new Dictionary<int, bool> { [1472] = false, [1400] = false, [1300] = true, [500] = true }).Durum);
        Assert.Equal("atlandi", BaglantiSinamasi.MtuYorumla(new Dictionary<int, bool> { [1472] = false, [500] = false }).Durum);
    }

    [Fact]
    public void Sql_zaman_asimi_tanima()
    {
        Assert.True(BaglantiSinamasi.SqlZamanAsimiMi("Hata 258: Unable to complete login process due to delay in opening server connection"));
        Assert.True(BaglantiSinamasi.SqlZamanAsimiMi("Hata -2: Connection Timeout Expired"));
        Assert.False(BaglantiSinamasi.SqlZamanAsimiMi("Hata 18456: Login failed for user"));
    }

    [Fact]
    public void Karar_kararsiz_yavas_ve_saglam()
    {
        Assert.Equal("uyari", BaglantiSinamasi.KararVer([A("Port bağlantısı", "uyari", "Bağlantı kararsız.")], "h", 1, "x").Seviye);
        Assert.Equal("uyari", BaglantiSinamasi.KararVer([A("Port bağlantısı", "uyari", "Yanıt yavaş.")], "h", 1, "x").Seviye);
        Assert.Equal("tamam", BaglantiSinamasi.KararVer([A("Port bağlantısı", "tamam"), A("SQL oturumu", "tamam")], "h", 1, "x").Seviye);
    }

    [Fact]
    public async Task Calistir_yerel_dinleyicide_agi_sinar_ve_parolayi_rapora_yazmaz()
    {
        var l = new TcpListener(IPAddress.Loopback, 0);
        l.Start();
        try
        {
            var port = ((IPEndPoint)l.LocalEndpoint).Port;
            // SQL oturumu başarısız olur (dinleyici SQL değil) ama ağ adımları başarılı olmalı
            var c = new ConnInfo($"127.0.0.1,{port}", "SST_Test", false, "kullanici", "GIZLI-PAROLA-123", false, true);
            var r = await BaglantiSinamasi.CalistirAsync(c, 2000, 2);
            Assert.Equal("tamam", r.Adimlar.First(x => x.Ad == "Port bağlantısı").Durum);
            Assert.DoesNotContain("GIZLI-PAROLA-123", r.Rapor);
            Assert.Contains("SONUÇ:", r.Rapor);
            Assert.Contains("127.0.0.1", r.Rapor);
        }
        finally { l.Stop(); }
    }
}
