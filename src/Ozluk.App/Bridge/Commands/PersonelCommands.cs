namespace OzlukDemo;

public static class PersonelCommands
{
    public static void Register(CommandRegistry r)
    {
        r.Register("personelYukle", async (st, a) =>
            await new PersonelService(st.RequireSql).YukleAsync(Args.I(a, "sonId"), Args.I(a, "adet", 1000)));
        r.Register("organizasyonYukle", async (st, a) => await new PersonelService(st.RequireSql).OrganizasyonAsync());
        r.Register("personelSurum", async (st, a) => await new PersonelService(st.RequireSql).SurumAsync());
        r.Register("personelEkle", async (st, a) =>
            await new YazmaService(st.RequireSql).EkleAsync(a.GetProperty("alanlar"), Args.S(a, "foto")));
        r.Register("personelYaz", async (st, a) =>
            await new YazmaService(st.RequireSql).YazAsync(a.GetProperty("ops"), Args.S(a, "etiket")));
        r.Register("personelGecmis", async (st, a) =>
            await new YazmaService(st.RequireSql).GecmisAsync(Args.I(a, "sonId"), Args.I(a, "adet", 2000)));
        r.Register("orgYaz", async (st, a) => await new OrgService(st.RequireSql).YazAsync(a.GetProperty("ops")));
        r.Register("alanYukle", async (st, a) => await new AlanService(st.RequireSql).YukleAsync());
        r.Register("alanYaz", async (st, a) => await new AlanService(st.RequireSql).YazAsync(a.GetProperty("ops")));
        r.Register("ayarYukle", async (st, a) => await new AyarService(st.RequireSql).ListeAsync());
        r.Register("ayarYaz", async (st, a) =>
        {
            string? deger = a.TryGetProperty("deger", out var d) && d.ValueKind == System.Text.Json.JsonValueKind.String ? d.GetString() : null;
            return await new AyarService(st.RequireSql).YazAsync(Args.S(a, "anahtar"), deger, Args.B(a, "kisisel"));
        });
        r.Register("personelFoto", async (st, a) =>
            new { foto = await new PersonelService(st.RequireSql).FotoAsync(Args.I(a, "id")) });
    }
}
