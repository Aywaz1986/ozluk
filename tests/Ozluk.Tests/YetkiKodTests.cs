using System.Text.RegularExpressions;
using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

/// <summary>Kişiye özel yetki kodları üç yerde tutulur (C# Yetki.Kodlar, SQL yetki_kod, arayüz UA_YETKI); biri eksikse kullanıcı kaydı "Bilinmeyen yetki kodu" hatası verir.</summary>
public class YetkiKodTests
{
    private static string Kok()
    {
        var d = new DirectoryInfo(AppContext.BaseDirectory);
        while (d != null && !Directory.Exists(Path.Combine(d.FullName, "src", "Ozluk.App", "Sql"))) d = d.Parent;
        return d?.FullName ?? throw new DirectoryNotFoundException("Depo kökü bulunamadı");
    }

    [Fact]
    public void Onay_kodu_kisiye_ozel_verilebilir() => Assert.True(Yetki.KodGecerli("onay"));

    [Fact]
    public void Csharp_kodlari_sql_yetki_kod_tablosuyla_ayni()
    {
        var sql = string.Concat(Directory.GetFiles(Path.Combine(Kok(), "src", "Ozluk.App", "Sql"), "*.sql").Select(File.ReadAllText));
        var kodlar = new HashSet<string>();
        foreach (Match blok in Regex.Matches(sql, @"INSERT\s+dbo\.yetki_kod\s*\(kod,\s*ad\)\s*VALUES(.*?);", RegexOptions.Singleline | RegexOptions.IgnoreCase))
            foreach (Match m in Regex.Matches(blok.Groups[1].Value, @"\(N'([A-Za-z]+)'\s*,"))
                kodlar.Add(m.Groups[1].Value);
        Assert.NotEmpty(kodlar);
        Assert.Equal(kodlar.OrderBy(x => x), Yetki.Kodlar.OrderBy(x => x));
    }

    [Fact]
    public void Arayuzdeki_yetki_listesi_csharp_kodlariyla_ayni()
    {
        var js = File.ReadAllText(Path.Combine(Kok(), "ui-src", "app", "057e_js_components_userAdmin.js"));
        var blok = Regex.Match(js, @"var UA_YETKI = \[(.*?)\n  \];", RegexOptions.Singleline).Groups[1].Value;
        var kodlar = Regex.Matches(blok, @"^\s*\[""([A-Za-z]+)""", RegexOptions.Multiline).Select(m => m.Groups[1].Value).ToList();
        Assert.NotEmpty(kodlar);
        Assert.Equal(kodlar.OrderBy(x => x), Yetki.Kodlar.OrderBy(x => x));
    }
}
