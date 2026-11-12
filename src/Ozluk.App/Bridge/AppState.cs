namespace OzlukDemo;

/// <summary>Oturum boyunca komutların paylaştığı durum.</summary>
public class AppState
{
    public WebViewLocator.Result Runtime { get; }
    public SqlService? Sql { get; set; }
    /// <summary>Ekran yakınlaştırma (Dilim 17): pencere tarafından doldurulur; 1.0 = %100.</summary>
    public Func<double>? ZoomOku { get; set; }
    public Func<double, double>? ZoomYaz { get; set; }
    /// <summary>Kişisel tercih var mı (zoom.txt)?</summary>
    public Func<bool>? ZoomKisisel { get; set; }
    /// <summary>Kalıcı yazmadan uygular (kurum varsayılanı).</summary>
    public Func<double, double>? ZoomUygula { get; set; }
    /// <summary>Kişisel tercihi siler; kurum varsayılanı ya da %100 uygulanır.</summary>
    public Func<double, double>? ZoomSifirla { get; set; }

    public AppState(WebViewLocator.Result runtime) { Runtime = runtime; }

    public SqlService RequireSql =>
        Sql ?? throw new OzlukException("baglanti", "Önce SQL Server'a bağlanın.");
}
