using System.Globalization;
using System.Text.RegularExpressions;

namespace VideoEditor;

internal static partial class Timecode
{
    [GeneratedRegex(@"^(?<hours>[0-9]+):(?<minutes>[0-5][0-9]):(?<seconds>[0-5][0-9])(?:\.(?<fraction>[0-9]{1,3}))?$", RegexOptions.CultureInvariant)]
    private static partial Regex Pattern();

    public static bool TryParse(string text, out decimal seconds)
    {
        seconds = 0;
        var match = Pattern().Match(text.Trim());
        if (!match.Success ||
            !decimal.TryParse(match.Groups["hours"].Value, NumberStyles.None, CultureInfo.InvariantCulture, out var hours) ||
            hours > (decimal.MaxValue - 3600) / 3600)
        {
            return false;
        }

        var minutes = int.Parse(match.Groups["minutes"].Value, CultureInfo.InvariantCulture);
        var wholeSeconds = int.Parse(match.Groups["seconds"].Value, CultureInfo.InvariantCulture);
        var fractionText = match.Groups["fraction"].Value;
        var fraction = fractionText.Length == 0 ? 0 : decimal.Parse("0." + fractionText, CultureInfo.InvariantCulture);
        seconds = hours * 3600 + minutes * 60 + wholeSeconds + fraction;
        return true;
    }

    public static string Format(decimal seconds)
    {
        var milliseconds = decimal.Floor(seconds * 1000);
        var hours = decimal.Floor(milliseconds / 3_600_000);
        var minutes = decimal.Floor(milliseconds % 3_600_000 / 60_000);
        var wholeSeconds = decimal.Floor(milliseconds % 60_000 / 1000);
        var fraction = milliseconds % 1000;
        return string.Create(CultureInfo.InvariantCulture, $"{hours:00}:{minutes:00}:{wholeSeconds:00}.{fraction:000}");
    }

    public static bool TryAdjust(string text, int adjustment, decimal duration, out string result)
    {
        result = text;
        if (!TryParse(text, out var seconds) || seconds > duration) return false;
        result = Format(Math.Clamp(seconds + adjustment, 0, duration));
        return true;
    }

    public static bool TryGetClipRange(string startText, string endText, decimal duration, out decimal start, out decimal end)
    {
        end = 0;
        return TryParse(startText, out start) && TryParse(endText, out end) &&
            start < end && end <= duration;
    }
}
