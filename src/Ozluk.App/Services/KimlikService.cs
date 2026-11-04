using Microsoft.Data.SqlClient;

namespace OzlukDemo;

/// <summary>Kimlik, rol ve sürüm: yalnızca sunucudaki yordamları çağırır.</summary>
public class KimlikService
{
    private readonly SqlService _sql;
    public KimlikService(SqlService sql) { _sql = sql; }

    /// <summary>Sunucu hatalarını arayüz kodlarına çevirir: 50001 yetki, 50002 doğrulama, 229/262 yetki.</summary>
    public static OzlukException? Cevir(SqlException e) => e.Number switch
    {
        50001 or 229 or 230 or 262 or 297 => new OzlukException("yetki", e.Number >= 50000 ? e.Message : "Bu işlem için SQL yetkiniz yok."),
        50002 => new OzlukException("dogrulama", e.Message),
        _ => null,
    };

    private async Task<T> Sarmala<T>(Func<Task<T>> is_)
    {
        try { return await is_(); }
        catch (SqlException e) when (Cevir(e) is { } oe) { throw oe; }
    }

    public Task<Dictionary<string, object?>> BenAsync() => Sarmala(async () =>
    {
        await using var cn = await _sql.OpenAsync();
        await using var cmd = new SqlCommand("dbo.sp_ben", cn) { CommandType = System.Data.CommandType.StoredProcedure };
        await using var r = await cmd.ExecuteReaderAsync();
        await r.ReadAsync();
        return Satir(r);
    });

    public record SurumBilgi(string? Asgari, int? Sema);

    /// <summary>Şema yoksa (yordam yok) Sema=null döner.</summary>
    public Task<SurumBilgi> SurumBilgiAsync() => Sarmala(async () =>
    {
        await using var cn = await _sql.OpenAsync();
        await using (var chk = new SqlCommand("SELECT OBJECT_ID(N'dbo.sp_surum_bilgi', N'P')", cn))
            if (await chk.ExecuteScalarAsync() is null or DBNull) return new SurumBilgi(null, null);
        await using var cmd = new SqlCommand("dbo.sp_surum_bilgi", cn) { CommandType = System.Data.CommandType.StoredProcedure };
        await using var r = await cmd.ExecuteReaderAsync();
        await r.ReadAsync();
        return new SurumBilgi(r.IsDBNull(0) ? null : r.GetString(0), r.IsDBNull(1) ? null : r.GetInt32(1));
    });

    public Task<List<Dictionary<string, object?>>> KullaniciListeAsync() => Sarmala(async () =>
    {
        await using var cn = await _sql.OpenAsync();
        await using var cmd = new SqlCommand("dbo.sp_kullanici_liste", cn) { CommandType = System.Data.CommandType.StoredProcedure };
        await using var r = await cmd.ExecuteReaderAsync();
        var l = new List<Dictionary<string, object?>>();
        while (await r.ReadAsync()) l.Add(Satir(r));
        return l;
    });

    public Task<bool> KullaniciKaydetAsync(string hesap, string? ad, string rol, int? org, bool aktif) => Sarmala(async () =>
    {
        if (!Yetki.Gecerli(rol)) throw new OzlukException("dogrulama", "Geçersiz rol.");
        await using var cn = await _sql.OpenAsync();
        await using var cmd = new SqlCommand("dbo.sp_kullanici_kaydet", cn) { CommandType = System.Data.CommandType.StoredProcedure };
        cmd.Parameters.AddWithValue("@hesap", hesap);
        cmd.Parameters.AddWithValue("@ad", (object?)ad ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@rol", rol);
        cmd.Parameters.AddWithValue("@kapsam_org_id", (object?)org ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@aktif", aktif);
        await cmd.ExecuteNonQueryAsync();
        return true;
    });

    public Task<bool> AsgariSurumAyarlaAsync(string surum) => Sarmala(async () =>
    {
        if (!Surum.TryParse(surum, out _)) throw new OzlukException("dogrulama", "Sürüm biçimi geçersiz (örn. 0.1.25).");
        if (Surum.Karsilastir(surum, AppInfo.Version) > 0)
            throw new OzlukException("dogrulama", $"Asgari sürüm çalışan sürümden ({AppInfo.Version}) büyük olamaz; kendinizi kilitlersiniz.");
        await using var cn = await _sql.OpenAsync();
        await using var cmd = new SqlCommand("dbo.sp_asgari_surum_ayarla", cn) { CommandType = System.Data.CommandType.StoredProcedure };
        cmd.Parameters.AddWithValue("@surum", surum.Trim());
        await cmd.ExecuteNonQueryAsync();
        return true;
    });

    /// <summary>RLS sınaması: bu kullanıcının görebildiği personel sayısı.</summary>
    public Task<int> GorunenPersonelAsync() => Sarmala(async () =>
    {
        await using var cn = await _sql.OpenAsync();
        await using var cmd = new SqlCommand("SELECT COUNT(*) FROM dbo.personeller", cn);
        return Convert.ToInt32(await cmd.ExecuteScalarAsync());
    });

    private static Dictionary<string, object?> Satir(SqlDataReader r)
    {
        var d = new Dictionary<string, object?>();
        for (var i = 0; i < r.FieldCount; i++) d[r.GetName(i)] = r.IsDBNull(i) ? null : r.GetValue(i);
        return d;
    }
}
