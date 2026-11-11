using System.Diagnostics;
using System.Security.Cryptography;
using Microsoft.Data.SqlClient;

namespace OzlukDemo;

/// <summary>Tüm SQL erişimi burada. Parametreli sorgular, bağlantı havuzu, eşzamansız.</summary>
public class SqlService
{
    private readonly string _cs;

    public SqlService(ConnInfo c)
    {
        var b = new SqlConnectionStringBuilder
        {
            DataSource = c.Server,
            InitialCatalog = c.Database,
            ApplicationName = "OzlukDemo",
            ConnectTimeout = 20,     // uzak/yavaş ağdaki bilgisayarlar için (önceden 10 sn)
            CommandTimeout = 120,    // varsayılan 30 sn büyük yüklemelerde 'Execution Timeout Expired' veriyordu
            Pooling = true,
            Encrypt = c.Encrypt ? SqlConnectionEncryptOption.Mandatory : SqlConnectionEncryptOption.Optional,
            TrustServerCertificate = c.Trust,
        };
        if (c.WindowsAuth) b.IntegratedSecurity = true;
        else { b.UserID = c.User; b.Password = c.Password; }
        _cs = b.ConnectionString;
    }

    public async Task<SqlConnection> OpenAsync()
    {
        var cn = new SqlConnection(_cs);
        await cn.OpenAsync();
        return cn;
    }

    public async Task<object> InfoAsync()
    {
        await using var cn = await OpenAsync();
        string version, edition, server, db, login;
        await using (var cmd = new SqlCommand(@"
SELECT CAST(SERVERPROPERTY('ProductVersion') AS nvarchar(50)),
       CAST(SERVERPROPERTY('Edition') AS nvarchar(100)),
       @@SERVERNAME, DB_NAME(), SUSER_SNAME()", cn))
        await using (var r = await cmd.ExecuteReaderAsync())
        {
            await r.ReadAsync();
            version = r.GetString(0); edition = r.GetString(1);
            server = r.GetString(2); db = r.GetString(3); login = r.GetString(4);
        }

        bool? encrypted = null;
        try
        {
            await using var c2 = new SqlCommand(
                "SELECT encrypt_option FROM sys.dm_exec_connections WHERE session_id=@@SPID", cn);
            if (await c2.ExecuteScalarAsync() is string s)
                encrypted = s.Equals("TRUE", StringComparison.OrdinalIgnoreCase);
        }
        catch { }

        return new
        {
            version, edition, server, db, login,
            express = edition.Contains("Express", StringComparison.OrdinalIgnoreCase),
            encrypted,
        };
    }

    public async Task InitSchemaAsync()
    {
        const string sql = @"
IF OBJECT_ID('dbo.demo_personel') IS NULL
CREATE TABLE dbo.demo_personel(
    id          INT IDENTITY(1,1) PRIMARY KEY,
    sicil_no    NVARCHAR(32)  NOT NULL UNIQUE,
    adi_soyadi  NVARCHAR(200) NOT NULL,
    bolum       NVARCHAR(200) NULL,
    olusturma   DATETIME2     NOT NULL DEFAULT SYSUTCDATETIME(),
    rv          ROWVERSION
);
IF OBJECT_ID('dbo.demo_blob') IS NULL
CREATE TABLE dbo.demo_blob(
    id   INT IDENTITY(1,1) PRIMARY KEY,
    veri VARBINARY(MAX) NOT NULL
);";
        await using var cn = await OpenAsync();
        await using var cmd = new SqlCommand(sql, cn);
        await cmd.ExecuteNonQueryAsync();
    }

    public async Task DropSchemaAsync()
    {
        await using var cn = await OpenAsync();
        await using var cmd = new SqlCommand(
            "DROP TABLE IF EXISTS dbo.demo_personel; DROP TABLE IF EXISTS dbo.demo_blob;", cn);
        await cmd.ExecuteNonQueryAsync();
    }

    public async Task<int> AddPersonAsync(string sicil, string ad, string? bolum)
    {
        await using var cn = await OpenAsync();
        await using var cmd = new SqlCommand(
            "INSERT dbo.demo_personel(sicil_no, adi_soyadi, bolum) OUTPUT INSERTED.id VALUES(@s,@a,@b)", cn);
        cmd.Parameters.AddWithValue("@s", sicil);
        cmd.Parameters.AddWithValue("@a", ad);
        cmd.Parameters.AddWithValue("@b", (object?)bolum ?? DBNull.Value);
        return (int)(await cmd.ExecuteScalarAsync())!;
    }

    public async Task<List<object>> ListPeopleAsync()
    {
        var list = new List<object>();
        await using var cn = await OpenAsync();
        await using var cmd = new SqlCommand(@"
SELECT TOP 200 id, sicil_no, adi_soyadi, bolum, CONVERT(varchar(20), rv, 1)
FROM dbo.demo_personel ORDER BY id DESC", cn);
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
            list.Add(new
            {
                id = r.GetInt32(0), sicil = r.GetString(1), ad = r.GetString(2),
                bolum = r.IsDBNull(3) ? null : r.GetString(3), rv = r.GetString(4),
            });
        return list;
    }

    /// <summary>"0x00000000000007D1" biçimindeki satır sürümünü 8 baytlık diziye çevirir.</summary>
    public static byte[] RvBytes(string rvHex)
    {
        var h = (rvHex ?? "").Trim();
        if (h.StartsWith("0x", StringComparison.OrdinalIgnoreCase)) h = h.Substring(2);
        if (h.Length != 16 || !h.All(Uri.IsHexDigit))
            throw new OzlukException("dogrulama", $"Geçersiz satır sürümü (değer '{h}', uzunluk {h.Length}).");
        return Convert.FromHexString(h);
    }

    /// <summary>İyimser kilit: satır sürümü (rowversion) değişmişse güncelleme reddedilir.</summary>
    public async Task<string> UpdateBolumAsync(int id, string bolum, string rvHex)
    {
        await using var cn = await OpenAsync();
        await using var cmd = new SqlCommand(@"
UPDATE dbo.demo_personel SET bolum=@b
OUTPUT CONVERT(varchar(20), INSERTED.rv, 1)
WHERE id=@id AND rv = @rv", cn);
        cmd.Parameters.AddWithValue("@b", bolum);
        cmd.Parameters.AddWithValue("@id", id);
        // Satır sürümü ikili olarak gönderilir (nvarchar → varbinary dönüşümü hata verir)
        cmd.Parameters.Add("@rv", System.Data.SqlDbType.Binary, 8).Value = RvBytes(rvHex);
        var v = await cmd.ExecuteScalarAsync();
        if (v is null)
            throw new InvalidOperationException(
                "ÇAKIŞMA: Kayıt başka bir kullanıcı tarafından değiştirilmiş (veya silinmiş). Yenileyip tekrar deneyin.");
        return (string)v;
    }

    /// <summary>Büyük dosya (fotoğraf/belge) yazma-okuma sınaması; süreleri ve bütünlüğü döndürür.</summary>
    public async Task<object> BlobTestAsync(int sizeKb)
    {
        sizeKb = Math.Clamp(sizeKb, 1, 50_000);
        var data = RandomNumberGenerator.GetBytes(sizeKb * 1024);
        var hash = Convert.ToHexString(SHA256.HashData(data));

        await using var cn = await OpenAsync();
        int id;
        var sw = Stopwatch.StartNew();
        await using (var w = new SqlCommand(
            "INSERT dbo.demo_blob(veri) OUTPUT INSERTED.id VALUES(@v)", cn))
        {
            w.Parameters.Add("@v", System.Data.SqlDbType.VarBinary, -1).Value = data;
            id = (int)(await w.ExecuteScalarAsync())!;
        }
        var writeMs = sw.ElapsedMilliseconds;

        sw.Restart();
        byte[] back;
        await using (var rd = new SqlCommand("SELECT veri FROM dbo.demo_blob WHERE id=@id", cn))
        {
            rd.Parameters.AddWithValue("@id", id);
            back = (byte[])(await rd.ExecuteScalarAsync())!;
        }
        var readMs = sw.ElapsedMilliseconds;

        await using (var del = new SqlCommand("DELETE dbo.demo_blob WHERE id=@id", cn))
        {
            del.Parameters.AddWithValue("@id", id);
            await del.ExecuteNonQueryAsync();
        }

        return new
        {
            sizeKb, writeMs, readMs,
            intact = Convert.ToHexString(SHA256.HashData(back)) == hash,
        };
    }
}
