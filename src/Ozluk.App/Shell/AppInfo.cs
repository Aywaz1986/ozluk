namespace OzlukDemo;

public static class AppInfo
{
    /// <summary>Derleme sürümü (CI: 0.1.&lt;çalışma no&gt;). Asgari sürüm kontrolü bunu kullanacak.</summary>
    public static string Version =>
        typeof(AppInfo).Assembly.GetName().Version?.ToString(3) ?? "0.0.0";
}
