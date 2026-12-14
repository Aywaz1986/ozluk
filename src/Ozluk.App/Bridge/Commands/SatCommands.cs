using System.Text.Json;

namespace OzlukDemo;

public static class SatCommands
{
    public static void Register(CommandRegistry r)
    {
        r.Register("satYukle", async (st, a) => await new SatService(st.RequireSql).YukleAsync());
        r.Register("satKaydet", async (st, a) => await new SatService(st.RequireSql).KaydetAsync(
            a.TryGetProperty("id", out var i) && i.ValueKind == JsonValueKind.Number ? i.GetInt32() : null,
            a.TryGetProperty("rv", out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null,
            a.GetProperty("alanlar")));
        r.Register("satSil", async (st, a) => await new SatService(st.RequireSql).SilAsync(Args.I(a, "id")));
        r.Register("satSilinenler", async (st, a) => await new SatService(st.RequireSql).SilinenlerAsync());
        r.Register("satGeriAl", async (st, a) => await new SatService(st.RequireSql).GeriAlAsync(Args.I(a, "id")));
        r.Register("satHavuzYaz", async (st, a) => await new SatService(st.RequireSql).HavuzYazAsync(a.GetProperty("ops")));
        r.Register("satTopluEkle", async (st, a) => await new SatService(st.RequireSql).TopluEkleAsync(
            a.GetProperty("satirlar"),
            a.TryGetProperty("havuz", out var h) ? h : null,
            a.TryGetProperty("kaynak", out var k) && k.ValueKind == JsonValueKind.String ? k.GetString() : null));
        r.Register("satBirlestir", async (st, a) => await new SatService(st.RequireSql).BirlestirAsync(a.GetProperty("ops")));
    }
}
