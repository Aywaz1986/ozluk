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
        50002 or 50003 => new OzlukException("dogrulama", e.Message),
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
        var ben = await BenOkuAsync(cn);
        // Dilim 14a: kayıtsız hesap ya da personel rolü: kullanıcı adı eşleşmesini sunucuda yenile (yöneticinin tanımladığı hesaplara dokunmaz)
        if (EslestirGerekir(ben))
        {
            try
            {
                await using var es = new SqlCommand("dbo.sp_personel_eslestir", cn) { CommandType = System.Data.CommandType.StoredProcedure };
                await es.ExecuteNonQueryAsync();
                ben = await BenOkuAsync(cn);
            }
            catch (SqlException e) when (e.Number == 2812) { /* şema 017'den eski: eşleştirme yok */ }
        }
        return ben;
    });

    private static async Task<Dictionary<string, object?>> BenOkuAsync(SqlConnection cn)
    {
        await using var cmd = new SqlCommand("dbo.sp_ben", cn) { CommandType = System.Data.CommandType.StoredProcedure };
        await using var r = await cmd.ExecuteReaderAsync();
        await r.ReadAsync();
        return Satir(r);
    }

    /// <summary>Kayıtlı değilse ya da rolü "personel" ise eşleştirme yordamı çağrılır.</summary>
    public static bool EslestirGerekir(IReadOnlyDictionary<string, object?> ben)
    {
        var kayitli = ben.TryGetValue("kayitli", out var k) && k is true;
        var rol = ben.TryGetValue("rol", out var r) ? r as string : null;
        return !kayitli || rol == "personel";
    }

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

    public Task<List<Dictionary<string, object?>>> KullaniciRozetAsync() => Sarmala(async () =>
    {
        await using var cn = await _sql.OpenAsync();
        await using var cmd = new SqlCommand("dbo.sp_kullanici_rozet", cn) { CommandType = System.Data.CommandType.StoredProcedure };
        await using var r = await cmd.ExecuteReaderAsync();
        var l = new List<Dictionary<string, object?>>();
        while (await r.ReadAsync()) l.Add(Satir(r));
        return l;
    });

    /// <summary>Kullanıcı ekle/güncelle (en çok 200). Yetki, kapsam ve "son yönetici" denetimi sp_kullanici_yaz'da.</summary>
    public Task<int> KullaniciYazAsync(System.Text.Json.JsonElement ops) => Sarmala(async () =>
    {
        if (ops.ValueKind != System.Text.Json.JsonValueKind.Array) throw new OzlukException("dogrulama", "İşlem listesi dizi olmalı.");
        if (ops.GetArrayLength() is 0 or > 200) throw new OzlukException("dogrulama", "Tek seferde 1–200 kullanıcı işlenebilir.");
        foreach (var o in ops.EnumerateArray())
        {
            if (o.ValueKind != System.Text.Json.JsonValueKind.Object) throw new OzlukException("dogrulama", "Geçersiz kullanıcı kaydı.");
            var rol = o.TryGetProperty("rol", out var r) && r.ValueKind == System.Text.Json.JsonValueKind.String ? r.GetString() : null;
            if (!Yetki.Gecerli(rol)) throw new OzlukException("dogrulama", "Geçersiz rol.");
            if (o.TryGetProperty("yetkiler", out var y) && y.ValueKind == System.Text.Json.JsonValueKind.Array)
                foreach (var e in y.EnumerateArray())
                {
                    var kod = e.TryGetProperty("kod", out var k) && k.ValueKind == System.Text.Json.JsonValueKind.String ? k.GetString() : null;
                    if (!Yetki.KodGecerli(kod)) throw new OzlukException("dogrulama", $"Bilinmeyen yetki kodu: {kod}");
                }
        }
        await using var cn = await _sql.OpenAsync();
        await using var cmd = new SqlCommand("dbo.sp_kullanici_yaz", cn) { CommandType = System.Data.CommandType.StoredProcedure };
        cmd.Parameters.AddWithValue("@ops", ops.GetRawText());
        return Convert.ToInt32(await cmd.ExecuteScalarAsync());
    });

    /// <summary>Kullanıcıyı listeden kaldırır (satır + özel yetkiler); yetki/son yönetici denetimi sp_kullanici_kaldir'da.</summary>
    public Task<int> KullaniciKaldirAsync(string hesap) => Sarmala(async () =>
    {
        if (string.IsNullOrWhiteSpace(hesap) || hesap.Length > 256) throw new OzlukException("dogrulama", "Hesap boş olamaz.");
        await using var cn = await _sql.OpenAsync();
        await using var cmd = new SqlCommand("dbo.sp_kullanici_kaldir", cn) { CommandType = System.Data.CommandType.StoredProcedure };
        cmd.Parameters.AddWithValue("@hesap", hesap);
        return Convert.ToInt32(await cmd.ExecuteScalarAsync());
    });

    /// <summary>Asgari sürüm ekranı için: veritabanındaki asgari sürüm, çalışan sürüm ve şema sürümü.</summary>
    public async Task<object> AsgariSurumOkuAsync()
    {
        var b = await SurumBilgiAsync();
        return new { asgari = b.Asgari, uygulama = AppInfo.Version, sema = b.Sema };
    }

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
