namespace OzlukDemo;

/// <summary>Ekran yakınlaştırma yüzdesinin sınırları ve dosyada saklanması (kullanıcı verisi klasöründe zoom.txt).</summary>
public static class ZoomAyar
{
    public const int Min = 50, Max = 200;

    public static double Sinirla(double f) => Math.Clamp(Math.Round(f, 2), Min / 100.0, Max / 100.0);

    public static double Oku(string dosya)
    {
        try
        {
            if (File.Exists(dosya) && double.TryParse(File.ReadAllText(dosya).Trim(), System.Globalization.NumberStyles.Float,
                    System.Globalization.CultureInfo.InvariantCulture, out var f))
                return Sinirla(f);
        }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
        return 1.0;
    }

    /// <summary>Kişisel yakınlaştırma tercihi var mı (zoom.txt)? Yoksa kurum varsayılanı uygulanabilir.</summary>
    public static bool KisiselVar(string dosya)
    {
        try { return File.Exists(dosya); }
        catch (IOException) { return false; }
        catch (UnauthorizedAccessException) { return false; }
    }

    /// <summary>Kişisel tercihi siler (kurum varsayılanına dönüş).</summary>
    public static void Sil(string dosya)
    {
        try { if (File.Exists(dosya)) File.Delete(dosya); }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
    }

    public static void Yaz(string dosya, double f)
    {
        try { File.WriteAllText(dosya, Sinirla(f).ToString(System.Globalization.CultureInfo.InvariantCulture)); }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
    }
}
