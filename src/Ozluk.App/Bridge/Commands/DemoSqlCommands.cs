namespace OzlukDemo;

/// <summary>Kanıt çalışması komutları. Gerçek servisler geldikçe bunların yerini alır.</summary>
public static class DemoSqlCommands
{
    public static void Register(CommandRegistry r)
    {
        r.Register("connect", async (st, a) =>
        {
            var saved = Args.B(a, "useSaved") ? ConnectionStore.Load() : null;
            var pwd = Args.S(a, "password");
            if (pwd == "" && saved is not null) pwd = saved.Password;

            var c = new ConnInfo(
                Args.S(a, "server"), Args.S(a, "database"), Args.B(a, "windowsAuth"),
                Args.S(a, "user"), pwd, Args.B(a, "encrypt", true), Args.B(a, "trust"));
            var svc = new SqlService(c);
            var info = await svc.InfoAsync();          // bağlantı sınaması
            // surumAyri=true: arayüz sırayla bağlan → kullanıcıyı doğrula → sürümü denetle (surumKontrol) → yetkileri yükle adımlarını izler
            if (!Args.B(a, "surumAyri"))
            {
                var sv = await KimlikCommands.SurumDenetleAsync(svc);
                if (sv.Engelle) { st.Sql = null; throw new OzlukException("surum", sv.Mesaj); }
            }
            st.Sql = svc;
            if (Args.B(a, "remember")) ConnectionStore.Save(c);
            return info;
        });

        r.Register("initSchema", async (st, a) => { await st.RequireSql.InitSchemaAsync(); return new { created = true }; });
        r.Register("dropSchema", async (st, a) => { await st.RequireSql.DropSchemaAsync(); return new { dropped = true }; });

        r.Register("addPerson", async (st, a) =>
            new { id = await st.RequireSql.AddPersonAsync(Args.S(a, "sicil"), Args.S(a, "ad"), Args.S(a, "bolum")) });

        r.Register("listPeople", async (st, a) => await st.RequireSql.ListPeopleAsync());

        r.Register("updateBolum", async (st, a) =>
            new { rv = await st.RequireSql.UpdateBolumAsync(Args.I(a, "id"), Args.S(a, "bolum"), Args.S(a, "rv")) });

        r.Register("blobTest", async (st, a) => await st.RequireSql.BlobTestAsync(Args.I(a, "sizeKb", 1024)));
    }
}
