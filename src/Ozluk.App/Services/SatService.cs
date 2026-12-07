using System.Text;
using System.Text.Json;
using Microsoft.Data.SqlClient;

namespace OzlukDemo;

/// <summary>Satın Almalar (Dilim 34). Tabloya doğrudan izin yok; sp_sat_* yordamları rolü (görme: yönetici/İK, yazma: yönetici) denetler.</summary>
public class SatService
{
    private readonly SqlService _sql;
    public SatService(SqlService sql) { _sql = sql; }

    /// <summary>Tüm kayıtlar + havuz: {satirlar:[...], havuz:[...], rol}</summary>
    public async Task<JsonElement> YukleAsync()
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_sat_yukle", cn) { CommandType = System.Data.CommandType.StoredProcedure, CommandTimeout = 120 };
            await using var r = await c.ExecuteReaderAsync();
            var sb = new StringBuilder();
            while (await r.ReadAsync()) sb.Append(r.GetString(0)); // FOR JSON çıktısı satırlara bölünür
            return JsonDocument.Parse(sb.Length == 0 ? "{}" : sb.ToString()).RootElement.Clone();
        }
        catch (SqlException e) when (KimlikService.Cevir(e) is { } oe) { throw oe; }
    }

    /// <summary>id yoksa yeni kayıt; rv güncellemede okunan sürüm. Dönüş: {id, rv}</summary>
    public async Task<object> KaydetAsync(int? id, string? rv, JsonElement alanlar)
    {
        if (alanlar.ValueKind != JsonValueKind.Object) throw new OzlukException("dogrulama", "alanlar eksik.");
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_sat_kaydet", cn) { CommandType = System.Data.CommandType.StoredProcedure };
            c.Parameters.AddWithValue("@id", (object?)id ?? DBNull.Value);
            c.Parameters.AddWithValue("@rv", (object?)rv ?? DBNull.Value);
            c.Parameters.AddWithValue("@alanlar", alanlar.GetRawText());
            await using var r = await c.ExecuteReaderAsync();
            if (!await r.ReadAsync()) throw new OzlukException("hata", "Kayıt sonucu alınamadı.");
            return new { id = r.GetInt32(0), rv = r.GetString(1) };
        }
        catch (SqlException e) when (KimlikService.Cevir(e) is { } oe) { throw oe; }
    }

    public async Task<object> SilAsync(int id)
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_sat_sil", cn) { CommandType = System.Data.CommandType.StoredProcedure };
            c.Parameters.AddWithValue("@id", id);
            await c.ExecuteNonQueryAsync();
            return new { tamam = true };
        }
        catch (SqlException e) when (KimlikService.Cevir(e) is { } oe) { throw oe; }
    }

    public async Task<object> HavuzYazAsync(JsonElement ops)
    {
        if (ops.ValueKind != JsonValueKind.Array) throw new OzlukException("dogrulama", "İşlem listesi dizi olmalı.");
        if (ops.GetArrayLength() > 500) throw new OzlukException("dogrulama", "Tek seferde çok fazla havuz işlemi.");
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_sat_havuz_yaz", cn) { CommandType = System.Data.CommandType.StoredProcedure };
            c.Parameters.AddWithValue("@ops", ops.GetRawText());
            await c.ExecuteNonQueryAsync();
            return new { tamam = true };
        }
        catch (SqlException e) when (KimlikService.Cevir(e) is { } oe) { throw oe; }
    }
}
