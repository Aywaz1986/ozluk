using System.Security.Cryptography;
using System.Text.Json;

namespace OzlukDemo;

public record ConnInfo(
    string Server, string Database, bool WindowsAuth,
    string User, string Password, bool Encrypt, bool Trust);

/// <summary>Bağlantı bilgisi kullanıcıya özel Windows DPAPI ile şifreli saklanır (parola .exe'de yok).</summary>
public static class ConnectionStore
{
    private static string FilePath => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "OzlukDemo", "conn.dat");

    public static void Save(ConnInfo c)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(FilePath)!);
        var plain = JsonSerializer.SerializeToUtf8Bytes(c);
        File.WriteAllBytes(FilePath, ProtectedData.Protect(plain, null, DataProtectionScope.CurrentUser));
    }

    public static ConnInfo? Load()
    {
        try
        {
            if (!File.Exists(FilePath)) return null;
            var plain = ProtectedData.Unprotect(File.ReadAllBytes(FilePath), null, DataProtectionScope.CurrentUser);
            return JsonSerializer.Deserialize<ConnInfo>(plain);
        }
        catch { return null; }
    }

    public static void Clear()
    {
        try { if (File.Exists(FilePath)) File.Delete(FilePath); } catch { }
    }
}

/// <summary>
/// Ortak varsayılan bağlantı: exe'nin bulunduğu (ortak) klasördeki <c>Ozluk.baglanti.json</c>. Yönetici bir kez kaydeder;
/// tüm bilgisayarlar açılışta bağlantı penceresi görmeden bu bilgilerle bağlanır. Yalnızca Windows kimliği; parola/kullanıcı ADI TUTULMAZ.
/// </summary>
public static class SharedConnection
{
    public const string FileName = "Ozluk.baglanti.json";
    public static string DefaultPath => Path.Combine(
        Path.GetDirectoryName(Environment.ProcessPath) ?? AppContext.BaseDirectory, FileName);

    private record Dosya(string Server, string Database, bool Encrypt = true, bool Trust = false);

    public static ConnInfo? Read(string path)
    {
        try
        {
            if (!File.Exists(path)) return null;
            var d = JsonSerializer.Deserialize<Dosya>(File.ReadAllText(path), new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
            if (d is null || string.IsNullOrWhiteSpace(d.Server) || string.IsNullOrWhiteSpace(d.Database)) return null;
            return new ConnInfo(d.Server.Trim(), d.Database.Trim(), true, "", "", d.Encrypt, d.Trust);
        }
        catch { return null; }
    }

    public static void Write(string path, string server, string database, bool encrypt, bool trust)
    {
        if (string.IsNullOrWhiteSpace(server) || string.IsNullOrWhiteSpace(database))
            throw new OzlukException("dogrulama", "Sunucu ve veritabanı adı boş olamaz.");
        if (server.Length > 200 || database.Length > 128 || server.Any(char.IsControl) || database.Any(char.IsControl))
            throw new OzlukException("dogrulama", "Sunucu veya veritabanı adı geçersiz.");
        var tmp = path + ".tmp";
        File.WriteAllText(tmp, JsonSerializer.Serialize(new Dosya(server.Trim(), database.Trim(), encrypt, trust), new JsonSerializerOptions { WriteIndented = true }));
        File.Move(tmp, path, true);
    }

    public static ConnInfo? Load() => Read(DefaultPath);
}
