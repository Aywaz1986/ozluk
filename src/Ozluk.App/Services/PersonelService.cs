using Microsoft.Data.SqlClient;

namespace OzlukDemo;

/// <summary>Personel okuma. Satır düzeyi güvenlik sunucuda uygulanır: kullanıcı yalnızca kapsamındaki satırları alır.</summary>
public class PersonelService
{
    /// <summary>Arayüzdeki bellek tablosunun sütunları (foto ve satır sürümü hariç). İlk sütun id olmalıdır.</summary>
    public static readonly string[] Temel =
    {
        "id", "sicil_no", "adi_soyadi", "bolum", "unvan", "dahili", "gsm_no", "tc_kimlik_no", "dogum_tarihi",
        "kan_grubu", "kronik_rahatsizlik", "pasaport_no", "pasaport_gs", "aktif_vize_drm", "medeni_durum",
        "cocuk_sayisi", "ev_adresi", "acil_durumda", "e_mail_int", "e_mail", "masraf_yeri", "ana_hesap",
        "msb_no", "msb_st", "nato_klerans", "lise", "lisans", "yuksek_lisans", "ise_baslama_tarihi",
        "bolume_baslama_tarihi", "asel_deneyimi", "kullanici_adi", "sap_ka", "internet_pc", "intranet_pc",
        "ayrilis_tarihi", "ayrilis_nedeni", "org_id",
    };

    // Özel alanlar (ek_<id>) gerçek sütundur; sunucudaki sütun listesinden okunur (her çağrıda tazelenir)
    private static readonly System.Text.RegularExpressions.Regex EkAd = new(@"^ek_\d{1,9}$", System.Text.RegularExpressions.RegexOptions.Compiled);
    private static string[] _tum = Temel;
    /// <summary>Temel sütunlar + özel alan sütunları (son okunan hâl).</summary>
    public static string[] Kolonlar => _tum;
    public static bool EkMi(string k) => EkAd.IsMatch(k);
    public static void EkAyarla(IEnumerable<string> ek) => _tum = Temel.Concat(ek.Where(EkMi).Distinct()).ToArray();
    public static async Task EkYenileAsync(SqlConnection cn, SqlTransaction? tx = null)
    {
        await using var c = new SqlCommand("SELECT name FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.personeller') AND name LIKE N'ek[_]%' ORDER BY column_id", cn, tx);
        var l = new List<string>();
        await using var r = await c.ExecuteReaderAsync();
        while (await r.ReadAsync()) l.Add(r.GetString(0));
        EkAyarla(l);
    }

    public const int EnFazlaSayfa = 2000;

    /// <summary>rowversion'ı 16 haneli hex metne çevirir. Önce binary(8)'e çevrilmelidir: rowversion üzerinde doğrudan
    /// CONVERT(varchar, rv, 2) biçim kodunu yok sayıp ham bayt karakterleri döndürür (gerçek sunucuda bulundu).</summary>
    public static string RvHex(string kolon) => $"CONVERT(varchar(16), CONVERT(binary(8), {kolon}), 2)";

    private readonly SqlService _sql;
    public PersonelService(SqlService sql) { _sql = sql; }

    public static int Sinirla(int adet) => adet < 1 ? 1000 : Math.Min(adet, EnFazlaSayfa);

    public static string SayfaSql(string[]? kolonlar = null) =>
        "SELECT TOP (@n) " + string.Join(", ", kolonlar ?? Kolonlar) + ", " + RvHex("rv") + " AS rv_hex FROM dbo.personeller WHERE id > @son ORDER BY id";

    /// <summary>SQL değerini arayüzün (SQLite) beklediği biçime çevirir: tarih yyyy-MM-dd metni, bit 0/1, NULL null.</summary>
    public static object? Deger(object? v) => v switch
    {
        null or DBNull => null,
        DateTime d => d.ToString("yyyy-MM-dd"),
        DateOnly d => d.ToString("yyyy-MM-dd"),
        bool b => b ? 1 : 0,
        _ => v,
    };

    public async Task<object> YukleAsync(int sonId, int adet)
    {
        var n = Sinirla(adet);
        try
        {
            await using var cn = await _sql.OpenAsync();
            await EkYenileAsync(cn);
            var kol = Kolonlar;
            await using var cmd = new SqlCommand(SayfaSql(kol), cn);
            cmd.Parameters.AddWithValue("@n", n);
            cmd.Parameters.AddWithValue("@son", sonId);
            await using var r = await cmd.ExecuteReaderAsync();
            var satirlar = new List<object?[]>();
            var rvler = new List<string>();
            var son = sonId;
            while (await r.ReadAsync())
            {
                var s = new object?[kol.Length];
                for (var i = 0; i < s.Length; i++) s[i] = Deger(r.GetValue(i));
                satirlar.Add(s);
                rvler.Add(r.GetString(kol.Length));
                son = Convert.ToInt32(s[0]);
            }
            return new { kolonlar = kol, satirlar, rvler, son, bitti = satirlar.Count < n };
        }
        catch (SqlException e) when (KimlikService.Cevir(e) is { } oe) { throw oe; }
    }

    public async Task<List<object?[]>> OrganizasyonAsync()
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var cmd = new SqlCommand(
                "SELECT id, ad, ust_id, sira, ana_hesap, masraf_yeri FROM dbo.organizasyon ORDER BY id", cn);
            await using var r = await cmd.ExecuteReaderAsync();
            var l = new List<object?[]>();
            while (await r.ReadAsync())
            {
                var s = new object?[6];
                for (var i = 0; i < 6; i++) s[i] = Deger(r.GetValue(i));
                l.Add(s);
            }
            return l;
        }
        catch (SqlException e) when (KimlikService.Cevir(e) is { } oe) { throw oe; }
    }

    /// <summary>Değişiklik parmak izi: görünen satır sayısı ve en yüksek satır sürümü (yenileme denetimi için).</summary>
    public async Task<object> SurumAsync()
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var cmd = new SqlCommand(
                "SELECT COUNT(*), ISNULL(MAX(CAST(rv AS bigint)), 0), " +
                "(SELECT COUNT(*) FROM dbo.organizasyon), " +
                "(SELECT ISNULL(CHECKSUM_AGG(CHECKSUM(id, ad, ust_id, sira, ana_hesap, masraf_yeri)), 0) FROM dbo.organizasyon), " +
                "(SELECT ISNULL(CHECKSUM_AGG(CHECKSUM(id, etiket, tur, secenekler, sekme, hassas, zorunlu, genis, aktif, sira)), 0) FROM dbo.alan_tanimlari) " +
                "FROM dbo.personeller", cn);
            await using var r = await cmd.ExecuteReaderAsync();
            await r.ReadAsync();
            var (sayi, rv, orgSayi, orgHash, alanHash) = (r.GetInt32(0), r.GetInt64(1), r.GetInt32(2), r.GetInt32(3), r.GetInt32(4));
            await r.DisposeAsync();
            // Şema 014 henüz uygulanmamışsa (sp_belge_imza yok: hata 2812) belge parmak izi 0 sayılır; bağlantı bozulmaz
            int belgeSayi = 0, belgeHash = 0;
            try
            {
                await using var bc = new SqlCommand("dbo.sp_belge_imza", cn) { CommandType = System.Data.CommandType.StoredProcedure };
                await using var br = await bc.ExecuteReaderAsync();
                if (await br.ReadAsync()) { belgeSayi = br.GetInt32(0); belgeHash = br.GetInt32(1); }
            }
            catch (SqlException ex) when (ex.Number == 2812) { }
            return new { sayi, enYuksekRv = rv, orgSayi, orgHash, alanHash, belgeSayi, belgeHash };
        }
        catch (SqlException e) when (KimlikService.Cevir(e) is { } oe) { throw oe; }
    }

    /// <summary>Tek fotoğraf (base64); satır kapsam dışıysa veya foto yoksa null.</summary>
    public async Task<string?> FotoAsync(int id)
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var cmd = new SqlCommand("SELECT foto FROM dbo.personeller WHERE id = @id", cn);
            cmd.Parameters.AddWithValue("@id", id);
            var v = await cmd.ExecuteScalarAsync();
            return v is byte[] b && b.Length > 0 ? Convert.ToBase64String(b) : null;
        }
        catch (SqlException e) when (KimlikService.Cevir(e) is { } oe) { throw oe; }
    }
}

