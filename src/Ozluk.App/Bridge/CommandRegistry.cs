using System.Text.Json;

namespace OzlukDemo;

public delegate Task<object?> CommandHandler(AppState state, JsonElement args);

/// <summary>Arayüzün çağırabildiği adlandırılmış komutlar. Ham SQL kabul edilmez.</summary>
public class CommandRegistry
{
    private readonly Dictionary<string, CommandHandler> _map = new(StringComparer.Ordinal);

    public void Register(string name, CommandHandler handler)
    {
        if (!_map.TryAdd(name, handler))
            throw new InvalidOperationException("Komut zaten kayıtlı: " + name);
    }

    public CommandHandler? Find(string name) => _map.TryGetValue(name, out var h) ? h : null;
}
