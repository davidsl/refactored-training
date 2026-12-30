namespace VideoEditor;

internal sealed class EditorForm : Form
{
    private readonly TextBox startBox = new() { Text = "00:00:00", Width = 110, AccessibleName = "Start time in hours, minutes and seconds" };
    private readonly TextBox endBox = new() { Width = 110, AccessibleName = "End time in hours, minutes and seconds" };
    private readonly TextBox startMilliseconds = new() { Text = "000", Width = 42, MaxLength = 3, AccessibleName = "Start fractional seconds" };
    private readonly TextBox endMilliseconds = new() { Text = "000", Width = 42, MaxLength = 3, AccessibleName = "End fractional seconds" };
    private readonly Label startDecimalPoint = new() { Text = ".", AutoSize = true, Margin = new Padding(0, 7, 0, 0) };
    private readonly Label endDecimalPoint = new() { Text = ".", AutoSize = true, Margin = new Padding(0, 7, 0, 0) };
    private readonly FlowLayoutPanel startControls = new() { AutoSize = true, Dock = DockStyle.Fill, WrapContents = false };
    private readonly FlowLayoutPanel endControls = new() { AutoSize = true, Dock = DockStyle.Fill, WrapContents = false };
    private readonly CheckBox showMilliseconds = new() { Text = "Show milliseconds (kept when hidden)", AutoSize = true };
    private readonly TextBox tournamentBox = new() { Dock = DockStyle.Fill, AccessibleName = "Tournament name" };
    private readonly TextBox roundBox = new() { Dock = DockStyle.Fill, AccessibleName = "Round" };
    private readonly TextBox player1Box = new() { Dock = DockStyle.Fill, AccessibleName = "Player 1 name" };
    private readonly TextBox character1Box = new() { Dock = DockStyle.Fill, AccessibleName = "Player 1 character" };
    private readonly TextBox player2Box = new() { Dock = DockStyle.Fill, AccessibleName = "Player 2 name" };
    private readonly TextBox character2Box = new() { Dock = DockStyle.Fill, AccessibleName = "Player 2 character" };
    private readonly TextBox filenamePreview = new() { Dock = DockStyle.Fill, ReadOnly = true, AccessibleName = "Suggested export filename" };
    private readonly Label filenameWarning = new() { AutoSize = true, ForeColor = Color.DarkRed, Visible = false };
    private readonly TableLayoutPanel matchDetails = new() { AutoSize = true, Dock = DockStyle.Fill, ColumnCount = 4, RowCount = 4 };
    private readonly Label fileLabel = new() { Text = "No video selected", AutoSize = true, MaximumSize = new Size(540, 0) };
    private readonly Label durationLabel = new() { Text = "Duration: —", AutoSize = true };
    private readonly Label clipLengthLabel = new() { Text = "Clip length: —", AutoSize = true, AccessibleName = "Requested clip length" };
    private readonly TextBox statusLabel = new() { Text = "Choose an MP4 file to begin.", ReadOnly = true, BorderStyle = BorderStyle.None, Dock = DockStyle.Fill, AccessibleName = "Status" };
    private readonly Button openButton = new() { Text = "Open MP4…", AutoSize = true };
    private readonly Button clearButton = new() { Text = "Clear video", AutoSize = true, Enabled = false };
    private readonly Button swapButton = new() { Text = "Swap players", AutoSize = true, AccessibleName = "Swap players and characters" };
    private readonly Label dropTarget = new() { Text = "Drop MP4 here", AutoSize = false, TextAlign = ContentAlignment.MiddleCenter, BorderStyle = BorderStyle.FixedSingle, Size = new Size(150, 30) };
    private readonly Button exportButton = new() { Text = "Export clip…", AutoSize = true, Enabled = false };
    private readonly ProgressBar progress = new() { Style = ProgressBarStyle.Marquee, Visible = false, Dock = DockStyle.Fill, AccessibleName = "Export progress" };
    private readonly MatchDetailsStore detailsStore = new(Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SimpleVideoEditor", "match-details.json"));
    private string? inputPath;
    private decimal duration;
    private bool busy;
    private bool detailsDirty;
    private bool detailsLoadFailed;
    private int exportId;

    public EditorForm()
    {
        Text = "Simple Video Editor";
        using var iconStream = typeof(EditorForm).Assembly.GetManifestResourceStream("VideoEditor.AppIcon")
            ?? throw new InvalidOperationException("The application icon could not be loaded.");
        Icon = new Icon(iconStream);
        MinimumSize = new Size(570, 690);
        ClientSize = new Size(760, 690);
        StartPosition = FormStartPosition.CenterScreen;
        Font = new Font("Segoe UI", 10);

        var layout = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            Padding = new Padding(20),
            ColumnCount = 2,
            RowCount = 11,
            AutoSize = true,
        };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 115));
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        for (var i = 0; i < 11; i++) layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        var videoActions = new FlowLayoutPanel { AutoSize = true, Dock = DockStyle.Fill, WrapContents = false };
        videoActions.Controls.Add(openButton);
        videoActions.Controls.Add(clearButton);
        videoActions.Controls.Add(dropTarget);
        AddRow(layout, 0, "Video", videoActions);
        AddRow(layout, 1, "", fileLabel);
        var durations = new FlowLayoutPanel { AutoSize = true, Dock = DockStyle.Fill, WrapContents = false };
        durationLabel.Margin = new Padding(0, 3, 18, 3);
        clipLengthLabel.Margin = new Padding(0, 3, 0, 3);
        durations.Controls.Add(durationLabel);
        durations.Controls.Add(clipLengthLabel);
        AddRow(layout, 2, "", durations);
        AddTimeControls(startControls, startBox, startDecimalPoint, startMilliseconds, "start");
        AddTimeControls(endControls, endBox, endDecimalPoint, endMilliseconds, "end");
        AddRow(layout, 3, "Start", startControls);
        AddRow(layout, 4, "End", endControls);
        AddRow(layout, 5, "", showMilliseconds);
        AddRow(layout, 6, "", new Label
        {
            Text = "HH:MM:SS · Fast export uses keyframes, so cuts may differ from the requested times.",
            AutoSize = true,
            MaximumSize = new Size(480, 0),
        });
        matchDetails.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 90));
        matchDetails.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50));
        matchDetails.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 90));
        matchDetails.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50));
        AddMatchRow(0, "Tournament", tournamentBox, "Round", roundBox);
        AddMatchRow(1, "Player 1", player1Box, "Character 1", character1Box);
        AddMatchRow(2, "Player 2", player2Box, "Character 2", character2Box);
        matchDetails.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        matchDetails.Controls.Add(swapButton, 1, 3);
        matchDetails.SetColumnSpan(swapButton, 3);
        AddRow(layout, 7, "Match", matchDetails);
        var filenamePanel = new TableLayoutPanel { AutoSize = true, Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2 };
        filenamePanel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        filenamePanel.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        filenamePanel.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        filenamePanel.Controls.Add(filenamePreview, 0, 0);
        filenamePanel.Controls.Add(filenameWarning, 0, 1);
        AddRow(layout, 8, "Filename", filenamePanel);
        AddRow(layout, 9, "", exportButton);
        var statusPanel = new TableLayoutPanel { AutoSize = true, Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2 };
        statusPanel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        statusPanel.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        statusPanel.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        statusPanel.Controls.Add(statusLabel, 0, 0);
        statusPanel.Controls.Add(progress, 0, 1);
        AddRow(layout, 10, "", statusPanel);
        Controls.Add(layout);

        foreach (var target in new Control[] { this, layout, videoActions, dropTarget, fileLabel })
            ConfigureDropTarget(target);
        openButton.Click += async (_, _) => await OpenAsync();
        clearButton.Click += (_, _) => ClearVideo();
        swapButton.Click += (_, _) =>
        {
            (player1Box.Text, player2Box.Text) = (player2Box.Text, player1Box.Text);
            (character1Box.Text, character2Box.Text) = (character2Box.Text, character1Box.Text);
        };
        exportButton.Click += async (_, _) => await ExportAsync();
        showMilliseconds.CheckedChanged += (_, _) => UpdateMillisecondsVisibility();
        foreach (var field in new[] { startBox, startMilliseconds, endBox, endMilliseconds })
            field.TextChanged += (_, _) => UpdateClipLength();
        LoadMatchDetails();
        foreach (var field in new[] { tournamentBox, roundBox, player1Box, character1Box, player2Box, character2Box })
            field.TextChanged += (_, _) => { detailsDirty = true; UpdateFilenamePreview(); };
        UpdateFilenamePreview();
        UpdateMillisecondsVisibility();
        SetBusy(false, statusLabel.Text);
        FormClosing += (_, e) =>
        {
            if (busy)
            {
                e.Cancel = true;
                MessageBox.Show(this, "Please wait for the current operation to finish.", Text, MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }
            if (!detailsDirty || detailsLoadFailed) return;
            try
            {
                detailsStore.Save(new MatchDetails(tournamentBox.Text, roundBox.Text, player1Box.Text,
                    character1Box.Text, player2Box.Text, character2Box.Text));
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or InvalidOperationException)
            {
                e.Cancel = MessageBox.Show(this, $"Could not save match details: {ex.Message}\n\nClose without saving them?",
                    Text, MessageBoxButtons.YesNo, MessageBoxIcon.Warning) == DialogResult.No;
            }
        };
    }

    private void LoadMatchDetails()
    {
        try
        {
            var details = detailsStore.Load();
            if (details is null) return;
            tournamentBox.Text = details.Tournament;
            roundBox.Text = details.Round;
            player1Box.Text = details.Player1;
            character1Box.Text = details.Character1;
            player2Box.Text = details.Player2;
            character2Box.Text = details.Character2;
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or System.Text.Json.JsonException)
        {
            detailsLoadFailed = true;
            Shown += (_, _) => MessageBox.Show(this,
                $"Could not load saved match details: {ex.Message}\n\nThe existing file will not be overwritten. Fix or move it and restart the app to save match details.",
                Text, MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }

    private void AddMatchRow(int row, string leftLabel, TextBox left, string rightLabel, TextBox right)
    {
        matchDetails.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        matchDetails.Controls.Add(new Label { Text = leftLabel, AutoSize = true, Margin = new Padding(0, 7, 3, 3) }, 0, row);
        matchDetails.Controls.Add(left, 1, row);
        matchDetails.Controls.Add(new Label { Text = rightLabel, AutoSize = true, Margin = new Padding(3, 7, 3, 3) }, 2, row);
        matchDetails.Controls.Add(right, 3, row);
    }

    private void UpdateFilenamePreview()
    {
        filenamePreview.Text = ExportFileName.Create(tournamentBox.Text, roundBox.Text, player1Box.Text,
            character1Box.Text, player2Box.Text, character2Box.Text);
        var count = ExportFileName.CharacterCount(filenamePreview.Text);
        filenameWarning.Visible = count > 100;
        filenameWarning.Text = $"Warning: filename is {count} characters (over 100).";
    }

    private static void AddRow(TableLayoutPanel layout, int row, string label, Control control)
    {
        layout.Controls.Add(new Label { Text = label, AutoSize = true, Margin = new Padding(0, 7, 8, 7) }, 0, row);
        control.Margin = new Padding(0, 4, 0, 4);
        layout.Controls.Add(control, 1, row);
    }

    private void AddTimeControls(FlowLayoutPanel panel, TextBox time, Label point, TextBox fraction, string name)
    {
        panel.Controls.Add(time);
        panel.Controls.Add(point);
        panel.Controls.Add(fraction);
        foreach (var adjustment in new[] { -5, 5 })
        {
            var button = new Button
            {
                Text = adjustment < 0 ? "- 5s" : "+ 5s",
                AccessibleName = $"{(adjustment < 0 ? "Subtract" : "Add")} 5 seconds {(adjustment < 0 ? "from" : "to")} {name} time",
                AutoSize = true,
            };
            button.Click += (_, _) => AdjustTime(time, fraction, adjustment);
            panel.Controls.Add(button);
        }
    }

    private void UpdateMillisecondsVisibility()
    {
        startDecimalPoint.Visible = showMilliseconds.Checked;
        endDecimalPoint.Visible = showMilliseconds.Checked;
        startMilliseconds.Visible = showMilliseconds.Checked;
        endMilliseconds.Visible = showMilliseconds.Checked;
        if (inputPath != null)
        {
            var formatted = Timecode.Format(duration);
            durationLabel.Text = $"Duration: {(showMilliseconds.Checked ? formatted : formatted[..^4])}";
        }
        UpdateClipLength();
    }

    private static string ReadTime(TextBox time, TextBox fraction) =>
        $"{time.Text.Trim()}.{fraction.Text.Trim()}";

    private static void SetTime(TextBox time, TextBox fraction, string formatted)
    {
        var separator = formatted.LastIndexOf('.');
        time.Text = formatted[..separator];
        fraction.Text = formatted[(separator + 1)..];
    }

    private void UpdateClipLength()
    {
        if (inputPath == null || !Timecode.TryGetClipRange(ReadTime(startBox, startMilliseconds),
            ReadTime(endBox, endMilliseconds), duration, out var start, out var end))
        {
            clipLengthLabel.Text = "Clip length: —";
            return;
        }

        var length = end - start;
        if (showMilliseconds.Checked)
            clipLengthLabel.Text = $"Clip length: {Timecode.Format(length)}";
        else
        {
            var rounded = decimal.Round(length, 0, MidpointRounding.AwayFromZero);
            var prefix = rounded == length ? "" : "~";
            clipLengthLabel.Text = $"Clip length: {prefix}{Timecode.Format(rounded)[..^4]}";
        }
    }

    private void AdjustTime(TextBox time, TextBox fraction, int adjustment)
    {
        if (!Timecode.TryAdjust(ReadTime(time, fraction), adjustment, duration, out var result))
        {
            MessageBox.Show(this, "Enter a valid time within the video duration before adjusting it.", Text, MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }
        SetTime(time, fraction, result);
    }

    private void SetBusy(bool value, string status)
    {
        busy = value;
        openButton.Enabled = !value;
        dropTarget.Enabled = !value;
        clearButton.Enabled = !value && inputPath != null;
        startControls.Enabled = !value && inputPath != null;
        endControls.Enabled = !value && inputPath != null;
        showMilliseconds.Enabled = !value;
        matchDetails.Enabled = !value;
        exportButton.Enabled = !value && inputPath != null;
        progress.Visible = value;
        statusLabel.Text = status;
    }

    private void ClearVideo()
    {
        inputPath = null;
        duration = 0;
        fileLabel.Text = "No video selected";
        durationLabel.Text = "Duration: —";
        SetTime(startBox, startMilliseconds, "00:00:00.000");
        endBox.Clear();
        endMilliseconds.Text = "000";
        SetBusy(false, "Choose an MP4 file to begin.");
    }

    private static string RequireTool(string name) =>
        MediaTools.FindExecutable(name) ?? throw new InvalidOperationException(
            $"{name} was not found. Place ffmpeg.exe and ffprobe.exe next to this app, set their folder in ffmpeg-directory.txt beside the app, or add it to PATH. See the setup instructions.");

    private async Task OpenAsync()
    {
        using var dialog = new OpenFileDialog { Filter = "MP4 video (*.mp4)|*.mp4", CheckFileExists = true, Multiselect = false };
        if (dialog.ShowDialog(this) != DialogResult.OK) return;
        await OpenVideoAsync(dialog.FileName);
    }

    private void ConfigureDropTarget(Control target)
    {
        target.AllowDrop = true;
        target.DragEnter += (_, e) =>
        {
            e.Effect = !busy && e.Data?.GetDataPresent(DataFormats.FileDrop) == true
                ? DragDropEffects.Copy : DragDropEffects.None;
        };
        target.DragDrop += async (_, e) =>
        {
            if (busy) return;
            if (e.Data?.GetData(DataFormats.FileDrop) is not string[] { Length: 1 } files)
            {
                MessageBox.Show(this, "Drop one MP4 video at a time.", Text, MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }
            await OpenVideoAsync(files[0]);
        };
    }

    private async Task OpenVideoAsync(string path)
    {
        if (!string.Equals(Path.GetExtension(path), ".mp4", StringComparison.OrdinalIgnoreCase) || !File.Exists(path))
        {
            MessageBox.Show(this, "Choose one existing .mp4 video.", Text, MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }

        progress.Style = ProgressBarStyle.Marquee;
        SetBusy(true, "Reading video information…");
        try
        {
            var videoDuration = await MediaTools.GetDurationAsync(RequireTool("ffprobe.exe"), path);
            RequireTool("ffmpeg.exe");
            inputPath = path;
            duration = videoDuration;
            fileLabel.Text = inputPath;
            UpdateMillisecondsVisibility();
            SetTime(startBox, startMilliseconds, "00:00:00.000");
            SetTime(endBox, endMilliseconds, Timecode.Format(duration));
            statusLabel.Text = "Ready to export.";
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or InvalidOperationException or System.ComponentModel.Win32Exception or System.Text.Json.JsonException)
        {
            statusLabel.Text = "Could not open video.";
            MessageBox.Show(this, ex.Message, Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        finally { SetBusy(false, statusLabel.Text); }
    }

    private async Task ExportAsync()
    {
        if (inputPath == null) return;
        if (!Timecode.TryGetClipRange(ReadTime(startBox, startMilliseconds),
            ReadTime(endBox, endMilliseconds), duration, out var start, out var end))
        {
            MessageBox.Show(this, "Enter valid times in HH:MM:SS format with 1–3 fractional digits. Show milliseconds to check hidden fractional values. Start must be before end, and end must not exceed the video duration.", Text, MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }

        if (!ExportFileName.IsValid(filenamePreview.Text))
        {
            MessageBox.Show(this, "The suggested filename must be at most 255 characters and cannot contain any of these characters: \\ / : * ? \" < > | or control characters. Please edit the match details.", Text, MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }

        using var dialog = new SaveFileDialog
        {
            Filter = "MP4 video (*.mp4)|*.mp4",
            DefaultExt = "mp4",
            AddExtension = true,
            OverwritePrompt = false,
            FileName = filenamePreview.Text,
        };
        if (dialog.ShowDialog(this) != DialogResult.OK) return;
        if (!string.Equals(Path.GetExtension(dialog.FileName), ".mp4", StringComparison.OrdinalIgnoreCase))
        {
            MessageBox.Show(this, "The output filename must end in .mp4.", Text, MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }
        if (File.Exists(dialog.FileName))
        {
            MessageBox.Show(this, "That file already exists. Choose a new filename; existing files are never overwritten.", Text, MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }

        var currentExport = ++exportId;
        progress.Style = ProgressBarStyle.Continuous;
        progress.Value = 0;
        SetBusy(true, "Exporting clip… 0%");
        try
        {
            var exportProgress = new Progress<int>(value =>
            {
                if (!busy || currentExport != exportId) return;
                progress.Value = value;
                statusLabel.Text = $"Exporting clip… {value}%";
            });
            await MediaTools.ExportAsync(RequireTool("ffmpeg.exe"), inputPath, dialog.FileName, start, end, exportProgress);
            statusLabel.Text = $"Export complete: {Path.GetFileName(dialog.FileName)}";
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or InvalidOperationException or System.ComponentModel.Win32Exception)
        {
            statusLabel.Text = "Export failed.";
            MessageBox.Show(this, ex.Message, Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        finally
        {
            exportId++;
            SetBusy(false, statusLabel.Text);
        }
    }
}
