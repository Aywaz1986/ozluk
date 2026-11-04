namespace OzlukDemo;

public static class PersonelCommands
{
    public static void Register(CommandRegistry r)
    {
        r.Register("personelYukle", async (st, a) =>
            await new PersonelService(st.RequireSql).YukleAsync(Args.I(a, "sonId"), Args.I(a, "adet", 1000)));
        r.Register("organizasyonYukle", async (st, a) => await new PersonelService(st.RequireSql).OrganizasyonAsync());
        r.Register("personelSurum", async (st, a) => await new PersonelService(st.RequireSql).SurumAsync());
        r.Register("personelFoto", async (st, a) =>
            new { foto = await new PersonelService(st.RequireSql).FotoAsync(Args.I(a, "id")) });
    }
}
