using System.Text.Json;
using Microsoft.Data.SqlClient;

namespace OzlukDemo;

/// <summary>Belgeler: tabloya doğrudan izin yok, yalnızca sunucudaki yordamlarla (kapsam ve rol orada denetlenir).</summary>
public class BelgeService
{
    public const int EnBuyukBayt = 6 * 1024 * 1024;
    public const int EnCokFotoKimlik = 100;
    private static readonly HashSet<string> Mimeler = new() { "application/pdf", "image/jpeg", "image/png", "image/webp" };
    private readonly SqlService _sql;
    public BelgeService(SqlService sql) { _sql = sql; }

    public static bool GecerliMime(string? m) => m is not null && Mimeler.Contains(m);

    /// <summary>Base64 metnin çözülmüş uzunluğu sınırı aşıyor mu (çözmeden kaba hesap).</summary>
    public static bool CokBuyuk(string b64) => (long)b64.Length * 3 / 4 > EnBuyukBayt + 8;

    public async Task<object> MetaAsync(int son, int adet)
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_belge_meta", cn) { CommandType = System.Data.CommandType.StoredProcedure };
            c.Parameters.AddWithValue("@son", son);
            c.Parameters.AddWithValue("@adet", adet);
            await using var r = await c.ExecuteReaderAsync();
            var l = new List<object?[]>();
            var s2 = son;
            while (await r.ReadAsync())
            {
                var s = new object?[12];
                for (var i = 0; i < 12; i++) s[i] = r.IsDBNull(i) ? null : r.GetValue(i);
                s2 = Convert.ToInt32(s[0]);
                l.Add(s);
            }
            return new { satirlar = l, son = s2, bitti = l.Count < (adet is < 1 or > 5000 ? 2000 : adet) };
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }

    public async Task<object> VeriAsync(int id)
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_belge_veri", cn) { CommandType = System.Data.CommandType.StoredProcedure };
            c.Parameters.AddWithValue("@id", id);
            await using var r = await c.ExecuteReaderAsync();
            if (!await r.ReadAsync()) throw new OzlukException("hata", "Belge bulunamadı.");
            var b = r.IsDBNull(0) ? Array.Empty<byte>() : (byte[])r.GetValue(0);
            return new { veri = Convert.ToBase64String(b), mime = r.GetString(1), ad = r.IsDBNull(2) ? "" : r.GetString(2), baslik = r.IsDBNull(3) ? "" : r.GetString(3) };
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }

    public async Task<object> EkleAsync(int pid, string tur, string baslik, string dosyaAdi, string mime, int asil, string veriB64, string? gecerlilik = null)
    {
        if (!GecerliMime(mime)) throw new OzlukException("dogrulama", "Yalnızca PDF, JPG, PNG veya WEBP eklenebilir.");
        if (string.IsNullOrEmpty(veriB64)) throw new OzlukException("dogrulama", "Belge boş.");
        if (CokBuyuk(veriB64)) throw new OzlukException("dogrulama", "Belge çok büyük (en çok 6 MB).");
        byte[] veri;
        try { veri = Convert.FromBase64String(veriB64); }
        catch (FormatException) { throw new OzlukException("dogrulama", "Belge verisi bozuk."); }
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_belge_ekle", cn) { CommandType = System.Data.CommandType.StoredProcedure, CommandTimeout = 120 };
            c.Parameters.AddWithValue("@pid", pid);
            c.Parameters.AddWithValue("@tur", tur ?? "Diğer");
            c.Parameters.AddWithValue("@baslik", baslik ?? "");
            c.Parameters.AddWithValue("@dosya_adi", dosyaAdi ?? "");
            c.Parameters.AddWithValue("@mime", mime);
            c.Parameters.AddWithValue("@asil_boyut", asil);
            c.Parameters.AddWithValue("@gecerlilik", string.IsNullOrWhiteSpace(gecerlilik) ? DBNull.Value : gecerlilik);
            c.Parameters.Add("@veri", System.Data.SqlDbType.VarBinary, -1).Value = veri;
            await using var r = await c.ExecuteReaderAsync();
            await r.ReadAsync();
            return new { id = r.GetInt32(0), tarih = r.GetString(1), yukleyen = r.GetString(2), boyut = r.GetInt32(3) };
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }

    public async Task<object> SurumEkleAsync(int id, string dosyaAdi, string mime, int asil, string veriB64, string? gecerlilik)
    {
        if (!GecerliMime(mime)) throw new OzlukException("dogrulama", "Yalnızca PDF, JPG, PNG veya WEBP eklenebilir.");
        if (string.IsNullOrEmpty(veriB64)) throw new OzlukException("dogrulama", "Belge boş.");
        if (CokBuyuk(veriB64)) throw new OzlukException("dogrulama", "Belge çok büyük (en çok 6 MB).");
        byte[] veri;
        try { veri = Convert.FromBase64String(veriB64); }
        catch (FormatException) { throw new OzlukException("dogrulama", "Belge verisi bozuk."); }
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_belge_surum_ekle", cn) { CommandType = System.Data.CommandType.StoredProcedure, CommandTimeout = 120 };
            c.Parameters.AddWithValue("@id", id);
            c.Parameters.AddWithValue("@dosya_adi", dosyaAdi ?? "");
            c.Parameters.AddWithValue("@mime", mime);
            c.Parameters.AddWithValue("@asil_boyut", asil);
            c.Parameters.Add("@veri", System.Data.SqlDbType.VarBinary, -1).Value = veri;
            c.Parameters.AddWithValue("@gecerlilik", string.IsNullOrWhiteSpace(gecerlilik) ? DBNull.Value : gecerlilik);
            await using var r = await c.ExecuteReaderAsync();
            await r.ReadAsync();
            return new { surum = r.GetInt32(0), tarih = r.GetString(1), yukleyen = r.GetString(2), boyut = r.GetInt32(3) };
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }

    public async Task<object> SurumlerAsync(int id)
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_belge_surumler", cn) { CommandType = System.Data.CommandType.StoredProcedure };
            c.Parameters.AddWithValue("@id", id);
            await using var r = await c.ExecuteReaderAsync();
            var l = new List<object?[]>();
            while (await r.ReadAsync())
            {
                var s = new object?[8];
                for (var i = 0; i < 8; i++) s[i] = r.IsDBNull(i) ? null : r.GetValue(i);
                l.Add(s);
            }
            return new { satirlar = l };
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }

    public async Task<object> SurumVeriAsync(int sid)
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_belge_surum_veri", cn) { CommandType = System.Data.CommandType.StoredProcedure };
            c.Parameters.AddWithValue("@sid", sid);
            await using var r = await c.ExecuteReaderAsync();
            if (!await r.ReadAsync()) throw new OzlukException("hata", "Sürüm bulunamadı.");
            var b = r.IsDBNull(0) ? Array.Empty<byte>() : (byte[])r.GetValue(0);
            return new { veri = Convert.ToBase64String(b), mime = r.GetString(1), ad = r.IsDBNull(2) ? "" : r.GetString(2), baslik = r.IsDBNull(3) ? "" : r.GetString(3) };
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }

    public async Task SilAsync(int id)
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_belge_sil", cn) { CommandType = System.Data.CommandType.StoredProcedure };
            c.Parameters.AddWithValue("@id", id);
            await c.ExecuteNonQueryAsync();
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }

    /// <summary>Mükerrer birleştirme: kaynak kaydın belgelerini hedef kayda taşır. Dönüş: taşınan belge sayısı.</summary>
    public async Task<int> TasiAsync(int kaynak, int hedef)
    {
        if (kaynak <= 0 || hedef <= 0 || kaynak == hedef) throw new OzlukException("dogrulama", "Geçersiz kayıt kimliği.");
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_belge_tasi", cn) { CommandType = System.Data.CommandType.StoredProcedure };
            c.Parameters.AddWithValue("@kaynak", kaynak);
            c.Parameters.AddWithValue("@hedef", hedef);
            return Convert.ToInt32(await c.ExecuteScalarAsync());
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }

    public const int EnCokAdlandir = 500;

    /// <summary>Dilim 16: [{id, ad}] — mevcut belgelerin dosya adını toplu değiştirir (yalnızca ad).</summary>
    public async Task<object> AdlandirAsync(JsonElement ops)
    {
        if (ops.ValueKind != JsonValueKind.Array || ops.GetArrayLength() == 0) throw new OzlukException("dogrulama", "Değişiklik yok.");
        if (ops.GetArrayLength() > EnCokAdlandir) throw new OzlukException("dogrulama", $"Tek seferde en çok {EnCokAdlandir} belge.");
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_belge_adlandir", cn) { CommandType = System.Data.CommandType.StoredProcedure, CommandTimeout = 120 };
            c.Parameters.AddWithValue("@ops", ops.GetRawText());
            return new { degisen = Convert.ToInt32(await c.ExecuteScalarAsync()) };
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }

    public async Task TurDegistirAsync(string eski, string yeni)
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_belge_tur_degistir", cn) { CommandType = System.Data.CommandType.StoredProcedure };
            c.Parameters.AddWithValue("@eski", eski);
            c.Parameters.AddWithValue("@yeni", yeni);
            await c.ExecuteNonQueryAsync();
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }

    /// <summary>Kapsamdaki kişilerin fotoğrafları (yalnızca fotoğrafı olanlar): [id, base64][]</summary>
    public async Task<List<object?[]>> FotolarAsync(JsonElement ids)
    {
        if (ids.ValueKind != JsonValueKind.Array) throw new OzlukException("dogrulama", "ids dizi olmalı.");
        if (ids.GetArrayLength() > EnCokFotoKimlik) throw new OzlukException("dogrulama", "Tek seferde en çok 100 kişi.");
        var l = new List<object?[]>();
        if (ids.GetArrayLength() == 0) return l;
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand(
                "SELECT p.id, p.foto FROM dbo.personeller p JOIN OPENJSON(@ids) WITH (id INT '$') j ON j.id = p.id WHERE p.foto IS NOT NULL", cn);
            c.Parameters.AddWithValue("@ids", ids.GetRawText());
            await using var r = await c.ExecuteReaderAsync();
            while (await r.ReadAsync()) l.Add(new object?[] { r.GetInt32(0), Convert.ToBase64String((byte[])r.GetValue(1)) });
            return l;
        }
        catch (SqlException e) when (KimlikService.Cevir(e) is { } oe) { throw oe; }
    }
}
