namespace VideoEditor;

internal static class ExportFileName
{
    public static string Create(string tournament, string round, string player1, string character1, string player2, string character2)
    {
        static string Value(string text, string placeholder) =>
            string.IsNullOrWhiteSpace(text) ? placeholder : text.Trim();

        return $"{Value(tournament, "[TourneyName]")} - {Value(round, "[Round]")} - " +
            $"{Value(player1, "[Player1Name]")} ({Value(character1, "Player1Char")}) vs " +
            $"{Value(player2, "[Player2Name]")} ({Value(character2, "Player2Char")}).mp4";
    }

    public static bool IsValid(string name) =>
        name.Length <= 255 && name.IndexOfAny(Path.GetInvalidFileNameChars()) < 0;

    public static int CharacterCount(string name) => new System.Globalization.StringInfo(name).LengthInTextElements;
}
