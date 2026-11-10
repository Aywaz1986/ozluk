using System.Text.Json;
using Microsoft.Data.SqlClient;

namespace OzlukDemo;

/// <summary>Dilim 14b: personelin değişiklik talebi ve onay akışı. Tabloya doğrudan izin yok; yordamlar (sp_degisiklik_*) rol, hak ve kapsamı denetler.</summary>
public class DegisiklikService
{
    public const int EnCokAlan = 40;
    private readonly SqlService _sql;
    public DegisiklikService(SqlService sql) { _sql = sql; }

    /// <summary>[{alan, deger, eski}] dizisini doğrular ve yordama JSON olarak geçirir.</summary>
    public async Task<object> GonderAsync(JsonElement liste)
    {
        if (liste.ValueKind != JsonValueKind.Array) throw new OzlukException("dogrulama", "Değişiklik listesi dizi olmalı.");
        var n = liste.GetArrayLength();
        if (n == 0) throw new OzlukException("dogrulama", "Değişiklik yok.");
        if (n > EnCokAlan) throw new OzlukException("dogrulama", "Tek seferde çok fazla alan.");
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_degisiklik_gonder", cn) { CommandType = System.Data.CommandType.StoredProcedure };
            c.Parameters.AddWithValue("@liste", liste.GetRawText());
            await using var r = await c.ExecuteReaderAsync();
            await r.ReadAsync();
            return new { gonderilen = r.GetInt32(0), dogrudan = r.FieldCount > 1 ? r.GetInt32(1) : 0 };
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }

    public async Task<object> ListeAsync()
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_degisiklik_liste", cn) { CommandType = System.Data.CommandType.StoredProcedure };
            await using var r = await c.ExecuteReaderAsync();
            var l = new List<object?[]>();
            while (await r.ReadAsync())
            {
                var s = new object?[r.FieldCount];
                for (var i = 0; i < s.Length; i++) s[i] = r.IsDBNull(i) ? null : r.GetValue(i);
                l.Add(s);
            }
            return new { satirlar = l };
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }

    public static bool DosyaAlanGecerli(string? a) => a == "foto" || (a is not null && a.StartsWith("belge:", StringComparison.Ordinal) && a.Length > 6 && a.Length <= 60);

    /// <summary>Dilim 14d: fotoğraf / belge yükleme talebi (alan: "foto" ya da "belge:&lt;tür&gt;"). Hak ve boyut sunucuda yeniden denetlenir.</summary>
    public async Task<object> DosyaGonderAsync(string alan, string dosyaAdi, string mime, string veriB64)
    {
        if (!DosyaAlanGecerli(alan)) throw new OzlukException("dogrulama", "Geçersiz alan.");
        if (!BelgeService.GecerliMime(mime)) throw new OzlukException("dogrulama", "Yalnızca PDF, JPG, PNG veya WEBP yüklenebilir.");
        if (string.IsNullOrEmpty(veriB64)) throw new OzlukException("dogrulama", "Dosya boş.");
        if (BelgeService.CokBuyuk(veriB64)) throw new OzlukException("dogrulama", "Dosya en çok 6 MB olabilir.");
        byte[] veri;
        try { veri = Convert.FromBase64String(veriB64); }
        catch (FormatException) { throw new OzlukException("dogrulama", "Dosya verisi bozuk."); }
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_dosya_talep_gonder", cn) { CommandType = System.Data.CommandType.StoredProcedure, CommandTimeout = 120 };
            c.Parameters.AddWithValue("@alan", alan);
            c.Parameters.AddWithValue("@dosya_adi", (dosyaAdi ?? "").Length > 300 ? dosyaAdi![..300] : dosyaAdi ?? "");
            c.Parameters.AddWithValue("@mime", mime);
            c.Parameters.Add("@veri", System.Data.SqlDbType.VarBinary, -1).Value = veri;
            return new { id = Convert.ToInt32(await c.ExecuteScalarAsync()) };
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }

    public async Task<object> DosyaVeriAsync(int id)
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_dosya_talep_veri", cn) { CommandType = System.Data.CommandType.StoredProcedure, CommandTimeout = 120 };
            c.Parameters.AddWithValue("@id", id);
            await using var r = await c.ExecuteReaderAsync();
            if (!await r.ReadAsync()) throw new OzlukException("dogrulama", "Dosya bulunamadı (karar verilmiş olabilir).");
            return new { ad = r.IsDBNull(0) ? "" : r.GetString(0), mime = r.GetString(1), veri = Convert.ToBase64String((byte[])r.GetValue(2)) };
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }

    public static bool KararGecerli(string? k) => k is "onaylandi" or "reddedildi";

    public async Task<object> KararAsync(int id, string karar, string? gerekce)
    {
        if (!KararGecerli(karar)) throw new OzlukException("dogrulama", "Geçersiz karar.");
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_degisiklik_karar", cn) { CommandType = System.Data.CommandType.StoredProcedure };
            c.Parameters.AddWithValue("@id", id);
            c.Parameters.AddWithValue("@karar", karar);
            c.Parameters.AddWithValue("@gerekce", (object?)(gerekce is { Length: > 300 } ? gerekce[..300] : gerekce) ?? DBNull.Value);
            await c.ExecuteNonQueryAsync();
            return new { tamam = true };
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }
}
