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
        r.Register("personelEkleToplu", async (st, a) => await new YazmaService(st.RequireSql).EkleTopluAsync(a.GetProperty("kayitlar")));
        r.Register("gunlukYaz", async (st, a) =>
        {
            await new YazmaService(st.RequireSql).GunlukYazAsync(a.GetProperty("tur").GetString() ?? "", a.GetProperty("aciklama").GetString() ?? "",
                a.TryGetProperty("ilgili", out var i) && i.ValueKind == System.Text.Json.JsonValueKind.Number ? i.GetInt32() : null);
            return new { tamam = true };
        });
        r.Register("belgeTasi", async (st, a) => new { tasinan = await new BelgeService(st.RequireSql).TasiAsync(Args.I(a, "kaynak"), Args.I(a, "hedef")) });
        r.Register("logYukle", async (st, a) => await new LogService(st.RequireSql).ListeAsync(Args.S(a, "bas"), Args.S(a, "bit"), Args.I(a, "son"), Args.I(a, "adet", 5000)));
        r.Register("talepYukle", async (st, a) => await new TalepService(st.RequireSql).ListeAsync(Args.I(a, "son"), Args.I(a, "adet")));
        r.Register("talepYaz", async (st, a) => await new TalepService(st.RequireSql).YazAsync(a.GetProperty("ops")));
        r.Register("dosyaTalepGonder", async (st, a) => await new DegisiklikService(st.RequireSql).DosyaGonderAsync(Args.S(a, "alan"), Args.S(a, "ad"), Args.S(a, "mime"), Args.S(a, "veri")));
        r.Register("dosyaTalepVeri", async (st, a) => await new DegisiklikService(st.RequireSql).DosyaVeriAsync(Args.I(a, "id")));
        r.Register("degisiklikGonder", async (st, a) => await new DegisiklikService(st.RequireSql).GonderAsync(a.GetProperty("liste")));
        r.Register("degisiklikListe", async (st, a) => await new DegisiklikService(st.RequireSql).ListeAsync());
        r.Register("degisiklikKarar", async (st, a) => await new DegisiklikService(st.RequireSql).KararAsync(Args.I(a, "id"), Args.S(a, "karar"), Args.S(a, "gerekce")));
        r.Register("belgeMeta", async (st, a) => await new BelgeService(st.RequireSql).MetaAsync(Args.I(a, "son"), Args.I(a, "adet")));
        r.Register("belgeVeri", async (st, a) => await new BelgeService(st.RequireSql).VeriAsync(Args.I(a, "id")));
        r.Register("belgeEkle", async (st, a) => await new BelgeService(st.RequireSql).EkleAsync(Args.I(a, "pid"),
            a.GetProperty("tur").GetString() ?? "", a.GetProperty("baslik").GetString() ?? "", a.GetProperty("ad").GetString() ?? "",
            a.GetProperty("mime").GetString() ?? "", Args.I(a, "asil"), a.GetProperty("veri").GetString() ?? "",
            a.TryGetProperty("gecerlilik", out var gv) && gv.ValueKind == System.Text.Json.JsonValueKind.String ? gv.GetString() : null));
        r.Register("belgeSurumEkle", async (st, a) => await new BelgeService(st.RequireSql).SurumEkleAsync(Args.I(a, "id"),
            a.GetProperty("ad").GetString() ?? "", a.GetProperty("mime").GetString() ?? "", Args.I(a, "asil"), a.GetProperty("veri").GetString() ?? "",
            a.TryGetProperty("gecerlilik", out var gv2) && gv2.ValueKind == System.Text.Json.JsonValueKind.String ? gv2.GetString() : null));
        r.Register("belgeSurumler", async (st, a) => await new BelgeService(st.RequireSql).SurumlerAsync(Args.I(a, "id")));
        r.Register("belgeSurumVeri", async (st, a) => await new BelgeService(st.RequireSql).SurumVeriAsync(Args.I(a, "sid")));
        r.Register("belgeSil", async (st, a) => { await new BelgeService(st.RequireSql).SilAsync(Args.I(a, "id")); return new { tamam = true }; });
        r.Register("belgeAdlandir", async (st, a) => await new BelgeService(st.RequireSql).AdlandirAsync(a.GetProperty("ops")));
        r.Register("belgeTurDegistir", async (st, a) => { await new BelgeService(st.RequireSql).TurDegistirAsync(a.GetProperty("eski").GetString() ?? "", a.GetProperty("yeni").GetString() ?? ""); return new { tamam = true }; });
        r.Register("fotoYukle", async (st, a) => new { fotolar = await new BelgeService(st.RequireSql).FotolarAsync(a.GetProperty("ids")) });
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
