# Recording videos

```bash
npm run render -- <clip> [--v <vertical clip>] [--name <name>] [--hq "<settings>"] [--vq "<settings>"]
                         [--fps 30] [--dur 20] [--start 0] [--out <dir>] [--formats h,v] [--keep]
```

- `<clip>` is used for every format; `--v` gives the vertical reels their own 9:16 clip (otherwise the wide clip is centre-cropped).
- `--hq` / `--vq`: page settings for the horizontal / vertical reels in URL-query form, e.g. `"preset=Blue%20squares&camZoom=0.78&camY=0.04&showWord=false"`. Any key from `config/defaults.json` works, plus `preset`.
- Output: `<name>-horizontal.mp4`, `-horizontal-cursor.mp4`, `-vertical.mp4`, `-vertical-cursor.mp4` (H.264, AAC, loudness-normalised) in `--out` (default `~/knowledgebase/videos/camera-dots/`).
- Needs `ffmpeg` / `ffprobe` on the PATH and Google Chrome in `/Applications`. `puppeteer-core` drives Chrome; no browser is downloaded.

## How it works

1. ffmpeg extracts the clip to `.render/src-h/00000.jpg ...` at the output frame rate.
2. The script starts the Vite dev server and opens `/?record=1&frames=/.render/src-h&<settings>` at 1920x1080 or 1080x1920.
3. `window.__warm()` settles the dots on the first frame.
4. For every frame: `window.__tick(t, nx, ny, click, dt, frame)` loads that clip frame, moves the scripted cursor (it wanders around the body and clicks every 4.5 s) and steps the page twice. The page is screenshotted twice: with the drawn cursor and, after `window.__cursor(false)`, without it.
5. `window.__renderAudio(duration)` renders the logged sound offline and returns a base64 WAV.
6. ffmpeg muxes frames and sound.

## Filming tips

15 to 30 s, plain wall behind, even light, the person centred with space around them, slow movement. A head-and-shoulders framing like a webcam call works best; generate or film a separate 9:16 clip for the vertical reels.
