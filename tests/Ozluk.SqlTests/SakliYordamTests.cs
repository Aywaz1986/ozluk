using Microsoft.Data.SqlClient;
using Xunit;

namespace Ozluk.SqlTests;

/// <summary>Harmanlama çakışması yalnızca değil, saklı yordamların işlevsel doğruluğu da sınanır (gerçek SQL Server 2019).</summary>
[Collection("sql")]
public class SakliYordamTests
{
    private readonly SqlFixture _f;
    public SakliYordamTests(SqlFixture f) { _f = f; }

    private static readonly byte[] Png = Convert.FromBase64String(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==");

    private async Task<int> PersonelAsync(string sicil, string ad)
    {
        var org = await _f.SkalerAsync("SELECT TOP 1 id FROM dbo.organizasyon");
        if (org is null)
            org = await _f.SkalerAsync("INSERT dbo.organizasyon(ad) OUTPUT INSERTED.id VALUES (N'Test Birimi')");
        return (int)(await _f.SkalerAsync(
            "INSERT dbo.personeller(sicil_no, adi_soyadi, org_id) OUTPUT INSERTED.id VALUES (@s, @a, @o)",
            ("@s", sicil), ("@a", ad), ("@o", org)))!;
    }

    [SqlFact]
    public async Task Temiz_kurulum_ve_tekrar_calistirma_degisiklik_yapmaz()
    {
        var d = await _f.Migrator.DurumAsync();
        var j = System.Text.Json.JsonSerializer.Serialize(d);
        Assert.Contains("\"harmanUygun\":true", j);
        Assert.Contains("\"bekleyen\":[]", j);
        var tekrar = System.Text.Json.JsonSerializer.Serialize(await _f.Migrator.UygulaAsync(false));
        Assert.Contains("\"uygulananlar\":[]", tekrar);
    }

    [SqlFact]
    public async Task Sunucu_tempdb_harmanlamasi_veritabanindan_farklidir()
    {
        // Harmanlama hatalarını yakalayabilmenin ön koşulu: konteyner varsayılanı (SQL_Latin1_General...) ≠ Turkish_CI_AS
        var db = (string)(await _f.SkalerAsync("SELECT CAST(DATABASEPROPERTYEX(DB_NAME(), 'Collation') AS NVARCHAR(128))"))!;
        var td = (string)(await _f.SkalerAsync("SELECT CAST(DATABASEPROPERTYEX(N'tempdb', 'Collation') AS NVARCHAR(128))"))!;
        Assert.StartsWith("Turkish_", db);
        Assert.NotEqual(db, td);
    }

    [SqlFact]
    public async Task Belge_ekle_adlandir_veri_ve_sil()
    {
        var pid = await PersonelAsync("T001", "İŞÇİ ığdır Şahin");
        await using (var cn = await _f.OpenAsync())
        await using (var cmd = new SqlCommand("EXEC dbo.sp_belge_ekle @pid, N'Vesikalık', N'Vesikalık', N'eski ad.png', N'image/png', @b, @v", cn))
        {
            cmd.Parameters.AddWithValue("@pid", pid); cmd.Parameters.AddWithValue("@b", Png.Length);
            cmd.Parameters.Add("@v", System.Data.SqlDbType.VarBinary, -1).Value = Png;
            await cmd.ExecuteNonQueryAsync();
        }
        var id = (int)(await _f.SkalerAsync("SELECT id FROM dbo.belgeler WHERE personel_id = @p", ("@p", pid)))!;

        var ops = $"[{{\"id\":{id},\"ad\":\"T001 - Vesikalık - İŞÇİ ığdır.png\"}}]";
        var degisen = await _f.SkalerAsync("EXEC dbo.sp_belge_adlandir @o", ("@o", ops));
        Assert.Equal(1, Convert.ToInt32(degisen));
        Assert.Equal("T001 - Vesikalık - İŞÇİ ığdır.png",
            await _f.SkalerAsync("SELECT dosya_adi FROM dbo.belgeler WHERE id = @i", ("@i", id)));
        // Aynı ad tekrar gönderilirse değişen = 0 ("<>" karşılaştırması harmanlama çakışması burada patlardı)
        Assert.Equal(0, Convert.ToInt32(await _f.SkalerAsync("EXEC dbo.sp_belge_adlandir @o", ("@o", ops))));

        var gecersiz = await Assert.ThrowsAsync<SqlException>(() =>
            _f.SkalerAsync("EXEC dbo.sp_belge_adlandir @o", ("@o", $"[{{\"id\":{id},\"ad\":\"a/b.png\"}}]")));
        Assert.Equal(50002, gecersiz.Number);

        await _f.SorguAsync("EXEC dbo.sp_belge_veri @i", ("@i", id));
        await _f.SorguAsync("EXEC dbo.sp_belge_sil @i", ("@i", id));
        Assert.Equal(0, Convert.ToInt32(await _f.SkalerAsync("SELECT COUNT(*) FROM dbo.belgeler WHERE id = @i", ("@i", id))));
    }

    [SqlFact]
    public async Task Belge_ekle_gecersiz_mime_ve_bos_veri_reddedilir()
    {
        var pid = await PersonelAsync("T002", "Test Kişi");
        foreach (var (mime, veri) in new[] { ("text/html", Png), ("image/png", Array.Empty<byte>()) })
        {
            await using var cn = await _f.OpenAsync();
            await using var cmd = new SqlCommand("EXEC dbo.sp_belge_ekle @pid, N'x', N'x', N'x', @m, 1, @v", cn);
            cmd.Parameters.AddWithValue("@pid", pid); cmd.Parameters.AddWithValue("@m", mime);
            cmd.Parameters.Add("@v", System.Data.SqlDbType.VarBinary, -1).Value = veri;
            var e = await Assert.ThrowsAsync<SqlException>(() => cmd.ExecuteNonQueryAsync());
            Assert.Equal(50002, e.Number);
        }
    }

    [SqlFact]
    public async Task Kullanici_yaz_liste_ve_kaldir()
    {
        var ops = "[{\"hesap\":\"TEST\\\\ayşe\",\"ad\":\"Ayşe Yılmaz\",\"rol\":\"ik\",\"kapsam_org_id\":null,\"aktif\":true}]";
        await _f.SorguAsync("EXEC dbo.sp_kullanici_yaz @o", ("@o", ops));
        Assert.Equal(1, Convert.ToInt32(await _f.SkalerAsync("SELECT COUNT(*) FROM dbo.kullanicilar WHERE hesap = N'TEST\\ayşe'")));
        var liste = await _f.SorguAsync("EXEC dbo.sp_kullanici_liste");
        Assert.Contains(liste, r => Equals(r["hesap"], "TEST\\ayşe"));
        await _f.SorguAsync("EXEC dbo.sp_kullanici_kaldir @h", ("@h", "TEST\\ayşe"));
        Assert.Equal(0, Convert.ToInt32(await _f.SkalerAsync("SELECT COUNT(*) FROM dbo.kullanicilar WHERE hesap = N'TEST\\ayşe'")));
        var e = await Assert.ThrowsAsync<SqlException>(() => _f.SorguAsync("EXEC dbo.sp_kullanici_yaz @o", ("@o", "[{\"hesap\":\"X\",\"rol\":\"yok\"}]")));
        Assert.Equal(50002, e.Number);
    }

    [SqlFact]
    public async Task Ayar_yaz_ve_liste_kurum_ve_kisisel()
    {
        await _f.SorguAsync("EXEC dbo.sp_ayar_yaz @k, @d, 0", ("@k", "test_kurum"), ("@d", "Çağrı ışığı"));
        await _f.SorguAsync("EXEC dbo.sp_ayar_yaz @k, @d, 1", ("@k", "test_kisisel"), ("@d", "ğüşiöç"));
        var l = await _f.SorguAsync("EXEC dbo.sp_ayar_liste");
        Assert.NotEmpty(l);
        Assert.Contains(l, r => r.Values.Any(v => Equals(v, "Çağrı ışığı")));
        Assert.Contains(l, r => r.Values.Any(v => Equals(v, "ğüşiöç")));
    }

    [SqlFact]
    public async Task Organizasyon_yaz_ve_alan_yaz()
    {
        await _f.SorguAsync("EXEC dbo.sp_org_yaz @o", ("@o", "[{\"t\":\"a\",\"tmp\":1,\"ad\":\"Şube İzmir\",\"ust\":null,\"sira\":1}]"));
        Assert.Equal(1, Convert.ToInt32(await _f.SkalerAsync("SELECT COUNT(*) FROM dbo.organizasyon WHERE ad = N'Şube İzmir'")));
        await _f.SorguAsync("EXEC dbo.sp_alan_yaz @o", ("@o", "[{\"t\":\"a\",\"etiket\":\"Ehliyet sınıfı\",\"tur\":\"text\",\"sekme\":1,\"aktif\":1,\"sira\":1}]"));
        Assert.Equal(1, Convert.ToInt32(await _f.SkalerAsync("SELECT COUNT(*) FROM dbo.alan_tanimlari WHERE etiket = N'Ehliyet sınıfı'")));
    }

    [SqlFact]
    public async Task Log_ve_gecmis_okunur_ve_ben_surum_calisir()
    {
        await _f.SorguAsync("INSERT dbo.islem_log(islem_turu, aciklama) VALUES (N'Test', N'Çağrı ışığı ğüşiöç')");
        var bugun = (string)(await _f.SkalerAsync("SELECT CONVERT(VARCHAR(10), SYSDATETIME(), 23)"))!;
        var log = await _f.SorguAsync("EXEC dbo.sp_log_liste @b, @e, 0, 100", ("@b", bugun), ("@e", bugun));
        Assert.NotEmpty(log);
        await _f.SorguAsync("EXEC dbo.sp_gecmis 0, 100");
        Assert.NotEmpty(await _f.SorguAsync("EXEC dbo.sp_ben"));
        await _f.SorguAsync("EXEC dbo.sp_surum_bilgi");
    }

    [SqlFact]
    public async Task Degisiklik_gonder_yalnizca_personel_hesabindan()
    {
        var e = await Assert.ThrowsAsync<SqlException>(() =>
            _f.SorguAsync("EXEC dbo.sp_degisiklik_gonder @l", ("@l", "[{\"alan\":\"gsm_no\",\"deger\":\"1\",\"eski\":\"2\"}]")));
        Assert.Equal(50001, e.Number);
    }

    [SqlFact]
    public async Task Sunucu_denetimi_hata_vermez_ve_tempdb_farkini_bildirir()
    {
        var sonuc = System.Text.Json.JsonSerializer.Serialize(await OzlukDemo.SunucuDenetimi.CalistirAsync(new OzlukDemo.SqlService(
            new OzlukDemo.ConnInfo(_f.Server, _f.Db, false, _f.User, _f.Password, false, true))));
        Assert.DoesNotContain("\"durum\":\"hata\"", sonuc);
        Assert.Contains("\"durum\":\"tamam\"", sonuc);
    }
}
