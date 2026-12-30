using System.Diagnostics;
using System.Globalization;
using System.Text.Json;

namespace VideoEditor;

internal static class MediaTools
{
    public static string? FindExecutable(string name) =>
        FindExecutable(name, AppContext.BaseDirectory, Environment.GetEnvironmentVariable("PATH"));

    internal static string? FindExecutable(string name, string baseDirectory, string? path)
    {
        var local = Path.Combine(baseDirectory, name);
        if (File.Exists(local)) return Path.GetFullPath(local);

        var configPath = Path.Combine(baseDirectory, "ffmpeg-directory.txt");
        if (File.Exists(configPath))
        {
            var directory = File.ReadAllText(configPath).Trim();
            if (!Path.IsPathFullyQualified(directory) || !Directory.Exists(directory))
                throw new InvalidOperationException($"The FFmpeg folder in {configPath} must be an existing absolute path.");
            var configured = Path.Combine(directory, name);
            if (!File.Exists(configured))
                throw new InvalidOperationException($"The FFmpeg folder configured in {configPath} does not contain {name}.");
            return Path.GetFullPath(configured);
        }

        foreach (var directory in (path ?? "").Split(Path.PathSeparator))
        {
            if (string.IsNullOrWhiteSpace(directory)) continue;
            var candidate = Path.Combine(directory.Trim().Trim('"'), name);
            if (File.Exists(candidate)) return Path.GetFullPath(candidate);
        }

        return null;
    }

    public static async Task<decimal> GetDurationAsync(string ffprobe, string input)
    {
        var result = await RunAsync(ffprobe, null,
            "-v", "error", "-select_streams", "v:0", "-show_entries",
            "stream=codec_type:format=duration", "-of", "json", input);
        using var json = JsonDocument.Parse(result);
        var root = json.RootElement;
        if (!root.TryGetProperty("streams", out var streams) || streams.GetArrayLength() == 0)
            throw new InvalidOperationException("The selected MP4 does not contain a video stream.");
        if (!root.TryGetProperty("format", out var format) ||
            !format.TryGetProperty("duration", out var durationElement) ||
            !decimal.TryParse(durationElement.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var duration) ||
            duration <= 0 || duration > 100_000_000)
            throw new InvalidOperationException("The video duration could not be determined.");
        return duration;
    }

    public static async Task ExportAsync(string ffmpeg, string input, string output, decimal start, decimal end, IProgress<int>? progress = null)
    {
        var directory = Path.GetDirectoryName(output) ?? throw new InvalidOperationException("Choose an output folder.");
        var temporary = Path.Combine(directory, $".video-editor-{Guid.NewGuid():N}.mp4");
        try
        {
            var lastProgress = -1;
            void ReportProgress(string line)
            {
                var separator = line.IndexOf('=');
                if (separator < 0 || (line[..separator] != "out_time_us" && line[..separator] != "out_time_ms") ||
                    !long.TryParse(line[(separator + 1)..], NumberStyles.Integer, CultureInfo.InvariantCulture, out var microseconds))
                    return;
                var percentage = (int)Math.Clamp(decimal.Floor(microseconds / 1_000_000m / (end - start) * 100), 0, 99);
                if (percentage <= lastProgress) return;
                lastProgress = percentage;
                progress?.Report(percentage);
            }

            await RunAsync(ffmpeg, ReportProgress, "-nostdin", "-v", "error", "-n", "-progress", "pipe:1", "-nostats",
                "-ss", start.ToString(CultureInfo.InvariantCulture), "-i", input,
                "-t", (end - start).ToString(CultureInfo.InvariantCulture),
                "-map", "0:v:0", "-map", "0:a?", "-c", "copy",
                "-movflags", "+faststart", temporary);
            File.Move(temporary, output, false);
        }
        finally
        {
            if (File.Exists(temporary)) File.Delete(temporary);
        }
    }

    private static async Task<string> RunAsync(string executable, Action<string>? onOutput, params string[] arguments)
    {
        var info = new ProcessStartInfo(executable)
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        };
        foreach (var argument in arguments) info.ArgumentList.Add(argument);
        using var process = Process.Start(info) ?? throw new InvalidOperationException($"Could not start {Path.GetFileName(executable)}.");
        var stdout = ReadOutputAsync(process.StandardOutput, onOutput);
        var stderr = process.StandardError.ReadToEndAsync();
        await process.WaitForExitAsync();
        var output = await stdout;
        var error = await stderr;
        if (process.ExitCode != 0)
            throw new InvalidOperationException($"{Path.GetFileName(executable)} failed (exit code {process.ExitCode}).\n{error.Trim()}");
        return output;
    }

    private static async Task<string> ReadOutputAsync(StreamReader reader, Action<string>? onOutput)
    {
        if (onOutput is null) return await reader.ReadToEndAsync();
        while (await reader.ReadLineAsync() is { } line) onOutput(line);
        return string.Empty;
    }
}
