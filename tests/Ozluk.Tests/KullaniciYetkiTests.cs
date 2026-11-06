using System.Text.Json;
using System.Text.RegularExpressions;
using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class KullaniciYetkiTests
{
    private static string Betik() => Migrator.Scripts().Single(x => x.Surum == 10).Metin;

    [Fact]
    public async Task Yaz_dizi_rol_ve_kod_dogrular()
    {
        var k = new KimlikService(null!);
        var e = await Assert.ThrowsAsync<OzlukException>(() => k.KullaniciYazAsync(JsonDocument.Parse("{}").RootElement));
        Assert.Equal("dogrulama", e.Code);
        e = await Assert.ThrowsAsync<OzlukException>(() => k.KullaniciYazAsync(JsonDocument.Parse("[]").RootElement));
        Assert.Equal("dogrulama", e.Code);
        e = await Assert.ThrowsAsync<OzlukException>(() => k.KullaniciYazAsync(JsonDocument.Parse("[{\"hesap\":\"A\\\\b\",\"rol\":\"admin\"}]").RootElement));
        Assert.Equal("dogrulama", e.Code);
        e = await Assert.ThrowsAsync<OzlukException>(() => k.KullaniciYazAsync(JsonDocument.Parse("[{\"hesap\":\"A\\\\b\",\"rol\":\"ik\",\"yetkiler\":[{\"kod\":\"yok\",\"izin\":true}]}]").RootElement));
        Assert.Equal("dogrulama", e.Code);
    }

    [Fact]
    public void Sql_kodlari_csharp_listesiyle_ayni()
    {
        var sql = Betik();
        var tablo = sql[sql.IndexOf("INSERT dbo.yetki_kod", StringComparison.Ordinal)..sql.IndexOf("INSERT dbo.rol_yetki", StringComparison.Ordinal)];
        var kodlar = Regex.Matches(tablo, @"\(N'(\w+)', N'").Select(m => m.Groups[1].Value).OrderBy(x => x).ToArray();
        Assert.Equal(Yetki.Kodlar.OrderBy(x => x).ToArray(), kodlar);
    }

    [Fact]
    public void Rol_varsayilanlari_YETKI_belgesiyle_uyumlu()
    {
        var sql = Betik();
        string[] Rol(string r) => Regex.Matches(sql, $@"\(N'{r}', N'(\w+)'\)").Select(m => m.Groups[1].Value).OrderBy(x => x).ToArray();
        Assert.Equal(new[] { "album", "bulk", "bulkout", "delete", "edit", "export", "exportSensitive", "import", "log", "org", "admin", "reveal" }.OrderBy(x => x).ToArray(), Rol("yonetici"));
        Assert.Equal(new[] { "album", "bulk", "bulkout", "edit", "export", "import", "log", "reveal" }.OrderBy(x => x).ToArray(), Rol("ik"));
        Assert.Equal(new[] { "album", "bulkout", "export", "log" }, Rol("goruntuleyici"));
    }

    [Fact]
    public void Yetki_denetimi_yordamlarda_etkin_yetkiye_bagli()
    {
        var sql = Betik();
        Assert.Equal(13, Regex.Matches(sql, "CREATE OR ALTER PROCEDURE").Count);   // 9 yeniden bağlanan + sp_ben + sp_kullanici_liste + sp_kullanici_yaz + sp_kullanici_rozet
        Assert.DoesNotContain("kullanici_yetki TO", sql);
        Assert.Contains("DROP PROCEDURE dbo.sp_kullanici_kaydet", sql);
        // kullanıcı yönetimi kişiye özel yetkiyle açılamaz: rol + tüm kurum kapsamı sabit
        var yaz = sql[sql.IndexOf("PROCEDURE dbo.sp_kullanici_yaz", StringComparison.Ordinal)..];
        Assert.Contains("rol = N'yonetici' AND kapsam_org_id IS NULL", yaz);
        Assert.Contains("hesap = ORIGINAL_LOGIN()", yaz);
    }
}
