using Microsoft.Data.SqlClient;

namespace OzlukDemo;

/// <summary>
/// "Sunucu denetimi": canlı sunucuda şema, harmanlama ve ana saklı yordamları yan etkisiz sınar (geçici tablo, işlem geri alınır).
/// Pilot/canlı ortamda CI'da görülmeyen sunucuya özgü farkları (örn. tempdb harmanlaması) kullanıcıya gösterir.
/// Sonuç satırı: ad, durum (tamam | uyari | hata | atlandi), ayrinti.
/// </summary>
public static class SunucuDenetimi
{
    private record Sonuc(string ad, string durum, string ayrinti);

    public static async Task<object> CalistirAsync(SqlService sql)
    {
        var liste = new List<Sonuc>();

        async Task Adim(string ad, Func<SqlConnection, Task<(string durum, string ayrinti)>> f)
        {
            try
            {
                await using var cn = await sql.OpenAsync();
                var (d, s) = await f(cn);
                liste.Add(new Sonuc(ad, d, s));
            }
            catch (SqlException ex) when (ex.Number is 50001 or 50003)
            {
                liste.Add(new Sonuc(ad, "atlandi", "Yetkiniz yok: " + ex.Message));
            }
            catch (Exception ex)
            {
                liste.Add(new Sonuc(ad, "hata", ex.Message));
            }
        }

        static async Task<object?> Skaler(SqlConnection cn, string q)
        {
            await using var cmd = new SqlCommand(q, cn);
            var v = await cmd.ExecuteScalarAsync();
            return v is DBNull ? null : v;
        }

        await Adim("Veritabanı harmanlaması", async cn =>
        {
            var h = (string?)await Skaler(cn, "SELECT CAST(DATABASEPROPERTYEX(DB_NAME(), 'Collation') AS NVARCHAR(128))") ?? "";
            return h.StartsWith("Turkish_", StringComparison.OrdinalIgnoreCase)
                ? ("tamam", h) : ("uyari", $"{h} (Turkish_CI_AS beklenir)");
        });

        await Adim("Şema sürümü", async cn =>
        {
            var hedef = Migrator.Scripts().Max(s => s.Surum);
            var mevcut = Convert.ToInt32(await Skaler(cn, "SELECT ISNULL(MAX(surum), 0) FROM dbo.sema_surumleri") ?? 0);
            return mevcut >= hedef ? ("tamam", $"{mevcut}") : ("hata", $"Sunucuda {mevcut}, uygulama {hedef} bekliyor: şema güncellenmeli");
        });

        await Adim("Geçici tablo harmanlaması (tempdb)", async cn =>
        {
            // tempdb'nin varsayılanı farklıysa #temp tablolarında COLLATE DATABASE_DEFAULT gerekir; yordamlar buna göre yazılmıştır.
            var farkli = Convert.ToInt32(await Skaler(cn,
                "SELECT CASE WHEN CAST(DATABASEPROPERTYEX(N'tempdb','Collation') AS NVARCHAR(128)) <> CAST(DATABASEPROPERTYEX(DB_NAME(),'Collation') AS NVARCHAR(128)) THEN 1 ELSE 0 END")) == 1;
            if (!farkli) return ("tamam", "tempdb ile veritabanı aynı harmanlamada");
            try
            {
                await using var cmd = new SqlCommand(
                    "CREATE TABLE #c (x NVARCHAR(50)); SELECT COUNT(*) FROM #c c JOIN dbo.personeller p ON p.sicil_no = c.x;", cn);
                await cmd.ExecuteScalarAsync();
                return ("tamam", "tempdb farklı; sınama birleşimi çakışmadı");
            }
            catch (SqlException e) when (e.Number == 468)
            {
                return ("uyari", "tempdb harmanlaması farklı: bundan sonra yazılacak yordamlarda #temp sütunlarına COLLATE DATABASE_DEFAULT şart (mevcut yordamlar uyumlu).");
            }
        });

        await Adim("Kimlik ve yetki (sp_ben)", async cn =>
        {
            await using var cmd = new SqlCommand("EXEC dbo.sp_ben", cn);
            await using var rd = await cmd.ExecuteReaderAsync();
            if (!await rd.ReadAsync()) return ("hata", "Satır dönmedi");
            var kayitli = rd.GetBoolean(rd.GetOrdinal("kayitli"));
            return kayitli ? ("tamam", rd.GetString(rd.GetOrdinal("hesap"))) : ("uyari", "Hesap dbo.kullanicilar tablosunda kayıtlı değil");
        });

        await Adim("Sürüm bilgisi (sp_surum_bilgi)", async cn =>
        {
            await using var cmd = new SqlCommand("EXEC dbo.sp_surum_bilgi", cn);
            await cmd.ExecuteNonQueryAsync();
            return ("tamam", "");
        });

        await Adim("Personel okuma (satır düzeyi güvenlik)", async cn =>
            ("tamam", Convert.ToString(await Skaler(cn, "SELECT COUNT(*) FROM dbo.personeller")) + " satır görünür"));

        await Adim("Belge adlandırma yordamı (deneme, geri alınır)", async cn =>
        {
            await using var tx = (SqlTransaction)await cn.BeginTransactionAsync();
            try
            {
                await using var cmd = new SqlCommand("EXEC dbo.sp_belge_adlandir N'[{\"id\":-1,\"ad\":\"deneme.pdf\"}]'", cn, tx);
                await cmd.ExecuteScalarAsync();
                return ("tamam", "Çalıştı");
            }
            finally { try { await tx.RollbackAsync(); } catch { /* işlem yordam hatasıyla bitmiş olabilir */ } }
        });

        await Adim("Değişiklik talebi tablosu", async cn =>
            ("tamam", Convert.ToString(await Skaler(cn, "SELECT COUNT(*) FROM dbo.degisiklik_talepleri")) + " kayıt"));

        return new { sonuc = liste, ozet = new { tamam = liste.Count(x => x.durum == "tamam"), uyari = liste.Count(x => x.durum == "uyari"), hata = liste.Count(x => x.durum == "hata") } };
    }
}
