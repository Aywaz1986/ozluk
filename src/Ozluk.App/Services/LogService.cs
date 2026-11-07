using System.Globalization;
using Microsoft.Data.SqlClient;

namespace OzlukDemo;

/// <summary>Sunucudaki işlem günlüğünü (islem_log) tarih aralığıyla sayfalı okur; yetki ve kapsam sp_log_liste'de.</summary>
public class LogService
{
    private readonly SqlService _sql;
    public LogService(SqlService sql) { _sql = sql; }

    public static string Tarih(string t, string ad)
    {
        if (!DateOnly.TryParseExact(t, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
            throw new OzlukException("dogrulama", $"{ad} tarihi yyyy-AA-gg biçiminde olmalı.");
        return t;
    }

    public async Task<object> ListeAsync(string bas, string bit, long son, int adet)
    {
        Tarih(bas, "Başlangıç"); Tarih(bit, "Bitiş");
        if (string.CompareOrdinal(bas, bit) > 0) throw new OzlukException("dogrulama", "Başlangıç tarihi bitişten sonra olamaz.");
        var n = adet is < 1 or > 10000 ? 5000 : adet;
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_log_liste", cn) { CommandType = System.Data.CommandType.StoredProcedure, CommandTimeout = 120 };
            c.Parameters.AddWithValue("@bas", bas);
            c.Parameters.AddWithValue("@bit", bit);
            c.Parameters.AddWithValue("@son", son);
            c.Parameters.AddWithValue("@adet", n);
            await using var r = await c.ExecuteReaderAsync();
            var l = new List<object?[]>();
            long s2 = son;
            while (await r.ReadAsync())
            {
                var s = new object?[6];
                for (var i = 0; i < 6; i++) s[i] = r.IsDBNull(i) ? null : r.GetValue(i);
                s2 = Convert.ToInt64(s[0]);
                l.Add(s);
            }
            return new { satirlar = l, son = s2, bitti = l.Count < n };
        }
        catch (SqlException e) when (YazmaService.SqlHata(e) is { } oe) { throw oe; }
    }
}
