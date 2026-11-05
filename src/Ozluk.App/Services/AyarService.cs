using System.Text.RegularExpressions;
using Microsoft.Data.SqlClient;

namespace OzlukDemo;

/// <summary>Ortak ve kişisel ayarlar. Yetki sunucudaki yordamlarda denetlenir (ortak ayar yalnızca yönetici).</summary>
public class AyarService
{
    public const int EnUzunDeger = 2_000_000;
    private static readonly Regex Anahtar = new("^[a-z0-9_]{1,100}$", RegexOptions.Compiled);
    private readonly SqlService _sql;
    public AyarService(SqlService sql) { _sql = sql; }

    public static bool GecerliAnahtar(string? k) => k is not null && Anahtar.IsMatch(k);

    public async Task<List<object?[]>> ListeAsync()
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_ayar_liste", cn) { CommandType = System.Data.CommandType.StoredProcedure };
            await using var r = await c.ExecuteReaderAsync();
            var l = new List<object?[]>();
            while (await r.ReadAsync()) l.Add(new object?[] { r.GetString(0), r.IsDBNull(1) ? null : r.GetString(1), r.GetBoolean(2) });
            return l;
        }
        catch (SqlException e) when (KimlikService.Cevir(e) is { } oe) { throw oe; }
    }

    /// <summary>deger null ise silinir.</summary>
    public async Task<bool> YazAsync(string anahtar, string? deger, bool kisisel)
    {
        if (!GecerliAnahtar(anahtar)) throw new OzlukException("dogrulama", "Geçersiz ayar anahtarı.");
        if (deger is { Length: > EnUzunDeger }) throw new OzlukException("dogrulama", "Ayar değeri çok büyük.");
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_ayar_yaz", cn) { CommandType = System.Data.CommandType.StoredProcedure };
            c.Parameters.AddWithValue("@anahtar", anahtar);
            c.Parameters.AddWithValue("@deger", (object?)deger ?? DBNull.Value);
            c.Parameters.AddWithValue("@kisisel", kisisel);
            await c.ExecuteNonQueryAsync();
            return true;
        }
        catch (SqlException e) when (KimlikService.Cevir(e) is { } oe) { throw oe; }
    }
}
