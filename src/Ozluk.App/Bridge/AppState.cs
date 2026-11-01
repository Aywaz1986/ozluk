namespace OzlukDemo;

/// <summary>Oturum boyunca komutların paylaştığı durum.</summary>
public class AppState
{
    public WebViewLocator.Result Runtime { get; }
    public SqlService? Sql { get; set; }

    public AppState(WebViewLocator.Result runtime) { Runtime = runtime; }

    public SqlService RequireSql =>
        Sql ?? throw new OzlukException("baglanti", "Önce SQL Server'a bağlanın.");
}
