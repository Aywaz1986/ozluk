namespace OzlukDemo;

/// <summary>Arayüze kodlu hata döndürmek için. Kodlar: komut, baglanti, yetki, cakisma, surum, dogrulama, hata.</summary>
public class OzlukException : Exception
{
    public string Code { get; }
    public OzlukException(string code, string message) : base(message) => Code = code;
}
