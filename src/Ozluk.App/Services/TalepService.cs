using System.Text.Json;
using Microsoft.Data.SqlClient;

namespace OzlukDemo;

/// <summary>Bilgi talepleri. Tabloya doğrudan izin yok; yordamlar (sp_talep_*) rol ve kapsamı denetler.</summary>
public class TalepService
{
    public const int EnCokIslem = 500;
    private readonly SqlService _sql;
    public TalepService(SqlService sql) { _sql = sql; }

    public async Task<object> ListeAsync(int son, int adet)
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_talep_liste", cn) { CommandType = System.Data.CommandType.StoredProcedure };
            c.Parameters.AddWithValue("@son", son);
            c.Parameters.AddWithValue("@adet", adet);
            await using var r = await c.ExecuteReaderAsync();
            var l = new List<object?[]>();
            var s2 = son;
            while (await r.ReadAsync())
            {
                var s = new object?[17];
                for (var i = 0; i < 17; i++) s[i] = r.IsDBNull(i) ? null : r.GetValue(i);
                s2 = Convert.ToInt32(s[0]);
                l.Add(s);
            }
            return new { satirlar = l, son = s2, bitti = l.Count < (adet is < 1 or > 5000 ? 2000 : adet) };
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }

    /// <summary>Dönüş: eklenen taleplerin kimlikleri (ops içindeki sıra n, gerçek id).</summary>
    public async Task<object> YazAsync(JsonElement ops)
    {
        if (ops.ValueKind != JsonValueKind.Array) throw new OzlukException("dogrulama", "İşlem listesi dizi olmalı.");
        if (ops.GetArrayLength() > EnCokIslem) throw new OzlukException("dogrulama", "Tek seferde çok fazla talep işlemi.");
        if (ops.GetArrayLength() == 0) return new { harita = Array.Empty<int[]>() };
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_talep_yaz", cn) { CommandType = System.Data.CommandType.StoredProcedure, CommandTimeout = 120 };
            c.Parameters.AddWithValue("@ops", ops.GetRawText());
            await using var r = await c.ExecuteReaderAsync();
            var l = new List<int[]>();
            while (await r.ReadAsync()) l.Add(new[] { r.GetInt32(0), r.GetInt32(1) });
            return new { harita = l };
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }
}
