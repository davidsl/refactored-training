using System.Text.Json;

namespace VideoEditor;

internal sealed record MatchDetails(string Tournament, string Round, string Player1, string Character1, string Player2, string Character2);

internal sealed class MatchDetailsStore(string path)
{
    public MatchDetails? Load()
    {
        string json;
        try
        {
            json = File.ReadAllText(path);
        }
        catch (FileNotFoundException) { return null; }
        catch (DirectoryNotFoundException) { return null; }

        var details = JsonSerializer.Deserialize<MatchDetails>(json);
        if (details is null || details.Tournament is null || details.Round is null ||
            details.Player1 is null || details.Character1 is null ||
            details.Player2 is null || details.Character2 is null)
            throw new InvalidDataException("The saved match details are incomplete.");
        return details;
    }

    public void Save(MatchDetails details)
    {
        var directory = Path.GetDirectoryName(path) ?? throw new InvalidOperationException("The match details folder is invalid.");
        Directory.CreateDirectory(directory);
        var temporary = Path.Combine(directory, $".match-details-{Guid.NewGuid():N}.tmp");
        try
        {
            File.WriteAllText(temporary, JsonSerializer.Serialize(details));
            File.Move(temporary, path, true);
        }
        finally
        {
            if (File.Exists(temporary)) File.Delete(temporary);
        }
    }
}
