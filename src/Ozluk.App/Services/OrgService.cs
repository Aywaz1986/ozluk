using System.Text.Json;
using Microsoft.Data.SqlClient;

namespace OzlukDemo;

/// <summary>Organizasyon ağacı yazma. Yetki ve doğrulama sunucudaki sp_org_yaz yordamında (yalnızca tüm kurum kapsamlı yönetici).</summary>
public class OrgService
{
    public const int EnCokIslem = 5000;
    private readonly SqlService _sql;
    public OrgService(SqlService sql) { _sql = sql; }

    public static int IslemSayisi(JsonElement ops) => ops.ValueKind == JsonValueKind.Array ? ops.GetArrayLength() : -1;

    /// <summary>Dönüş: geçici kimlik -> gerçek kimlik eşlemesi.</summary>
    public async Task<object> YazAsync(JsonElement ops)
    {
        int n = IslemSayisi(ops);
        if (n < 0) throw new OzlukException("dogrulama", "İşlem listesi dizi olmalı.");
        if (n > EnCokIslem) throw new OzlukException("dogrulama", "Tek seferde çok fazla organizasyon işlemi.");
        if (n == 0) return new { harita = Array.Empty<object>() };
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_org_yaz", cn) { CommandType = System.Data.CommandType.StoredProcedure, CommandTimeout = 120 };
            c.Parameters.AddWithValue("@ops", ops.GetRawText());
            await using var r = await c.ExecuteReaderAsync();
            var l = new List<int[]>();
            while (await r.ReadAsync()) l.Add(new[] { r.GetInt32(0), r.GetInt32(1) });
            return new { harita = l };
        }
        catch (SqlException e) when (KimlikService.Cevir(e) is { } oe) { throw oe; }
    }
}
