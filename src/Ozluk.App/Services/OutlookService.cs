using System.Text.RegularExpressions;

namespace OzlukDemo;

/// <summary>Klasik Outlook (masaüstü) ile mail taslağı: COM (late binding). Yeni Outlook (web) desteklenmez. SINANMADI.</summary>
public static class OutlookService
{
    public record Ek(string Ad, byte[] Veri);

    private const int EnFazlaEkBayt = 25 * 1024 * 1024;
    private static readonly Regex Eposta = new(@"^[^\s@;,]+@[^\s@;,]+\.[^\s@;,]+$", RegexOptions.Compiled);

    /// <summary>"a@b.com; c@d.com" → geçerli adresler; geçersiz parça varsa OzlukException("dogrulama").</summary>
    public static List<string> Alicilar(string? to)
    {
        var l = new List<string>();
        foreach (var p in (to ?? "").Split(new[] { ';', ',' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (!Eposta.IsMatch(p)) throw new OzlukException("dogrulama", $"Geçersiz e-posta adresi: {p}");
            l.Add(p);
        }
        if (l.Count > 20) throw new OzlukException("dogrulama", "En fazla 20 alıcı girilebilir.");
        return l;
    }

    /// <summary>Dosya adından yol ve geçersiz karakterleri temizler (geçici klasöre güvenli yazmak için).</summary>
    public static string GuvenliAd(string? ad)
    {
        var s = Path.GetFileName((ad ?? "").Replace('/', '\\').Split('\\').Last());
        foreach (var c in Path.GetInvalidFileNameChars()) s = s.Replace(c, '_');
        s = s.Trim().TrimEnd('.');
        return s.Length == 0 ? "ek.bin" : s.Length > 120 ? s[^120..] : s;
    }

    public static void EkleriDogrula(IReadOnlyList<Ek> ekler)
    {
        if (ekler.Count > 10) throw new OzlukException("dogrulama", "En fazla 10 ek eklenebilir.");
        if (ekler.Sum(e => (long)e.Veri.Length) > EnFazlaEkBayt) throw new OzlukException("dogrulama", "Ekler toplam 25 MB'ı aşamaz.");
    }

    /// <param name="kaydet">true: Taslaklar klasörüne kaydeder (pencere açmaz, gönderilmez). false: pencereyi açar, kullanıcı Gönder'e basar.</param>
    public static Task TaslakAsync(string? to, string subject, string body, IReadOnlyList<Ek> ekler, bool kaydet)
    {
        var alicilar = Alicilar(to);
        EkleriDogrula(ekler);
        // Outlook COM bir STA iş parçacığında çağrılır
        var tcs = new TaskCompletionSource();
        var t = new Thread(() =>
        {
            var tmp = Path.Combine(Path.GetTempPath(), "ozluk-ek-" + Guid.NewGuid().ToString("N"));
            try
            {
                var tip = Type.GetTypeFromProgID("Outlook.Application")
                    ?? throw new OzlukException("outlook", "Klasik Outlook bulunamadı. Yeni Outlook (web) desteklenmez; klasik Outlook kurulu olmalı.");
                dynamic app = Activator.CreateInstance(tip)!;
                dynamic mail = app.CreateItem(0);   // olMailItem
                mail.To = string.Join("; ", alicilar);
                mail.Subject = subject ?? "";
                mail.Body = body ?? "";
                if (ekler.Count > 0) Directory.CreateDirectory(tmp);
                var kullanilan = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                foreach (var e in ekler)
                {
                    var ad = GuvenliAd(e.Ad);
                    for (var n = 2; !kullanilan.Add(ad); n++) ad = Path.GetFileNameWithoutExtension(GuvenliAd(e.Ad)) + "_" + n + Path.GetExtension(GuvenliAd(e.Ad));
                    var yol = Path.Combine(tmp, ad);
                    File.WriteAllBytes(yol, e.Veri);
                    mail.Attachments.Add(yol);
                }
                if (kaydet) mail.Save(); else mail.Display(false);
                tcs.SetResult();
            }
            catch (OzlukException oe) { tcs.SetException(oe); }
            catch (Exception ex) { tcs.SetException(new OzlukException("outlook", "Outlook taslağı oluşturulamadı: " + ex.Message + " (0x" + ex.HResult.ToString("X8") + ")")); }
            finally { try { if (Directory.Exists(tmp)) Directory.Delete(tmp, true); } catch { } }
        });
        t.SetApartmentState(ApartmentState.STA);
        t.IsBackground = true;
        t.Start();
        return tcs.Task;
    }
}
