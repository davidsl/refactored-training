# Refactored Training

A React, TypeScript, and Vite application with an ArcGIS map, Minesweeper, a leaderboard, and several interactive demos and games.

## Windows video editor

The separate `VideoEditor` Windows app cuts a local MP4 into another MP4 without uploading it or re-encoding it. Open a video using the button or by dropping one MP4 on the drop target. It reads and writes files incrementally, making it suitable for long videos. Enter start and end times as `HH:MM:SS`; hours can exceed 23. The requested clip length updates as the times change. Use **Show milliseconds** to edit fractional seconds; their values are retained when hidden, and the clip length is rounded when necessary. The five-second buttons adjust either time, stopping at zero and the video duration. Fast stream-copy cuts are keyframe-dependent, so the actual beginning and end may differ from the requested timestamps. The first video stream and all audio streams are included; other streams are not copied.

Select **Clear video** to remove the current selection and reset the timestamps without changing the source file.

Enter the tournament, round, player names, and characters to update the suggested export filename. **Swap players** exchanges both names and characters. Blank fields appear as placeholders. A warning appears when the suggested filename, including `.mp4`, exceeds 100 characters; it does not prevent export. The save dialog still lets you change the filename or destination; Windows-invalid filename characters must be removed from the match details first. Match details stay in the form when changing or clearing the input video and are saved on exit in `%LOCALAPPDATA%\SimpleVideoEditor\match-details.json`. During export, the progress bar is an estimate based on processed video time; the final filename appears in the status when the file is ready.

To run it from source on Windows:

1. Install the .NET 10 SDK.
2. Obtain a Windows FFmpeg build containing both `ffmpeg.exe` and `ffprobe.exe` (see [FFmpeg downloads](https://ffmpeg.org/download.html)), and put their folder on `PATH`.
3. Run `dotnet run --project VideoEditor`.

To make a portable Windows x64 build, run:

```powershell
dotnet publish VideoEditor\VideoEditor.csproj -c Release -r win-x64 --self-contained true
```

Copy `ffmpeg.exe` and `ffprobe.exe` from a self-contained FFmpeg build into `VideoEditor\bin\Release\net10.0-windows\win-x64\publish` beside `VideoEditor.exe`, and distribute that folder. Alternatively, create `ffmpeg-directory.txt` beside the executable containing the absolute path to a folder with both tools; this works regardless of how the app is launched. The app searches beside itself first, then the configured folder, then `PATH`. An invalid configured folder produces an error. Follow the FFmpeg build's license and distribution requirements. Existing output files are never overwritten; failed exports do not leave a finished output file.

Run the editor's timestamp and FFmpeg integration tests with:

```powershell
dotnet run --project VideoEditor.Tests -- "C:\path\to\ffmpeg\bin"
```

Omit the path to run only the timestamp tests.

## Requirements

- Node.js 22.19 or newer (required by the local HTTPS certificate plugin)
- npm

## Start locally

```sh
npm ci
npm run dev
```

Open the HTTPS URL printed by Vite. The development server uses `vite-plugin-mkcert` to create a locally trusted certificate. On first start, allow the plugin to install its local certificate authority. If the browser still reports a certificate warning, check the Vite output and confirm the local CA is trusted by the current user.

## API configuration

The leaderboard and Minesweeper results use the `GameResults` API. By default, requests go to the same origin. To use a separate backend, create `.env.local` in the project root:

```dotenv
VITE_API_BASE_URL=https://localhost:7164
```

The backend must be running and its HTTPS certificate trusted by the browser. If it is unavailable, the leaderboard shows a retry action and game-result requests surface an error alert.

Serotonin Farm stores progress locally. If the save cannot be read or written, the game warns that the current session will not be saved; an unreadable existing save is left untouched.

## Routes

- `/` - Field Investigator map game with regional location packs, search, and location controls
- `/about` - About page
- `/game` - Minesweeper and custom board settings
- `/leaderboard` - Wins, statistics, and board categories
- `/clicking-game` - Serotonin Farm
- `/spy-game` - Top Secret Spies
- `/table` - Reusable table demo
- `/styling-examples` - Component and motion examples

In Field Investigator, guesses must be within 100 metres of the active note and within the selected difficulty's on-screen hit radius.

## Checks

```sh
npm test
npm run test:e2e
npm run lint
npm run build
```

The unit suite uses Vitest. End-to-end checks use Playwright and start their own Vite server on port `5180`. Install Chromium once if needed:

```sh
npx playwright install chromium
```

The map browser checks require network access to ArcGIS services. The leaderboard browser checks intercept API requests and do not modify real records. The GitHub Pages workflow runs lint, unit tests, the build, and browser tests with Node 24 on pull requests and before deployment.

## Build and deployment

```sh
npm run build
npm run preview
```

The build is configured for deployment under `/refactored-training/`. If deploying at a different path, update `base` in `vite.config.ts` and ensure the host serves the app's fallback page for client-side routes.

The Pages workflow currently deploys pushes to `master`; the Azure API workflow currently targets `main`. Confirm the intended release branch before changing either trigger. For a separate API, set the GitHub Actions repository variable `VITE_API_BASE_URL` to its public HTTPS origin before building, and allow the deployed frontend origin in the API's CORS settings. An unset variable uses the frontend origin. Vite embeds this value in the public build; never put credentials in it. See `../RefactoredWebapi/DEPLOYMENT_TODO.md` for Azure prerequisites.

Before a release, verify a direct visit and refresh on a nested route, the map and its assets, and leaderboard loading from the configured API. Use isolated test data and obtain authorization before testing API writes. If a release fails, redeploy a previously verified artifact or commit using the host's normal release process.
