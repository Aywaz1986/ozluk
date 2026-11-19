using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Text;
using Microsoft.Data.SqlClient;

namespace OzlukDemo;

/// <summary>
/// "Bağlantı sınaması": bağlanamayan bilgisayarda hatanın nerede olduğunu gösterir (ad çözümleme → ping → TCP port → yol izleme → SQL oturumu).
/// SQL'e bağlı OLMADAN çalışır; yalnızca ağ ve (varsa) giriş denemesi yapar, hiçbir veri okumaz/yazmaz. Parola rapora yazılmaz.
/// </summary>
public static class BaglantiSinamasi
{
    public record Adim(string Ad, string Durum, string Ayrinti, long Ms);   // Durum: tamam | uyari | hata | atlandi
    public record Sonuc(string Karar, string Seviye, List<Adim> Adimlar, string Rapor);

    public record Hedef(string Host, int? Port, string? Ornek);

    /// <summary>"TOKA03,50959", "tcp:host,1433", "host\ORNEK", "host:1433" biçimlerini ayırır.</summary>
    public static Hedef SunucuAyir(string? server)
    {
        var s = (server ?? "").Trim();
        if (s.StartsWith("tcp:", StringComparison.OrdinalIgnoreCase)) s = s[4..];
        int? port = null;
        string? ornek = null;
        var v = s.IndexOf(',');
        if (v < 0 && s.Count(ch => ch == ':') == 1) v = s.IndexOf(':');   // host:port (IPv6 değil)
        if (v >= 0)
        {
            if (int.TryParse(s[(v + 1)..].Trim(), out var p) && p is > 0 and < 65536) port = p;
            s = s[..v];
        }
        var b = s.IndexOf('\\');
        if (b >= 0)
        {
            ornek = s[(b + 1)..].Trim();
            s = s[..b];
        }
        return new Hedef(s.Trim(), port, string.IsNullOrEmpty(ornek) ? null : ornek);
    }

    public static bool YerelMi(string host) =>
        host is "" or "." or "(local)" or "localhost" or "127.0.0.1" or "::1"
        || host.Equals(Environment.MachineName, StringComparison.OrdinalIgnoreCase);

    /// <summary>Tek TCP bağlantı denemesi: (başarılı, ms, hata kodu/açıklama).</summary>
    public static async Task<(bool Ok, long Ms, string Hata)> TcpDeneAsync(IPAddress ip, int port, int zamanAsimiMs)
    {
        var sw = System.Diagnostics.Stopwatch.StartNew();
        using var cts = new CancellationTokenSource(zamanAsimiMs);
        try
        {
            using var c = new TcpClient(ip.AddressFamily);
            await c.ConnectAsync(ip, port, cts.Token);
            return (true, sw.ElapsedMilliseconds, "");
        }
        catch (OperationCanceledException) { return (false, sw.ElapsedMilliseconds, "zaman aşımı"); }
        catch (SocketException ex) { return (false, sw.ElapsedMilliseconds, ex.SocketErrorCode == SocketError.ConnectionRefused ? "reddedildi" : ex.SocketErrorCode.ToString()); }
        catch (Exception ex) { return (false, sw.ElapsedMilliseconds, ex.GetType().Name); }
    }

    public static bool SqlZamanAsimiMi(string ayrinti) =>
        ayrinti.Contains("Hata 258", StringComparison.Ordinal) || ayrinti.Contains("Hata -2:", StringComparison.Ordinal)
        || ayrinti.Contains("wait operation timed out", StringComparison.OrdinalIgnoreCase) || ayrinti.Contains("pre-login", StringComparison.OrdinalIgnoreCase)
        || ayrinti.Contains("Timeout", StringComparison.OrdinalIgnoreCase) || ayrinti.Contains("zaman aşımı", StringComparison.OrdinalIgnoreCase);

    /// <summary>MTU ölçümü yorumu: bayt (ICMP yükü) → başarılı mı. 1400 yük (≈1428 MTU) geçmiyorsa oturum el sıkışması sorun çıkarır.</summary>
    public static (string Durum, string Metin) MtuYorumla(IReadOnlyDictionary<int, bool> sonuc)
    {
        var satirlar = string.Join(" · ", sonuc.OrderByDescending(x => x.Key).Select(x => $"{x.Key} B {(x.Value ? "✔" : "✖")}"));
        var oklar = sonuc.Where(x => x.Value).Select(x => x.Key).ToList();
        if (oklar.Count == 0) return ("atlandi", "ICMP engelli veya sunucu ping yanıtlamıyor; yol MTU'su ölçülemedi.\n" + satirlar);
        var enBuyuk = oklar.Max();
        if (enBuyuk >= 1400) return ("tamam", $"Büyük paketler geçiyor (en az {enBuyuk + 28} bayt MTU).\n" + satirlar);
        return ("uyari", $"Yol MTU'su düşük: parçalanmadan en çok {enBuyuk} B yük geçiyor (≈{enBuyuk + 28} MTU); 1400 B geçmiyor. VPN/WAN hattında oturum açılışı (TLS) zaman aşımına uğrayabilir.\n" + satirlar);
    }

    private static async Task<Adim> MtuOlcAsync(IPAddress hedef)
    {
        var sw = System.Diagnostics.Stopwatch.StartNew();
        try
        {
            var boyutlar = new[] { 1472, 1452, 1400, 1372, 1300, 1200, 1000, 500 };
            var gorevler = boyutlar.Select(async b =>
            {
                try
                {
                    using var p = new Ping();
                    var r = await p.SendPingAsync(hedef, 1500, new byte[b], new PingOptions(128, true));
                    return (b, r.Status == IPStatus.Success);
                }
                catch { return (b, false); }
            });
            var sonuc = (await Task.WhenAll(gorevler)).ToDictionary(x => x.b, x => x.Item2);
            var (d, m) = MtuYorumla(sonuc);
            return new Adim("Paket boyutu (MTU)", d, m, sw.ElapsedMilliseconds);
        }
        catch (Exception ex) { return new Adim("Paket boyutu (MTU)", "atlandi", "Ölçülemedi: " + ex.Message, sw.ElapsedMilliseconds); }
    }

    /// <summary>Adımlardan insan okunur karar üretir (yalnız ağ bilgisine bakar; SQL'siz sınanır).</summary>
    public static (string Karar, string Seviye) KararVer(IReadOnlyList<Adim> a, string host, int port, string yerelIp)
    {
        Adim? Bul(string ad) => a.FirstOrDefault(x => x.Ad == ad);
        var dns = Bul("Ad çözümleme"); var tcp = Bul("Port bağlantısı"); var sql = Bul("SQL oturumu");
        if (dns is { Durum: "hata" })
            return ($"Sunucu adı ({host}) çözülemiyor. Bu bilgisayarın DNS/VPN/ağ ayarı bozuk ya da ad bu ağda tanımsız. Çözüm: ağ/VPN bağlantısını kontrol edin; BT'den adın bu bilgisayardan çözülmesini isteyin; geçici olarak sunucu IP adresiyle bağlanmayı deneyin.", "hata");
        if (tcp is { Durum: "hata" })
        {
            var ret = tcp.Ayrinti.Contains("reddedildi", StringComparison.OrdinalIgnoreCase) && !tcp.Ayrinti.Contains("zaman", StringComparison.OrdinalIgnoreCase);
            return (ret
                ? $"Sunucuya ulaşılıyor ama {port} portu bağlantıyı REDDEDİYOR (SQL Server bu portu dinlemiyor veya güvenlik duvarı reddediyor). BT'ye iletin: {host}:{port} portunun açıklığını ve sunucu SQL TCP/IP ayarını kontrol etsinler."
                : $"{host}:{port} portuna ULAŞILAMIYOR (zaman aşımı: paketler yolda düşüyor). Genelde güvenlik duvarı, ağ yönlendirmesi/VLAN ya da VPN kaynaklıdır. BT'ye iletin: bu bilgisayarın IP adresinden ({yerelIp}) {host}:{port} portuna erişim açılsın. Aynı ağdaki çalışan bir bilgisayarla karşılaştırın (alt ağ, VPN, Wi-Fi/kablo).", "hata");
        }
        if (tcp is { Durum: "uyari" } && tcp.Ayrinti.Contains("kararsız", StringComparison.OrdinalIgnoreCase))
            return ($"{host}:{port} bağlantısı KARARSIZ (bazı denemeler başarısız). Ağ hattı/güvenlik duvarı aralıklı kesiyor olabilir; BT'ye bu raporu iletin.", "uyari");
        var mtu = Bul("Paket boyutu (MTU)");
        if (sql is { Durum: "hata" } && SqlZamanAsimiMi(sql.Ayrinti))
            return (mtu is { Durum: "uyari" }
                ? $"{host}:{port} portu açık ama SQL oturum el sıkışması ZAMAN AŞIMINA uğruyor ve yol MTU'su düşük: büyük paketler bu bilgisayar ile sunucu arasında geçmiyor (VPN/WAN/metro hat, MTU/MSS ayarı). Bu, bildirilen \"wait operation timed out\" hatasının tipik nedenidir. BT'ye iletin: {yerelIp} ↔ {host} yolunda MTU en az 1428 olmalı (veya MSS clamping)."
                : $"{host}:{port} portu açık ama SQL oturum el sıkışması (pre-login/TLS) ZAMAN AŞIMINA uğruyor — bildirilen \"wait operation timed out\" hatası budur. Ağ erişimi var; en sık neden yolda büyük paketlerin düşmesi (MTU), ardından güvenlik duvarı/IPS'in TLS/TDS trafiğini geciktirmesi. MTU ölçülemediyse (ICMP engelli) BT'ye bu raporu iletin; çalışan bilgisayarla karşılaştırılsın.", "hata");
        if (sql is { Durum: "hata" })
            return ("Ağ bağlantısı sağlam, fakat SQL Server oturumu açılamadı: " + sql.Ayrinti + " (Ağ sorunu değil; sunucu tarafı/şifreleme/kimlik ayarı.)", "hata");
        if (tcp is { Durum: "uyari" } || sql is { Durum: "uyari" })
            return ("Bağlantı kuruldu fakat YAVAŞ (yanıt süreleri yüksek). Ağ hattını/VPN'i kontrol edin; 20 sn bağlantı zaman aşımını aşabilir.", "uyari");
        return ("Ağ ve SQL Server oturumu sağlam; bu bilgisayarda şu an sorun görünmüyor. Hata aralıklıysa sınamayı hata anında tekrarlayın.", "tamam");
    }

    public static async Task<Sonuc> CalistirAsync(ConnInfo c, int tcpZamanAsimiMs = 5000, int sqlZamanAsimiSn = 10)
    {
        var adimlar = new List<Adim>();
        var hedef = SunucuAyir(c.Server);
        var host = hedef.Host;
        var port = hedef.Port ?? 1433;
        var sw = System.Diagnostics.Stopwatch.StartNew();
        var ag = AgBilgisi(out var yerelIp);

        adimlar.Add(new Adim("Bu bilgisayar", "tamam",
            $"{Environment.MachineName} · {Environment.UserDomainName}\\{Environment.UserName} · Özlük {AppInfo.Version} · {Environment.OSVersion.VersionString}\n{ag}", 0));

        List<IPAddress> ipler = [];
        if (YerelMi(host))
        {
            ipler.Add(IPAddress.Loopback);
            adimlar.Add(new Adim("Ad çözümleme", "atlandi", "Sunucu bu bilgisayar (yerel).", 0));
        }
        else
        {
            // 1) Ad çözümleme
            if (IPAddress.TryParse(host, out var ham))
            {
                ipler.Add(ham);
                adimlar.Add(new Adim("Ad çözümleme", "atlandi", $"Sunucu IP adresi olarak girilmiş: {host}", 0));
            }
            else
            {
                sw.Restart();
                try
                {
                    var t = Dns.GetHostAddressesAsync(host);
                    if (await Task.WhenAny(t, Task.Delay(5000)) != t) throw new TimeoutException("DNS 5 sn içinde yanıt vermedi");
                    ipler = [.. t.Result.OrderBy(x => x.AddressFamily == AddressFamily.InterNetwork ? 0 : 1)];
                    adimlar.Add(new Adim("Ad çözümleme", ipler.Count > 0 ? "tamam" : "hata", ipler.Count > 0 ? $"{host} → {string.Join(", ", ipler)}" : "Adres bulunamadı", sw.ElapsedMilliseconds));
                }
                catch (Exception ex)
                {
                    adimlar.Add(new Adim("Ad çözümleme", "hata", $"{host} çözülemedi: {(ex is SocketException se ? se.SocketErrorCode.ToString() : ex.Message)}", sw.ElapsedMilliseconds));
                }
            }

        }

        {
            // Adlandırılmış örnek: SQL Browser (UDP 1434) ile port bulunur
            if (ipler.Count > 0 && hedef.Ornek is not null && hedef.Port is null)
            {
                sw.Restart();
                var bp = await BrowserPortAsync(ipler[0], hedef.Ornek);
                if (bp is int p) { port = p; adimlar.Add(new Adim("SQL Browser (UDP 1434)", "tamam", $"{hedef.Ornek} örneği {p} portunda", sw.ElapsedMilliseconds)); }
                else adimlar.Add(new Adim("SQL Browser (UDP 1434)", "uyari", $"{hedef.Ornek} örneğinin portu bulunamadı (UDP 1434 engelli olabilir); {port} denenecek. Sunucu adına ,PORT eklemeniz önerilir.", sw.ElapsedMilliseconds));
            }

            if (ipler.Count > 0)
            {
                // 2) Ping (bilgi amaçlı: ICMP kapalı olabilir, tek başına hata sayılmaz)
                var v4 = ipler.FirstOrDefault(x => x.AddressFamily == AddressFamily.InterNetwork) ?? ipler[0];
                try
                {
                    using var pg = new Ping();
                    var r = await pg.SendPingAsync(v4, 2000);
                    adimlar.Add(new Adim("Ping (ICMP)", r.Status == IPStatus.Success ? "tamam" : "uyari",
                        r.Status == IPStatus.Success ? $"{v4} yanıt verdi ({r.RoundtripTime} ms)" : $"{v4}: {r.Status} (ICMP engelli olabilir; bu tek başına sorun değildir)", r.Status == IPStatus.Success ? r.RoundtripTime : 0));
                }
                catch (Exception ex) { adimlar.Add(new Adim("Ping (ICMP)", "uyari", ex.InnerException?.Message ?? ex.Message, 0)); }

                // 3) TCP port: ilk adrese 3 deneme (aralıklı kopmayı yakalar); ilk adres olmazsa diğerleri
                var tum = new List<string>();
                bool herhangiBasarili = false, kararsiz = false, yavas = false;
                foreach (var ip in ipler.Take(3))
                {
                    int ok = 0, n = 3;
                    var satir = new List<string>();
                    long en = 0;
                    for (var i = 0; i < n; i++)
                    {
                        var (o, ms, h) = await TcpDeneAsync(ip, port, tcpZamanAsimiMs);
                        if (o) { ok++; en = Math.Max(en, ms); }
                        satir.Add(o ? $"{ms} ms" : h);
                        if (!o && i == 0 && h == "zaman aşımı") { n = 1; break; }   // zaman aşımında tekrar deneme süreyi uzatır
                    }
                    tum.Add($"{ip}:{port} → {ok}/{n} başarılı ({string.Join(", ", satir)})");
                    if (ok > 0) herhangiBasarili = true;
                    if (ok > 0 && ok < n) kararsiz = true;
                    if (ok > 0 && en > 1500) yavas = true;
                    if (ok == n) break;
                }
                var durum = !herhangiBasarili ? "hata" : kararsiz ? "uyari" : yavas ? "uyari" : "tamam";
                var metin = string.Join("\n", tum) + (kararsiz ? "\nBağlantı kararsız." : yavas ? "\nYanıt yavaş." : "");
                adimlar.Add(new Adim("Port bağlantısı", durum, metin, 0));

                // 4) Yol izleme: yalnız port erişilemiyorsa (nerede kesildiğini gösterir); port açıksa paket boyutu (MTU) ölçülür
                if (!herhangiBasarili) adimlar.Add(await YolIzleAsync(v4));
                else if (v4.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(v4)) adimlar.Add(await MtuOlcAsync(v4));
            }
        }

        // 5) SQL oturumu: yalnız port açıksa (kimlik/şifreleme ayrımı için)
        var tcpAdim = adimlar.FirstOrDefault(x => x.Ad == "Port bağlantısı");
        if (tcpAdim is { Durum: "hata" })
            adimlar.Add(new Adim("SQL oturumu", "atlandi", "Port erişilemediği için denenmedi.", 0));
        else
        {
            sw.Restart();
            try
            {
                var b = new SqlConnectionStringBuilder
                {
                    DataSource = c.Server, InitialCatalog = c.Database, ApplicationName = "OzlukDemo-Sinama", ConnectTimeout = sqlZamanAsimiSn, Pooling = false,
                    Encrypt = c.Encrypt ? SqlConnectionEncryptOption.Mandatory : SqlConnectionEncryptOption.Optional, TrustServerCertificate = c.Trust,
                };
                if (c.WindowsAuth) b.IntegratedSecurity = true; else { b.UserID = c.User; b.Password = c.Password; }
                await using var cn = new SqlConnection(b.ConnectionString);
                await cn.OpenAsync();
                var ms = sw.ElapsedMilliseconds;
                adimlar.Add(new Adim("SQL oturumu", ms > 5000 ? "uyari" : "tamam", $"Oturum açıldı ({ms} ms), SQL Server {cn.ServerVersion}", ms));
            }
            catch (SqlException ex)
            {
                var e = ex.Errors.Count > 0 ? ex.Errors[0] : null;
                adimlar.Add(new Adim("SQL oturumu", "hata", $"Hata {e?.Number ?? ex.Number}: {(e?.Message ?? ex.Message).Split('\n')[0].Trim()}", sw.ElapsedMilliseconds));
            }
            catch (Exception ex) { adimlar.Add(new Adim("SQL oturumu", "hata", ex.Message.Split('\n')[0], sw.ElapsedMilliseconds)); }
        }

        var (karar, seviye) = KararVer(adimlar, host, port, yerelIp);
        return new Sonuc(karar, seviye, adimlar, RaporYaz(c, host, port, adimlar, karar));
    }

    private static string RaporYaz(ConnInfo c, string host, int port, List<Adim> a, string karar)
    {
        var sb = new StringBuilder();
        sb.AppendLine("ÖZLÜK BAĞLANTI SINAMASI");
        sb.AppendLine($"Tarih: {DateTime.Now:yyyy-MM-dd HH:mm:ss}");
        sb.AppendLine($"Hedef: {host}:{port} · Veritabanı: {c.Database} · Kimlik: {(c.WindowsAuth ? "Windows" : "SQL")} · Şifreleme: {(c.Encrypt ? "zorunlu" : "isteğe bağlı")}{(c.Trust ? ", sertifikaya güven" : "")}");
        sb.AppendLine(new string('-', 60));
        foreach (var x in a)
        {
            var etiket = x.Durum switch { "tamam" => "[TAMAM]", "uyari" => "[UYARI]", "hata" => "[HATA ]", _ => "[ --- ]" };
            sb.AppendLine($"{etiket} {x.Ad}{(x.Ms > 0 ? $" ({x.Ms} ms)" : "")}");
            foreach (var l in x.Ayrinti.Split('\n')) sb.AppendLine("        " + l);
        }
        sb.AppendLine(new string('-', 60));
        sb.AppendLine("SONUÇ: " + karar);
        return sb.ToString();
    }

    /// <summary>Etkin ağ arayüzleri (ad, tür, IPv4, ağ geçidi, DNS); VPN/sanal bağdaştırıcılar işaretlenir. Dönüş: ilk uygun IPv4.</summary>
    private static string AgBilgisi(out string yerelIp)
    {
        yerelIp = "?";
        var sb = new StringBuilder();
        try
        {
            foreach (var n in NetworkInterface.GetAllNetworkInterfaces())
            {
                if (n.OperationalStatus != OperationalStatus.Up || n.NetworkInterfaceType is NetworkInterfaceType.Loopback or NetworkInterfaceType.Tunnel) continue;
                var p = n.GetIPProperties();
                var v4 = p.UnicastAddresses.Where(u => u.Address.AddressFamily == AddressFamily.InterNetwork).Select(u => u.Address.ToString()).ToList();
                if (v4.Count == 0) continue;
                if (yerelIp == "?" && p.GatewayAddresses.Count > 0) yerelIp = v4[0];
                var sanal = System.Text.RegularExpressions.Regex.IsMatch(n.Description + " " + n.Name, "VPN|Cisco|Fortinet|Forti|GlobalProtect|Pulse|AnyConnect|WireGuard|TAP-|OpenVPN|Hyper-V|VMware|Virtual", System.Text.RegularExpressions.RegexOptions.IgnoreCase) || n.NetworkInterfaceType == NetworkInterfaceType.Ppp;
                var gw = string.Join(",", p.GatewayAddresses.Select(g => g.Address).Where(g => g.AddressFamily == AddressFamily.InterNetwork));
                var dns = string.Join(",", p.DnsAddresses.Where(d => d.AddressFamily == AddressFamily.InterNetwork));
                sb.AppendLine($"Ağ: {n.Name} [{(n.NetworkInterfaceType == NetworkInterfaceType.Wireless80211 ? "Wi-Fi" : n.NetworkInterfaceType == NetworkInterfaceType.Ethernet ? "Kablo" : n.NetworkInterfaceType.ToString())}{(sanal ? ", VPN/sanal" : "")}] IP {string.Join(",", v4)} · Geçit {(gw == "" ? "-" : gw)} · DNS {(dns == "" ? "-" : dns)}");
            }
            if (yerelIp == "?") yerelIp = "bulunamadı";
        }
        catch (Exception ex) { sb.AppendLine("Ağ bilgisi okunamadı: " + ex.Message); }
        return sb.ToString().TrimEnd();
    }

    /// <summary>TTL artırarak yol izleme (paralel): hangi sıçramada yanıt kesiliyor.</summary>
    private static async Task<Adim> YolIzleAsync(IPAddress hedef)
    {
        var sw = System.Diagnostics.Stopwatch.StartNew();
        try
        {
            var gorevler = Enumerable.Range(1, 12).Select(async ttl =>
            {
                try
                {
                    using var p = new Ping();
                    var r = await p.SendPingAsync(hedef, 1500, new byte[32], new PingOptions(ttl, true));
                    return (ttl, r.Status, r.Address, r.RoundtripTime);
                }
                catch { return (ttl, IPStatus.Unknown, (IPAddress?)null, 0L); }
            }).ToList();
            var sonuc = await Task.WhenAll(gorevler);
            var satir = new List<string>();
            var son = 0;
            foreach (var (ttl, st, ad, ms) in sonuc.OrderBy(x => x.ttl))
            {
                var yanit = st is IPStatus.TtlExpired or IPStatus.Success && ad is not null;
                if (yanit) son = ttl;
                satir.Add($"{ttl,2}  {(yanit ? ad + $"  {ms} ms" : "*")}");
                if (st == IPStatus.Success) break;
            }
            var ozet = son == 0 ? "Hiçbir sıçramadan yanıt gelmedi (ICMP engelli veya ağ geçidine ulaşılamıyor)." : $"Son yanıt veren sıçrama: {son}. (Bundan sonrasında kesiliyor olabilir; ICMP filtreli yollar '*' görünür.)";
            return new Adim("Yol izleme", "atlandi", ozet + "\n" + string.Join("\n", satir), sw.ElapsedMilliseconds);
        }
        catch (Exception ex) { return new Adim("Yol izleme", "atlandi", "Yapılamadı: " + ex.Message, sw.ElapsedMilliseconds); }
    }

    /// <summary>SQL Browser (UDP 1434) ile adlandırılmış örneğin TCP portu; bulunamazsa null.</summary>
    public static async Task<int?> BrowserPortAsync(IPAddress ip, string ornek)
    {
        try
        {
            using var u = new UdpClient(ip.AddressFamily);
            var istek = new byte[] { 0x04 }.Concat(Encoding.ASCII.GetBytes(ornek)).Concat(new byte[] { 0 }).ToArray();
            await u.SendAsync(istek, new IPEndPoint(ip, 1434));
            var al = u.ReceiveAsync();
            if (await Task.WhenAny(al, Task.Delay(2000)) != al) return null;
            var s = Encoding.ASCII.GetString(al.Result.Buffer);
            var i = s.IndexOf("tcp;", StringComparison.OrdinalIgnoreCase);
            if (i < 0) return null;
            var kalan = s[(i + 4)..].Split(';')[0];
            return int.TryParse(kalan, out var p) ? p : null;
        }
        catch { return null; }
    }
}
