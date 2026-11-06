using System.Text.Json;
using Microsoft.Data.SqlClient;

namespace OzlukDemo;

/// <summary>Personel yazma: ekleme, güncelleme, silme. İyimser kilit (rowversion), değişiklik geçmişi ve günlük sunucuda yazılır.
/// Yetki ve kapsam satır düzeyi güvenlikle sınırlanır; ihlal SQL hatası olarak döner.</summary>
public class YazmaService
{
    private static readonly HashSet<string> Tarihler = new()
        { "dogum_tarihi", "pasaport_gs", "msb_st", "ise_baslama_tarihi", "bolume_baslama_tarihi", "ayrilis_tarihi" };
    private static readonly HashSet<string> Tamsayilar = new() { "cocuk_sayisi", "org_id" };

    private readonly SqlService _sql;
    public YazmaService(SqlService sql) { _sql = sql; }

    public static bool GecerliKolon(string k) => k != "id" && Array.IndexOf(PersonelService.Kolonlar, k) >= 0;
    private static async Task EkYenile(SqlConnection cn) => await PersonelService.EkYenileAsync(cn);

    /// <summary>JSON değerini kolon türüne çevirir: boş metin NULL olur; tarih yyyy-MM-dd; tamsayı.</summary>
    public static object? Cevir(string kolon, JsonElement v)
    {
        if (v.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined) return null;
        var metin = v.ValueKind == JsonValueKind.String ? v.GetString() ?? "" : v.GetRawText();
        if (v.ValueKind == JsonValueKind.True) metin = "1";
        if (v.ValueKind == JsonValueKind.False) metin = "0";
        metin = metin.Trim();
        if (metin.Length == 0) return null;
        if (Tarihler.Contains(kolon))
        {
            if (!DateTime.TryParseExact(metin, "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture,
                    System.Globalization.DateTimeStyles.None, out var d))
                throw new OzlukException("dogrulama", $"{kolon}: geçersiz tarih ({metin}).");
            return d;
        }
        if (Tamsayilar.Contains(kolon))
        {
            if (!int.TryParse(metin, out var n)) throw new OzlukException("dogrulama", $"{kolon}: sayı bekleniyor ({metin}).");
            return n;
        }
        return metin;
    }

    /// <summary>NULL ile boş metni eşit sayar (arayüzle aynı kural).</summary>
    public static bool Esit(object? a, object? b) => (Metin(a)) == (Metin(b));

    public static string Metin(object? v) => v switch
    {
        null or DBNull => "",
        DateTime d => d.ToString("yyyy-MM-dd"),
        _ => Convert.ToString(v, System.Globalization.CultureInfo.InvariantCulture)?.Trim() ?? "",
    };

    public static OzlukException? SqlHata(SqlException e) => e.Number switch
    {
        2627 or 2601 => new OzlukException("dogrulama", "Bu sicil no veya TC kimlik no başka bir kayıtta zaten var."),
        33504 => new OzlukException("yetki", "Bu işlem için yetkiniz yok veya kayıt kapsamınızın dışında."),
        547 => new OzlukException("dogrulama", "Kayıt başka verilere bağlı olduğu için işlem yapılamadı."),
        _ => KimlikService.Cevir(e),
    };

    private static (Dictionary<string, object?> deger, Dictionary<string, string> etiket) Oku(JsonElement alanlar)
    {
        var d = new Dictionary<string, object?>();
        var e = new Dictionary<string, string>();
        if (alanlar.ValueKind != JsonValueKind.Object) throw new OzlukException("dogrulama", "alanlar eksik.");
        foreach (var p in alanlar.EnumerateObject())
        {
            if (!GecerliKolon(p.Name)) throw new OzlukException("dogrulama", "Geçersiz alan: " + p.Name);
            d[p.Name] = Cevir(p.Name, p.Value.TryGetProperty("v", out var v) ? v : default);
            e[p.Name] = p.Value.TryGetProperty("l", out var l) && l.ValueKind == JsonValueKind.String ? l.GetString() ?? p.Name : p.Name;
        }
        return (d, e);
    }

    private static void Ekle(SqlCommand c, string ad, object? v) => c.Parameters.AddWithValue(ad, v ?? DBNull.Value);

    private static async Task Gunluk(SqlConnection cn, SqlTransaction tx, string tur, string aciklama, int? id)
    {
        await using var c = new SqlCommand(
            "INSERT dbo.islem_log(islem_turu, aciklama, ilgili_kayit_id) VALUES (@t, @a, @i)", cn, tx);
        Ekle(c, "@t", tur); Ekle(c, "@a", aciklama); Ekle(c, "@i", id);
        await c.ExecuteNonQueryAsync();
    }

    private static async Task Gecmis(SqlConnection cn, SqlTransaction tx, int id, string? sicil, string? ad,
        string islem, string alan, string? eski, string? yeni, string? sebep)
    {
        await using var c = new SqlCommand(
            "INSERT dbo.personel_degisiklik(personel_id, sicil_no, adi_soyadi, islem, alan, eski_deger, yeni_deger, sebep) " +
            "VALUES (@p, @s, @a, @i, @al, @e, @y, @se)", cn, tx);
        Ekle(c, "@p", id); Ekle(c, "@s", sicil); Ekle(c, "@a", ad); Ekle(c, "@i", islem);
        Ekle(c, "@al", alan); Ekle(c, "@e", eski); Ekle(c, "@y", yeni); Ekle(c, "@se", sebep);
        await c.ExecuteNonQueryAsync();
    }

    /// <summary>Yeni kayıt; dönüş: sunucudaki kimlik ve satır sürümü.</summary>
    public async Task<object> EkleAsync(JsonElement alanlar, string? fotoB64 = null)
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await EkYenile(cn);
            var (d, _) = Oku(alanlar);
            if (Metin(d.GetValueOrDefault("sicil_no")) == "" || Metin(d.GetValueOrDefault("adi_soyadi")) == "")
                throw new OzlukException("dogrulama", "Sicil no ve ad soyad zorunludur.");
            await using var tx = (SqlTransaction)await cn.BeginTransactionAsync();
            var kol = d.Keys.ToList();
            var foto = string.IsNullOrEmpty(fotoB64) ? null : Convert.FromBase64String(fotoB64);
            var kolSql = string.Join(", ", kol) + (foto is null ? "" : ", foto");
            var degSql = string.Join(", ", kol.Select((_, i) => "@p" + i)) + (foto is null ? "" : ", @foto");
            await using var c = new SqlCommand(
                $"INSERT dbo.personeller ({kolSql}) OUTPUT inserted.id, {PersonelService.RvHex("inserted.rv")} VALUES ({degSql})", cn, tx);
            for (var i = 0; i < kol.Count; i++) Ekle(c, "@p" + i, d[kol[i]]);
            if (foto is not null) c.Parameters.Add("@foto", System.Data.SqlDbType.VarBinary, -1).Value = foto;
            int id; string rv;
            await using (var r = await c.ExecuteReaderAsync()) { await r.ReadAsync(); id = r.GetInt32(0); rv = r.GetString(1); }
            var sicil = Metin(d["sicil_no"]); var ad = Metin(d["adi_soyadi"]);
            await Gecmis(cn, tx, id, sicil, ad, "ekleme", "(kayıt oluşturuldu)", null, null, null);
            await Gunluk(cn, tx, "Personel ekleme", $"{sicil} {ad}", id);
            await tx.CommitAsync();
            return new { id, rv };
        }
        catch (SqlException e) when (SqlHata(e) is { } oe) { throw oe; }
    }


    public const int EnCokTopluEkle = 200;

    /// <summary>İçe aktarma: birden çok yeni kayıt tek işlemde (biri hatalıysa hiçbiri yazılmaz). Her kayıt: {alanlar, foto?}. Dönüş: sırayla {id, rv}.</summary>
    public async Task<object> EkleTopluAsync(JsonElement kayitlar)
    {
        if (kayitlar.ValueKind != JsonValueKind.Array) throw new OzlukException("dogrulama", "kayitlar dizi olmalı.");
        if (kayitlar.GetArrayLength() > EnCokTopluEkle) throw new OzlukException("dogrulama", $"Tek seferde en çok {EnCokTopluEkle} kayıt.");
        var sonuc = new List<object>();
        if (kayitlar.GetArrayLength() == 0) return new { sonuc };
        var no = 0; string kimlik = "";
        try
        {
            await using var cn = await _sql.OpenAsync();
            await EkYenile(cn);
            await using var tx = (SqlTransaction)await cn.BeginTransactionAsync();
            foreach (var k in kayitlar.EnumerateArray())
            {
                no++;
                var (d, _) = Oku(k.GetProperty("alanlar"));
                kimlik = $"{Metin(d.GetValueOrDefault("sicil_no"))} {Metin(d.GetValueOrDefault("adi_soyadi"))}".Trim();
                if (Metin(d.GetValueOrDefault("sicil_no")) == "" || Metin(d.GetValueOrDefault("adi_soyadi")) == "")
                    throw new OzlukException("dogrulama", $"Kayıt {no}: sicil no ve ad soyad zorunludur.");
                var fotoB64 = k.TryGetProperty("foto", out var fv) && fv.ValueKind == JsonValueKind.String ? fv.GetString() : null;
                var foto = string.IsNullOrEmpty(fotoB64) ? null : Convert.FromBase64String(fotoB64);
                var kol = d.Keys.ToList();
                var kolSql = string.Join(", ", kol) + (foto is null ? "" : ", foto");
                var degSql = string.Join(", ", kol.Select((_, i) => "@p" + i)) + (foto is null ? "" : ", @foto");
                await using var c = new SqlCommand(
                    $"INSERT dbo.personeller ({kolSql}) OUTPUT inserted.id, {PersonelService.RvHex("inserted.rv")} VALUES ({degSql})", cn, tx);
                for (var i = 0; i < kol.Count; i++) Ekle(c, "@p" + i, d[kol[i]]);
                if (foto is not null) c.Parameters.Add("@foto", System.Data.SqlDbType.VarBinary, -1).Value = foto;
                int id; string rv;
                await using (var r = await c.ExecuteReaderAsync()) { await r.ReadAsync(); id = r.GetInt32(0); rv = r.GetString(1); }
                await Gecmis(cn, tx, id, Metin(d["sicil_no"]), Metin(d["adi_soyadi"]), "ekleme (içe aktarma)", "(kayıt oluşturuldu)", null, null, null);
                sonuc.Add(new { id, rv });
            }
            await Gunluk(cn, tx, "İçe aktarma (parça)", $"{sonuc.Count} yeni kayıt", null);
            await tx.CommitAsync();
            return new { sonuc };
        }
        catch (FormatException) { throw new OzlukException("dogrulama", $"Kayıt {no} ({kimlik}): fotoğraf verisi bozuk."); }
        catch (SqlException e) when (SqlHata(e) is { } oe)
        {
            throw new OzlukException(oe.Code, $"Kayıt {no} ({kimlik}): {oe.Message}");
        }
    }

    /// <summary>İstemci kaynaklı günlük kaydı (dışa aktarma, içe aktarma özeti gibi sunucunun görmediği işlemler). Yalnızca beyaz listedeki türler.</summary>
    public static readonly string[] IzinliGunlukTurleri = { "Dışa aktarma", "İçe aktarma", "Mükerrer", "Birleştirme", "Erişim", "Bilgi talebi" };

    public async Task GunlukYazAsync(string tur, string aciklama, int? ilgili)
    {
        if (Array.IndexOf(IzinliGunlukTurleri, tur) < 0) throw new OzlukException("dogrulama", "Bu günlük türü istemciden yazılamaz.");
        if (aciklama.Length > 4000) aciklama = aciklama[..4000];
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("INSERT dbo.islem_log(islem_turu, aciklama, ilgili_kayit_id) VALUES (@t, @a, @i)", cn);
            Ekle(c, "@t", tur); Ekle(c, "@a", aciklama); Ekle(c, "@i", ilgili);
            await c.ExecuteNonQueryAsync();
        }
        catch (SqlException e) when (SqlHata(e) is { } oe) { throw oe; }
    }

    /// <summary>Toplu işlem tek işlemde: güncelleme (t=u) ve silme (t=d). Satır sürümü uyuşmazsa hepsi geri alınır ("cakisma").</summary>
    public async Task<object> YazAsync(JsonElement ops, string etiket)
    {
        if (ops.ValueKind != JsonValueKind.Array) throw new OzlukException("dogrulama", "ops eksik.");
        var sonuc = new List<object>();
        int g = 0, s = 0;
        try
        {
            await using var cn = await _sql.OpenAsync();
            await EkYenile(cn);
            var kols = PersonelService.Kolonlar;
            await using var tx = (SqlTransaction)await cn.BeginTransactionAsync();
            foreach (var op in ops.EnumerateArray())
            {
                var t = op.GetProperty("t").GetString();
                var id = op.GetProperty("id").GetInt32();
                var rv = SqlService.RvBytes(op.GetProperty("rv").GetString() ?? "");
                var islem = op.TryGetProperty("islem", out var iv) && iv.ValueKind == JsonValueKind.String ? iv.GetString()! : (t == "d" ? "silme" : "güncelleme");
                var sebep = op.TryGetProperty("sebep", out var sv) && sv.ValueKind == JsonValueKind.String ? sv.GetString() : null;

                Dictionary<string, object?> eski = new();
                string eskiRv;
                await using (var q = new SqlCommand(
                    $"SELECT {string.Join(", ", kols)}, {PersonelService.RvHex("rv")} FROM dbo.personeller WITH (UPDLOCK, ROWLOCK) WHERE id = @id", cn, tx))
                {
                    q.Parameters.AddWithValue("@id", id);
                    await using var r = await q.ExecuteReaderAsync();
                    if (!await r.ReadAsync())
                        throw new OzlukException("cakisma", $"Kayıt bulunamadı veya kapsamınız dışında (id {id}); başka biri silmiş olabilir.");
                    for (var i = 0; i < kols.Length; i++) eski[kols[i]] = r.IsDBNull(i) ? null : r.GetValue(i);
                    eskiRv = r.GetString(kols.Length);
                }
                if (!string.Equals(eskiRv, Convert.ToHexString(rv), StringComparison.OrdinalIgnoreCase))
                    throw new OzlukException("cakisma", $"{Metin(eski["sicil_no"])} {Metin(eski["adi_soyadi"])} kaydı başka biri tarafından değiştirilmiş. Liste yenilendi; işleminizi tekrarlayın.");

                var sicil = Metin(eski["sicil_no"]); var ad = Metin(eski["adi_soyadi"]);
                if (t == "d")
                {
                    await using (var dc = new SqlCommand("DELETE dbo.personeller WHERE id = @id AND rv = @rv", cn, tx))
                    {
                        dc.Parameters.AddWithValue("@id", id);
                        dc.Parameters.Add("@rv", System.Data.SqlDbType.Binary, 8).Value = rv;
                        if (await dc.ExecuteNonQueryAsync() != 1) throw new OzlukException("yetki", "Silme yetkiniz yok veya kayıt değişti.");
                    }
                    var json = JsonSerializer.Serialize(eski.ToDictionary(k => k.Key, k => Metin(k.Value)));
                    await Gecmis(cn, tx, id, sicil, ad, "silme", "(kayıt silindi)", json, null, sebep);
                    await Gunluk(cn, tx, "Personel silme", $"{sicil} {ad}", id);
                    s++;
                    continue;
                }
                if (t != "u") throw new OzlukException("dogrulama", "Bilinmeyen işlem türü.");
                var (yeni, etk) = Oku(op.GetProperty("alanlar"));
                var degisen = yeni.Where(k => !Esit(k.Value, eski[k.Key])).Select(k => k.Key).ToList();
                var fotoDegis = op.TryGetProperty("fotoDegis", out var fd) && fd.ValueKind == JsonValueKind.True;
                byte[]? foto = fotoDegis && op.TryGetProperty("foto", out var fv) && fv.ValueKind == JsonValueKind.String
                    ? Convert.FromBase64String(fv.GetString()!) : null;
                if (degisen.Count == 0 && !fotoDegis) { sonuc.Add(new { id, rv = eskiRv }); continue; }
                if (degisen.Contains("sicil_no") && Metin(yeni["sicil_no"]) == "" || degisen.Contains("adi_soyadi") && Metin(yeni["adi_soyadi"]) == "")
                    throw new OzlukException("dogrulama", "Sicil no ve ad soyad boş olamaz.");
                await using (var uc = new SqlCommand(
                    $"UPDATE dbo.personeller SET {string.Join(", ", degisen.Select((k, i) => $"{k} = @p{i}").Concat(fotoDegis ? new[] { "foto = @foto" } : Array.Empty<string>()))} WHERE id = @id AND rv = @rv", cn, tx))
                {
                    for (var i = 0; i < degisen.Count; i++) Ekle(uc, "@p" + i, yeni[degisen[i]]);
                    if (fotoDegis) uc.Parameters.Add("@foto", System.Data.SqlDbType.VarBinary, -1).Value = (object?)foto ?? DBNull.Value;
                    uc.Parameters.AddWithValue("@id", id);
                    uc.Parameters.Add("@rv", System.Data.SqlDbType.Binary, 8).Value = rv;
                    if (await uc.ExecuteNonQueryAsync() != 1) throw new OzlukException("cakisma", "Kayıt güncellenemedi (değişmiş olabilir).");
                }
                foreach (var k in degisen)
                    await Gecmis(cn, tx, id, Metin(yeni.GetValueOrDefault("sicil_no") ?? eski["sicil_no"]), Metin(yeni.GetValueOrDefault("adi_soyadi") ?? eski["adi_soyadi"]),
                        islem, etk[k], Metin(eski[k]), Metin(yeni[k]), sebep);
                if (fotoDegis)
                    await Gecmis(cn, tx, id, sicil, ad, islem, "Fotoğraf", null, foto is null ? "(kaldırıldı)" : "(yeni fotoğraf)", sebep);
                await Gunluk(cn, tx, "Personel güncelleme", $"{sicil} {ad} — {degisen.Count + (fotoDegis ? 1 : 0)} değişiklik", id);
                await using var nr = new SqlCommand($"SELECT {PersonelService.RvHex("rv")} FROM dbo.personeller WHERE id = @id", cn, tx);
                nr.Parameters.AddWithValue("@id", id);
                sonuc.Add(new { id, rv = (string)(await nr.ExecuteScalarAsync())! });
                g++;
            }
            if (ops.GetArrayLength() > 1)
                await Gunluk(cn, tx, string.IsNullOrWhiteSpace(etiket) ? "Toplu işlem" : etiket, $"{g} güncelleme, {s} silme", null);
            await tx.CommitAsync();
            return new { sonuc, guncellenen = g, silinen = s };
        }
        catch (SqlException e) when (SqlHata(e) is { } oe) { throw oe; }
    }

    /// <summary>Yerel geçmiş tablosunu doldurmak için, yetkili geçmiş satırları (id sırasıyla).</summary>
    public async Task<object> GecmisAsync(long sonId, int adet)
    {
        try
        {
            await using var cn = await _sql.OpenAsync();
            await using var c = new SqlCommand("dbo.sp_gecmis", cn) { CommandType = System.Data.CommandType.StoredProcedure };
            c.Parameters.AddWithValue("@son", sonId);
            c.Parameters.AddWithValue("@adet", adet);
            await using var r = await c.ExecuteReaderAsync();
            var satirlar = new List<object?[]>();
            long son = sonId;
            while (await r.ReadAsync())
            {
                var s = new object?[r.FieldCount];
                for (var i = 0; i < s.Length; i++) s[i] = r.IsDBNull(i) ? null : r.GetValue(i);
                son = Convert.ToInt64(s[0]);
                satirlar.Add(s);
            }
            return new { satirlar, son, bitti = satirlar.Count < (adet is < 1 or > 5000 ? 2000 : adet) };
        }
        catch (SqlException e) when (SqlHata(e) is { } oe) { throw oe; }
    }
}
