using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Data.SqlClient;

namespace OzlukDemo;

/// <summary>
/// Şema yönetimi: exe'ye gömülü Sql/NNN_ad.sql betiklerini sırayla, her biri ayrı işlemde uygular.
/// Betikler "GO" satırlarıyla bloklara ayrılır. Uygulananlar dbo.sema_surumleri tablosunda tutulur.
/// </summary>
public class Migrator
{
    public record Script(int Surum, string Ad, string Metin);

    // Sürüm kaydı ve sistem ayarları tablosu. Betiklerden önce, tekrar çalıştırılabilir biçimde oluşturulur.
    private const string Bootstrap = @"
IF OBJECT_ID(N'dbo.sema_surumleri', N'U') IS NULL
CREATE TABLE dbo.sema_surumleri (
    surum           INT NOT NULL CONSTRAINT PK_sema_surumleri PRIMARY KEY,
    ad              NVARCHAR(200) NOT NULL,
    uygulanma       DATETIME2(0) NOT NULL CONSTRAINT DF_sema_surumleri_t DEFAULT SYSDATETIME(),
    uygulayan       SYSNAME NOT NULL CONSTRAINT DF_sema_surumleri_u DEFAULT SUSER_SNAME(),
    uygulama_surumu NVARCHAR(20) NULL
);
IF OBJECT_ID(N'dbo.uygulama_ayar', N'U') IS NULL
CREATE TABLE dbo.uygulama_ayar (
    anahtar NVARCHAR(100) NOT NULL CONSTRAINT PK_uygulama_ayar PRIMARY KEY,
    deger   NVARCHAR(MAX) NULL
);";

    private static readonly Regex GoRegex =
        new(@"^[ \t]*GO[ \t]*\r?$", RegexOptions.Multiline | RegexOptions.IgnoreCase);

    private const string VersionSql =
        "SELECT CAST(PARSENAME(CAST(SERVERPROPERTY('ProductVersion') AS nvarchar(32)), 4) AS int)";

    private readonly SqlService _sql;
    public Migrator(SqlService sql) { _sql = sql; }

    /// <summary>Betik metnini GO satırlarından bloklara ayırır; boş blokları atar.</summary>
    public static IEnumerable<string> Split(string metin) =>
        GoRegex.Split(metin).Select(x => x.Trim()).Where(x => x.Length > 0);

    public static List<Script> Scripts()
    {
        var asm = typeof(Migrator).Assembly;
        var list = new List<Script>();
        foreach (var n in asm.GetManifestResourceNames())
        {
            if (!n.StartsWith("Sql/", StringComparison.Ordinal) || !n.EndsWith(".sql", StringComparison.OrdinalIgnoreCase)) continue;
            var file = Path.GetFileNameWithoutExtension(n.Substring(4));          // 001_sema
            var us = file.IndexOf('_');
            if (us <= 0 || !int.TryParse(file.AsSpan(0, us), out var v))
                throw new InvalidOperationException("Geçersiz betik adı (NNN_ad.sql olmalı): " + n);
            using var s = asm.GetManifestResourceStream(n)!;
            using var r = new StreamReader(s, Encoding.UTF8);
            list.Add(new Script(v, file.Substring(us + 1), r.ReadToEnd()));
        }
        var sorted = list.OrderBy(x => x.Surum).ToList();
        if (sorted.Select(x => x.Surum).Distinct().Count() != sorted.Count)
            throw new InvalidOperationException("Aynı numaralı birden fazla şema betiği var.");
        return sorted;
    }

    private static async Task<object?> ScalarAsync(SqlConnection cn, SqlTransaction? tx, string sql, params (string, object)[] p)
    {
        await using var cmd = new SqlCommand(sql, cn, tx);
        foreach (var (k, v) in p) cmd.Parameters.AddWithValue(k, v);
        var r = await cmd.ExecuteScalarAsync();
        return r is DBNull ? null : r;
    }

    private static async Task ExecAsync(SqlConnection cn, SqlTransaction? tx, string sql, params (string, object)[] p)
    {
        await using var cmd = new SqlCommand(sql, cn, tx);
        foreach (var (k, v) in p) cmd.Parameters.AddWithValue(k, v);
        await cmd.ExecuteNonQueryAsync();
    }

    private static async Task<List<int>> UygulananAsync(SqlConnection cn)
    {
        var list = new List<int>();
        if (await ScalarAsync(cn, null, "SELECT OBJECT_ID(N'dbo.sema_surumleri', N'U')") is null) return list;
        await using var cmd = new SqlCommand("SELECT surum FROM dbo.sema_surumleri ORDER BY surum", cn);
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync()) list.Add(r.GetInt32(0));
        return list;
    }

    public async Task<object> DurumAsync()
    {
        await using var cn = await _sql.OpenAsync();
        var harman = await ScalarAsync(cn, null,
            "SELECT CAST(DATABASEPROPERTYEX(DB_NAME(), 'Collation') AS nvarchar(128))") as string ?? "";
        var ana = Convert.ToInt32(await ScalarAsync(cn, null, VersionSql) ?? 0);
        var uyg = await UygulananAsync(cn);
        var scripts = Scripts();
        return new
        {
            harmanlama = harman,
            harmanUygun = harman.StartsWith("Turkish_", StringComparison.OrdinalIgnoreCase),
            sunucuAnaSurum = ana,
            uygulanan = uyg,
            bekleyen = scripts.Where(s => !uyg.Contains(s.Surum)).Select(s => new { surum = s.Surum, ad = s.Ad }).ToList(),
            hedefSurum = scripts.Count == 0 ? 0 : scripts.Max(s => s.Surum),
        };
    }

    public async Task<object> UygulaAsync(bool zorla)
    {
        await using var cn = await _sql.OpenAsync();

        var ana = Convert.ToInt32(await ScalarAsync(cn, null, VersionSql) ?? 0);
        if (ana < 13)
            throw new OzlukException("dogrulama", $"SQL Server ana sürümü {ana}; en az 13 (SQL Server 2016) gerekir.");

        await ExecAsync(cn, null, Bootstrap);
        var uyg = await UygulananAsync(cn);

        if (uyg.Count == 0 && !zorla)
        {
            var harman = await ScalarAsync(cn, null,
                "SELECT CAST(DATABASEPROPERTYEX(DB_NAME(), 'Collation') AS nvarchar(128))") as string ?? "";
            if (!harman.StartsWith("Turkish_", StringComparison.OrdinalIgnoreCase))
                throw new OzlukException("dogrulama",
                    $"Veritabanı harmanlaması '{harman}'. Türkçe için Turkish_CI_AS beklenir. " +
                    "Harmanlama sonradan değiştirilemez; yine de devam etmek için 'zorla' işaretleyin.");
        }

        var yapilan = new List<string>();
        foreach (var sc in Scripts())
        {
            if (uyg.Contains(sc.Surum)) continue;

            await using var tx = (SqlTransaction)await cn.BeginTransactionAsync();
            try
            {
                var kilit = Convert.ToInt32(await ScalarAsync(cn, tx,
                    "DECLARE @r INT; EXEC @r = sp_getapplock @Resource = N'ozluk_sema', @LockMode = 'Exclusive', " +
                    "@LockOwner = 'Transaction', @LockTimeout = 15000; SELECT @r;"));
                if (kilit < 0)
                    throw new OzlukException("hata", "Şema güncellemesi başka bir oturumda sürüyor, biraz sonra tekrar deneyin.");

                // Kilidi beklerken başkası uygulamış olabilir
                var var0 = Convert.ToInt32(await ScalarAsync(cn, tx,
                    "SELECT COUNT(*) FROM dbo.sema_surumleri WHERE surum = @v", ("@v", sc.Surum)));
                if (var0 > 0) { await tx.RollbackAsync(); continue; }

                var n = 0;
                foreach (var b in Split(sc.Metin))
                {
                    n++;
                    try { await ExecAsync(cn, tx, b); }
                    catch (SqlException ex)
                    {
                        throw new OzlukException("hata", $"{sc.Surum:000}_{sc.Ad}, {n}. blok: {ex.Message}");
                    }
                }
                await ExecAsync(cn, tx,
                    "INSERT dbo.sema_surumleri(surum, ad, uygulama_surumu) VALUES(@v, @a, @u)",
                    ("@v", sc.Surum), ("@a", sc.Ad), ("@u", AppInfo.Version));
                await tx.CommitAsync();
                yapilan.Add($"{sc.Surum:000}_{sc.Ad}");
            }
            catch
            {
                try { await tx.RollbackAsync(); } catch { /* işlem zaten bitmiş olabilir */ }
                throw;
            }
        }

        var hedef = Scripts().Max(s => s.Surum);
        await ExecAsync(cn, null,
            "UPDATE dbo.uygulama_ayar SET deger = @d WHERE anahtar = N'sema_surumu'; " +
            "IF @@ROWCOUNT = 0 INSERT dbo.uygulama_ayar(anahtar, deger) VALUES(N'sema_surumu', @d);",
            ("@d", hedef.ToString()));

        return new { uygulananlar = yapilan };
    }
}
