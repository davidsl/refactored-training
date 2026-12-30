using System.Diagnostics;
using VideoEditor;

static void Check(bool condition, string message)
{
    if (!condition) throw new Exception(message);
}

static async Task<string> ProbeStreamsAsync(string ffprobe, string file)
{
    var info = new ProcessStartInfo(ffprobe)
    {
        UseShellExecute = false,
        RedirectStandardOutput = true,
        RedirectStandardError = true,
    };
    foreach (var argument in new[] { "-v", "error", "-show_entries", "stream=codec_name,codec_type", "-of", "csv=p=0", file })
        info.ArgumentList.Add(argument);
    using var process = Process.Start(info) ?? throw new Exception("Could not start FFprobe.");
    var output = process.StandardOutput.ReadToEndAsync();
    var error = process.StandardError.ReadToEndAsync();
    await process.WaitForExitAsync();
    Check(process.ExitCode == 0, $"Could not inspect streams: {await error}");
    return await output;
}

static async Task GenerateAsync(string ffmpeg, params string[] arguments)
{
    var info = new ProcessStartInfo(ffmpeg) { UseShellExecute = false, RedirectStandardError = true };
    foreach (var argument in arguments) info.ArgumentList.Add(argument);
    using var process = Process.Start(info) ?? throw new Exception("Could not start FFmpeg.");
    var error = process.StandardError.ReadToEndAsync();
    await process.WaitForExitAsync();
    Check(process.ExitCode == 0, $"Could not generate test video: {await error}");
}

Check(Timecode.TryParse("00:00:00", out var zero) && zero == 0, "Zero timestamp");
Check(Timecode.TryParse("125:03:04.25", out var longTime) && longTime == 450184.25m, "Long timestamp");
Check(Timecode.Format(longTime) == "125:03:04.250", "Format long timestamp");
Check(Timecode.Format(12.3459m) == "00:00:12.345", "Duration must round down");
foreach (var value in new[] { "", "-1:00:00", "01:60:00", "01:00:60", "1:2:03", "00:00:01.1234", "00:0\u0661:00", "99999999999999999999999999999999999:00:00" })
    Check(!Timecode.TryParse(value, out _), $"Invalid timestamp accepted: {value}");
Check(Timecode.TryAdjust("00:59:58.250", 5, 4000, out var forward) && forward == "01:00:03.250", "Forward adjustment across hour");
Check(Timecode.TryAdjust("00:00:02.250", -5, 10, out var beginning) && beginning == "00:00:00.000", "Adjustment clamps to start");
Check(Timecode.TryAdjust("00:00:08.500", 5, 10.3219m, out var ending) && ending == "00:00:10.321", "Adjustment clamps to duration");
Check(Timecode.TryAdjust("00:00:07.250", -5, 10, out var backward) && backward == "00:00:02.250", "Backward adjustment preserves milliseconds");
Check(!Timecode.TryAdjust("bad", 5, 10, out _) && !Timecode.TryAdjust("00:00:11", -5, 10, out _), "Invalid adjustment");
Check(Timecode.TryGetClipRange("01:00:00.250", "01:01:00.750", 4000, out var clipStart, out var clipEnd) &&
    clipEnd - clipStart == 60.5m, "Fractional clip length");
Check(!Timecode.TryGetClipRange("00:00:02.000", "00:00:02.000", 10, out _, out _) &&
    !Timecode.TryGetClipRange("00:00:03.000", "00:00:02.000", 10, out _, out _) &&
    !Timecode.TryGetClipRange("00:00:00.000", "00:00:11.000", 10, out _, out _) &&
    !Timecode.TryGetClipRange("bad", "00:00:01.000", 10, out _, out _), "Invalid clip range");
Console.WriteLine("Timestamp tests passed.");

var template = ExportFileName.Create("", "", "", "", "", "");
Check(template == "[TourneyName] - [Round] - [Player1Name] (Player1Char) vs [Player2Name] (Player2Char).mp4", "Default filename template");
var matchName = ExportFileName.Create(" Major ", "Finals", "Alice", "Fox", "Bob", "Marth");
Check(matchName == "Major - Finals - Alice (Fox) vs Bob (Marth).mp4", "Match filename format");
Check(ExportFileName.IsValid(matchName) && !ExportFileName.IsValid("bad/name.mp4") &&
    !ExportFileName.IsValid(new string('a', 256)), "Filename validation");
Check(ExportFileName.CharacterCount(new string('a', 96) + ".mp4") == 100 &&
    ExportFileName.CharacterCount(new string('a', 97) + ".mp4") == 101 &&
    ExportFileName.CharacterCount("\U0001F3AE.mp4") == 5, "Filename character count");
Console.WriteLine("Export filename tests passed.");

var settingsDirectory = Path.Combine(Path.GetTempPath(), $"Video Editor Settings {Guid.NewGuid():N}");
var settingsPath = Path.Combine(settingsDirectory, "match-details.json");
var settings = new MatchDetailsStore(settingsPath);
try
{
    Check(settings.Load() is null, "Missing match details");
    var match = new MatchDetails("A major", "Grand finals", "Player 1", "Fox", "Player 2", "Marth");
    settings.Save(match);
    Check(settings.Load() == match, "Remember all match fields");
    var changed = new MatchDetails("", "Round 2", "Player 3", "", "Player 4", "Pikachu");
    settings.Save(changed);
    Check(settings.Load() == changed, "Remember edited and cleared fields");
    await File.WriteAllTextAsync(settingsPath, "{\"Tournament\":");
    try
    {
        settings.Load();
        throw new Exception("Corrupt match details were accepted.");
    }
    catch (System.Text.Json.JsonException) { }
    Check(await File.ReadAllTextAsync(settingsPath) == "{\"Tournament\":", "Corrupt settings changed during load");
    await File.WriteAllTextAsync(settingsPath, "{\"Tournament\":\"Only one field\"}");
    try
    {
        settings.Load();
        throw new Exception("Incomplete match details were accepted.");
    }
    catch (InvalidDataException) { }
    Console.WriteLine("Match detail persistence tests passed.");
}
finally
{
    if (File.Exists(settingsPath)) File.Delete(settingsPath);
    if (Directory.Exists(settingsDirectory)) Directory.Delete(settingsDirectory);
}

var discoveryRoot = Path.Combine(Path.GetTempPath(), $"Video Editor Discovery {Guid.NewGuid():N}");
var toolDirectory = Path.Combine(discoveryRoot, "tools");
var config = Path.Combine(discoveryRoot, "ffmpeg-directory.txt");
var testTool = Path.Combine(toolDirectory, "ffprobe.exe");
var localTool = Path.Combine(discoveryRoot, "ffprobe.exe");
Directory.CreateDirectory(toolDirectory);
try
{
    await File.WriteAllTextAsync(testTool, "");
    Check(MediaTools.FindExecutable("ffprobe.exe", discoveryRoot, toolDirectory) == testTool, "PATH lookup");
    await File.WriteAllTextAsync(config, toolDirectory);
    Check(MediaTools.FindExecutable("ffprobe.exe", discoveryRoot, "") == testTool, "Configured FFmpeg folder");
    await File.WriteAllTextAsync(localTool, "");
    Check(MediaTools.FindExecutable("ffprobe.exe", discoveryRoot, "") == localTool, "Bundled tool takes precedence");
    File.Delete(localTool);
    await File.WriteAllTextAsync(config, "relative-folder");
    try
    {
        MediaTools.FindExecutable("ffprobe.exe", discoveryRoot, toolDirectory);
        throw new Exception("Invalid configuration was accepted.");
    }
    catch (InvalidOperationException) { }
    await File.WriteAllTextAsync(config, toolDirectory);
    try
    {
        MediaTools.FindExecutable("ffmpeg.exe", discoveryRoot, "");
        throw new Exception("Missing configured executable was accepted.");
    }
    catch (InvalidOperationException) { }
    Console.WriteLine("Media tool discovery tests passed.");
}
finally
{
    foreach (var file in new[] { config, testTool, localTool }) if (File.Exists(file)) File.Delete(file);
    Directory.Delete(toolDirectory);
    Directory.Delete(discoveryRoot);
}

if (args.Length != 1)
{
    Console.WriteLine("FFmpeg integration tests skipped: pass the directory containing ffmpeg.exe and ffprobe.exe.");
    return;
}

var ffmpeg = Path.Combine(args[0], "ffmpeg.exe");
var ffprobe = Path.Combine(args[0], "ffprobe.exe");
var directory = Path.Combine(Path.GetTempPath(), $"Video Editor Tests {Guid.NewGuid():N}");
Directory.CreateDirectory(directory);
var input = Path.Combine(directory, "input video.mp4");
var output = Path.Combine(directory, "output clip.mp4");
var invalid = Path.Combine(directory, "invalid.mp4");
var longInput = Path.Combine(directory, "long input.mp4");
var longOutput = Path.Combine(directory, "long output.mp4");
try
{
    await GenerateAsync(ffmpeg,
        "-v", "error", "-f", "lavfi", "-i", "testsrc2=size=128x72:rate=10",
        "-f", "lavfi", "-i", "sine=frequency=440", "-t", "20",
        "-c:v", "mpeg4", "-g", "20", "-c:a", "aac", input);

    var sourceDuration = await MediaTools.GetDurationAsync(ffprobe, input);
    Check(sourceDuration >= 19.9m && sourceDuration <= 20.1m, "Source duration");
    var exportProgress = new RecordingProgress();
    await MediaTools.ExportAsync(ffmpeg, input, output, 6.5m, 14.5m, exportProgress);
    Check(exportProgress.Values.Count > 0 && exportProgress.Values[^1] > 0 &&
        exportProgress.Values.All(value => value >= 0 && value <= 99) &&
        exportProgress.Values.SequenceEqual(exportProgress.Values.Order()), "Export progress");
    var outputDuration = await MediaTools.GetDurationAsync(ffprobe, output);
    Check(outputDuration >= 6m && outputDuration <= 10m, $"Unexpected clip duration: {outputDuration}");
    var sourceStreams = await ProbeStreamsAsync(ffprobe, input);
    var outputStreams = await ProbeStreamsAsync(ffprobe, output);
    Check(sourceStreams.Contains("video") && sourceStreams.Contains("audio"), "Test input is missing a stream");
    Check(sourceStreams == outputStreams, "Export changed or dropped video/audio codecs");

    var original = await File.ReadAllBytesAsync(output);
    try
    {
        await MediaTools.ExportAsync(ffmpeg, input, output, 0, 2);
        throw new Exception("Existing output was overwritten.");
    }

    catch (IOException) { }
    var unchanged = await File.ReadAllBytesAsync(output);
    Check(original.SequenceEqual(unchanged), "Existing output changed");

    await File.WriteAllTextAsync(invalid, "not a video");
    try
    {
        await MediaTools.GetDurationAsync(ffprobe, invalid);
        throw new Exception("Invalid video was accepted.");
    }
    catch (InvalidOperationException) { }
    try
    {
        await MediaTools.ExportAsync(ffmpeg, invalid, Path.Combine(directory, "failed.mp4"), 0, 1);
        throw new Exception("Invalid export succeeded.");
    }
    catch (InvalidOperationException) { }
    Check(!File.Exists(Path.Combine(directory, "failed.mp4")), "Failed export left an output");
    Check(!Directory.EnumerateFiles(directory, ".video-editor-*.mp4").Any(), "Temporary output was not removed");

    await GenerateAsync(ffmpeg, "-v", "error", "-f", "lavfi", "-i", "testsrc2=size=32x32:rate=1",
        "-t", "10800", "-c:v", "mpeg4", "-g", "10", longInput);
    Check(await MediaTools.GetDurationAsync(ffprobe, longInput) == 10800m, "Three-hour source duration");
    await MediaTools.ExportAsync(ffmpeg, longInput, longOutput, 10691m, 10701m);
    var longClipDuration = await MediaTools.GetDurationAsync(ffprobe, longOutput);
    Check(longClipDuration >= 8m && longClipDuration <= 12m, $"Unexpected long-source clip duration: {longClipDuration}");
    Check(await ProbeStreamsAsync(ffprobe, longInput) == await ProbeStreamsAsync(ffprobe, longOutput), "Silent video stream changed");
    Console.WriteLine("FFmpeg integration tests passed.");
}
finally
{
    foreach (var file in new[] { input, output, invalid, longInput, longOutput }) if (File.Exists(file)) File.Delete(file);
    Directory.Delete(directory);
}

sealed class RecordingProgress : IProgress<int>
{
    public List<int> Values { get; } = new();
    public void Report(int value) => Values.Add(value);
}
