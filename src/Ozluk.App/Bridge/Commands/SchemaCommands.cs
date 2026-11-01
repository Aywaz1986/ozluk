namespace OzlukDemo;

public static class SchemaCommands
{
    public static void Register(CommandRegistry r)
    {
        // Yönetici (db_owner) yetkisi gerektirir; yetki yoksa SQL Server hata mesajı arayüze döner.
        r.Register("semaDurum", async (st, a) => await new Migrator(st.RequireSql).DurumAsync());
        r.Register("semaUygula", async (st, a) => await new Migrator(st.RequireSql).UygulaAsync(Args.B(a, "zorla")));
    }
}
