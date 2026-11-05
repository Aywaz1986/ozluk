using System.Text.Json;
using Microsoft.Data.SqlClient;

namespace OzlukDemo;

/// <summary>Özel alan tanımları (alan_tanimlari) ve gerçek sütunlar (personeller.ek_N). Yazma yetkisi sp_alan_yaz yordamında.</summary>
public class AlanService
{
    public const int EnCokIslem = 500;
    private readonly SqlService _sql;
    public AlanService(SqlService sql) { _sql = sql; }

    public async Task<List<object?[]>> YukleAsync()
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand(
                "SELECT id, etiket, tur, secenekler, sekme, hassas, zorunlu, genis, aktif, sira FROM dbo.alan_tanimlari ORDER BY sira, id", cn);
            await using var r = await c.ExecuteReaderAsync();
            var l = new List<object?[]>();
            while (await r.ReadAsync())
            {
                var s = new object?[10];
                for (var i = 0; i < 10; i++) s[i] = PersonelService.Deger(r.GetValue(i));
                l.Add(s);
            }
            return l;
        }
        catch (SqlException e) when (KimlikService.Cevir(e) is { } oe) { throw oe; }
    }

    /// <summary>Dönüş: eklenen alanların kimlikleri (ops içindeki sıra n, gerçek id).</summary>
    public async Task<object> YazAsync(JsonElement ops)
    {
        if (ops.ValueKind != JsonValueKind.Array) throw new OzlukException("dogrulama", "İşlem listesi dizi olmalı.");
        if (ops.GetArrayLength() > EnCokIslem) throw new OzlukException("dogrulama", "Tek seferde çok fazla alan işlemi.");
        if (ops.GetArrayLength() == 0) return new { harita = Array.Empty<int[]>() };
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_alan_yaz", cn) { CommandType = System.Data.CommandType.StoredProcedure, CommandTimeout = 120 };
            c.Parameters.AddWithValue("@ops", ops.GetRawText());
            await using var r = await c.ExecuteReaderAsync();
            var l = new List<int[]>();
            while (await r.ReadAsync()) l.Add(new[] { r.GetInt32(0), r.GetInt32(1) });
            return new { harita = l };
        }
        catch (SqlException e) when (KimlikService.Cevir(e) is { } oe) { throw oe; }
    }
}
