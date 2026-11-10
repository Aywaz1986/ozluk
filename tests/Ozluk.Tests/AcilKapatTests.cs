using OzlukDemo;
using Xunit;

namespace Ozluk.Tests;

public class AcilKapatTests
{
    [Fact]
    public void Betik19_AyrilanKendiKartinaGiremez()
    {
        var m = Migrator.Scripts().Single(x => x.Surum == 19).Metin;
        Assert.Contains("WHERE @ayrilis IS NULL", m);   // ayrılış tarihi doluysa fn_kendi satır vermez
        Assert.Contains("dbo.fn_satir(org_id, kullanici_adi, ayrilis_tarihi, 0)", m);
        // policy → fn_satir → fn_kendi sırasıyla kaldırılır, ters sırayla kurulur (şema bağlı zincir)
        int p = m.IndexOf("DROP SECURITY POLICY IF EXISTS dbo.pol_personeller", StringComparison.Ordinal);
        int s = m.IndexOf("DROP FUNCTION IF EXISTS dbo.fn_satir", StringComparison.Ordinal);
        int k = m.IndexOf("DROP FUNCTION IF EXISTS dbo.fn_kendi", StringComparison.Ordinal);
        int ck = m.IndexOf("CREATE FUNCTION dbo.fn_kendi", StringComparison.Ordinal);
        int cs = m.IndexOf("CREATE FUNCTION dbo.fn_satir", StringComparison.Ordinal);
        int cp = m.IndexOf("CREATE SECURITY POLICY dbo.pol_personeller", StringComparison.Ordinal);
        Assert.True(p >= 0 && p < s && s < k && k < ck && ck < cs && cs < cp);
    }

    [Fact]
    public void Betik19_SpBen_KapaliAlaniYoneticiyiKilitlemez()
    {
        var m = Migrator.Scripts().Single(x => x.Surum == 19).Metin;
        Assert.Contains("anahtar = N'acil_kapat'", m);
        Assert.Contains("ISNULL(k.rol, N'') <> N'yonetici'", m);
        Assert.Contains("AS kapali", m);
        Assert.Contains("AS kapali_mesaj", m);
    }
}
