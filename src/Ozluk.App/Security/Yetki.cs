namespace OzlukDemo;

/// <summary>Roller. Asıl denetim sunucudadır (satır düzeyi güvenlik + yordamlar); bunlar yalnızca arayüz ve giriş doğrulaması içindir.</summary>
public static class Yetki
{
    public const string Yonetici = "yonetici", Ik = "ik", Goruntuleyici = "goruntuleyici";
    public static readonly string[] Roller = { Yonetici, Ik, Goruntuleyici };

    /// <summary>Kişiye özel verilip kaldırılabilen yetki kodları (SQL yetki_kod tablosuyla aynı).</summary>
    public static readonly string[] Kodlar = { "edit", "delete", "import", "org", "admin", "reveal", "exportSensitive", "backup", "bulk", "export", "bulkout", "album", "log", "onay" };
    public static bool KodGecerli(string? kod) => Array.IndexOf(Kodlar, kod) >= 0;

    public static bool Gecerli(string? rol) => Array.IndexOf(Roller, rol) >= 0;
    public static bool YazabilirMi(string? rol) => rol is Yonetici or Ik;
    public static bool YoneticiMi(string? rol) => rol == Yonetici;
}
