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
