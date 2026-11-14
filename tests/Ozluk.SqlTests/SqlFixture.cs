using Microsoft.Data.SqlClient;
using OzlukDemo;
using Xunit;

namespace OzlukDemo
{
    /// <summary>Test projesinde uygulamanın ConnInfo kaydı (asıl tanım DPAPI içeren dosyada, Windows'a özgü).</summary>
    public record ConnInfo(string Server, string Database, bool WindowsAuth, string User, string Password, bool Encrypt, bool Trust);
}

namespace Ozluk.SqlTests
{
    /// <summary>Ortam değişkeni yoksa atlanır (yerelde SQL Server olmadan çalışan geliştirici için).</summary>
    public sealed class SqlFactAttribute : FactAttribute
    {
        public SqlFactAttribute()
        {
            if (string.IsNullOrEmpty(Environment.GetEnvironmentVariable("OZLUK_TEST_SERVER")))
                Skip = "OZLUK_TEST_SERVER tanımlı değil (SQL Server gerektirir).";
        }
    }

    /// <summary>
    /// Taze veritabanı: Turkish_CI_AS harmanlamasıyla açılır (canlı sunucudaki gibi), sunucu/tempdb varsayılanı farklıdır.
    /// Betikler gömülü sırayla Migrator ile kurulur; test sonunda veritabanı silinir. Bağlanan hesap (sa) kurulumdaki ilk yöneticidir.
    /// </summary>
    public sealed class SqlFixture : IAsyncLifetime
    {
        public string Server = Environment.GetEnvironmentVariable("OZLUK_TEST_SERVER") ?? "";
        public string User = Environment.GetEnvironmentVariable("OZLUK_TEST_USER") ?? "sa";
        public string Password = Environment.GetEnvironmentVariable("OZLUK_TEST_PASSWORD") ?? "";
        public string Db = "ozluk_ci_" + Guid.NewGuid().ToString("N")[..8];
        public bool Aktif => Server.Length > 0;
        public Migrator Migrator = null!;

        private string Cs(string db) =>
            $"Server={Server};Database={db};User Id={User};Password={Password};TrustServerCertificate=true;Encrypt=false;Connect Timeout=30";

        public async Task<SqlConnection> OpenAsync(string? db = null)
        {
            var cn = new SqlConnection(Cs(db ?? Db));
            await cn.OpenAsync();
            return cn;
        }

        public async Task InitializeAsync()
        {
            if (!Aktif) return;
            // Konteyner ilk açılışta birkaç saniye hazır olmaz
            Exception? son = null;
            for (var i = 0; i < 30; i++)
            {
                try { await using var cn = await OpenAsync("master"); son = null; break; }
                catch (Exception e) { son = e; await Task.Delay(2000); }
            }
            if (son != null) throw son;
            await using (var cn = await OpenAsync("master"))
            await using (var cmd = new SqlCommand($"CREATE DATABASE [{Db}] COLLATE Turkish_CI_AS", cn))
                await cmd.ExecuteNonQueryAsync();
            Migrator = new Migrator(new SqlService(new ConnInfo(Server, Db, false, User, Password, false, true)));
            await Migrator.UygulaAsync(false);
        }

        public async Task DisposeAsync()
        {
            if (!Aktif) return;
            try
            {
                SqlConnection.ClearAllPools();
                await using var cn = await OpenAsync("master");
                await using var cmd = new SqlCommand($"ALTER DATABASE [{Db}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [{Db}]", cn);
                await cmd.ExecuteNonQueryAsync();
            }
            catch { /* temizlik başarısızsa test sonucunu bozmasın */ }
        }

        public async Task<List<Dictionary<string, object?>>> SorguAsync(string sql, params (string, object?)[] p)
        {
            await using var cn = await OpenAsync();
            await using var cmd = new SqlCommand(sql, cn);
            foreach (var (k, v) in p) cmd.Parameters.AddWithValue(k, v ?? DBNull.Value);
            await using var r = await cmd.ExecuteReaderAsync();
            var list = new List<Dictionary<string, object?>>();
            while (await r.ReadAsync())
            {
                var d = new Dictionary<string, object?>();
                for (var i = 0; i < r.FieldCount; i++) d[r.GetName(i)] = r.IsDBNull(i) ? null : r.GetValue(i);
                list.Add(d);
            }
            return list;
        }

        public async Task<object?> SkalerAsync(string sql, params (string, object?)[] p)
        {
            var s = await SorguAsync(sql, p);
            return s.Count == 0 ? null : s[0].Values.First();
        }
    }

    [CollectionDefinition("sql")]
    public class SqlKoleksiyonu : ICollectionFixture<SqlFixture> { }
}
