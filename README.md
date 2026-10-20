# Camera Dots

An interactive webcam experiment: the camera finds you in the frame and redraws you as halftone dots, rings, gooey blobs or ASCII characters on a clean colour background. Move the cursor through your body to scatter the dots. Click for a chord. A live settings panel tunes every part of the look and sound. Visual study 002, after [particle-blob](https://github.com/katerynafx/particle-blob) (FORM).

![Camera Dots screenshot](docs/screenshot.jpg)

Built with [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter) (selfie segmentation, v0.10.14) and [lil-gui](https://lil-gui.georgealways.com) (v0.19.2), both from a CDN. One HTML file, no build step. No audio files: all sound is synthesized live.

## Quick start

```bash
python3 -m http.server 8123     # or: npm run serve
```

Open http://localhost:8123 and allow camera access. The camera only works on `localhost` or HTTPS, not when the file is opened directly. Click anywhere to start the sound.

To try it with a video file instead of the camera: `http://localhost:8123/?src=clips/me.mp4`.

## How it works

1. **Person mask:** every camera frame goes through MediaPipe's selfie segmenter, which gives a 0..1 "is this a person" value per pixel.
2. **Dot grid:** the screen is a grid of dots (`spacing`). Each dot samples the mask and the camera brightness at its spot. Dots outside the person disappear; inside, darker areas get bigger dots (`contrast`, `bright = big`).
3. **Physics:** each dot sits on a spring at its grid position. The cursor repels, attracts or swirls them, and fast swipes drag them along.
4. **Drawing:** all dots are drawn on one 2D canvas as circles, squares, diamonds, rings or ASCII characters. **Blob** mode runs the canvas through an SVG "goo" filter so neighbouring dots melt together.
5. **Page:** a giant word ("BODY") with side captions sits behind the canvas, in the same layout as FORM. Dots can invert where they cross the letters.

## Sound

Everything is **synthesized live with the Web Audio API**. Browsers block audio until the first click, so click anywhere or press **Sound on/off**.

- **Body drone:** detuned saws through a resonant low-pass filter. It fades in when you are in frame, pans to where you stand, and opens up (gets brighter) when you move.
- **Movement bells:** moving your body plays bell notes from the chosen scale. Movement higher in the frame plays higher notes, and faster movement plays more of them.
- **Mouse plucks:** the cursor brushing through your dots plays short plucked notes; pitch follows the cursor height, pan follows its x position.
- **Click chord:** three quick bell notes.
- Scales: major / minor pentatonic, dorian, lydian, whole tone, japanese; any root note.

All sound goes through a generated convolution reverb and a compressor.

## Settings

Press **Settings** (bottom right) or `g`.

- Every change is **saved automatically** in this browser (localStorage) and restored on the next visit. **Reset to default** clears it.
- **Presets:** Blue squares (default), ASCII, Fine rings.
- **Copy settings (JSON)** copies the current values; paste them over `DEFAULTS` (or into `PRESETS`) in `index.html` to make them permanent.
- Any value can be set from the URL, e.g. `?spacing=15&shape=ring` or `?preset=ASCII`. URL values win over saved ones.

Keys: `1` dots, `2` blob, `space` next palette, `c` camera colours, `b` show background, `w` word, `m` mute, `s` save image, `+`/`-` density, `g` settings.

### Current default settings

<details>
<summary>Show values</summary>

| Group | Setting | Value |
|---|---|---|
| **dots** | spacing | `11` |
|  | dotSize | `0.56` |
|  | shape | `square` |
|  | contrast | `0.83` |
|  | invert | `false` |
|  | threshold | `0.79` |
|  | response | `0.06` |
| **ascii shape** | asciiChars | ` .:-=+*#%@` |
|  | asciiFont | `Menlo` |
|  | asciiBold | `false` |
| **look** | mode | `dots` |
|  | gooBlur | `11.5` |
|  | palette | `night` |
|  | bg | `#0a208f` |
|  | ink | `#f2efe9` |
|  | camColor | `false` |
|  | showAll | `false` |
|  | mirror | `true` |
| **camera framing** | camZoom | `1` |
|  | camX | `0` |
|  | camY | `0` |
| **page** | showLabels | `true` |
|  | num | `02` |
|  | title | `Camera experiment` |
|  | capLeft | `Realtime / Camera / MediaPipe` |
|  | capRight | `Interactive / Visual study / 002` |
| **text (the big word)** | word | `BODY` |
|  | showWord | `true` |
|  | wordInvert | `false` |
|  | font | `Arial Black` |
|  | weight | `900` |
|  | italic | `false` |
|  | uppercase | `true` |
|  | wordScale | `1` |
|  | tracking | `0` |
|  | lineHeight | `0.8` |
|  | offsetY | `0` |
|  | wordOwnColor | `true` |
|  | wordColor | `#000000` |
|  | wordOpacity | `0.2` |
|  | outline | `false` |
|  | outlineWidth | `5.5` |
| **mouse** | mouseMode | `repel` |
|  | mouseRadius | `136` |
|  | mouseForce | `1.4` |
|  | spring | `0.15` |
|  | damping | `0.76` |
| **sound** | sound | `true` |
|  | volume | `0.6` |
|  | droneVol | `0.02` |
|  | notesVol | `0.6` |
|  | plucksVol | `0.6` |
|  | reverb | `0.71` |
|  | sensitivity | `0.63` |
|  | root | `C` |
|  | scale | `lydian` |

</details>

## Recording reels

`tools/render.mjs` turns a filmed clip into finished reels: the clip is played through the page frame by frame (`?record=1`), a scripted cursor pushes the dots and clicks, and the soundtrack is rendered offline to match. Each run writes horizontal (1920x1080) and vertical (1080x1920) MP4s, with and without a drawn cursor.

```bash
npm install          # puppeteer-core, drives your installed Google Chrome
node tools/render.mjs clips/me-16x9.mp4 --v clips/me-9x16.mp4 --name me \
  --hq "camZoom=0.78&camY=0.04&spacing=15&showWord=false&contrast=0.45" \
  --vq "camZoom=0.85&camY=0.05&spacing=14&showWord=false&contrast=0.45"
```

- `--v` gives the vertical reels their own 9:16 clip (otherwise the wide clip is cropped).
- `--hq` / `--vq` are page settings for each format, in URL-query form.
- `--dur`, `--start`, `--fps`, `--out`, `--formats h,v`.
- Needs `ffmpeg` on the PATH. Output goes to `~/knowledgebase/videos/camera-dots/` by default.

For best results film 15 to 30 s against a plain wall with even light, with space around you, and move slowly.

## Notes

- `clips/` (source footage) and `.render/` (temporary frames) are git-ignored.
- Lower the dot density (bigger `spacing`) if it runs slowly; ASCII mode is the heaviest.
