namespace OzlukDemo;

/// <summary>"Sunucu denetimi" komutu; asıl iş SunucuDenetimi sınıfındadır (SQL testlerinde doğrudan sınanır).</summary>
public static class SaglikCommands
{
    public static void Register(CommandRegistry r)
    {
        r.Register("sunucuDenetimi", async (st, a) => await SunucuDenetimi.CalistirAsync(st.RequireSql));
    }
}
