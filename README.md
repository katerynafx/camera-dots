# Camera Dots

An interactive webcam experiment: the camera finds you in the frame and redraws you as fine rings, halftone dots, gooey blobs or ASCII characters on a clean colour background. Move the cursor through your body to scatter the dots. Click for a chord. A live settings panel tunes every part of the look and sound. Visual study 002, after [particle-blob](https://github.com/katerynafx/particle-blob) (FORM).

![Camera Dots screenshot](docs/screenshot.jpg)

Built with [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter) (selfie segmentation, v0.10.14) and [lil-gui](https://lil-gui.georgealways.com) (v0.19.2), bundled with [Vite](https://vite.dev). No audio files: all sound is synthesized live.

## Quick start

Requires Node 20+ and a webcam.

```bash
npm install
npm run dev        # http://localhost:5174 (particle-blob uses 5173)
```

Allow camera access, then click anywhere to start the sound. The camera only works on `localhost` or HTTPS. To try it with a video file instead of the camera, put it in `clips/` and open `http://localhost:5174/?src=/clips/me.mp4`.

| Command                 | What it does                                                  |
| ----------------------- | ------------------------------------------------------------- |
| `npm run dev`           | dev server with hot reload                                    |
| `npm run build`         | production build into `dist/` (relative paths, host anywhere) |
| `npm run preview`       | serve the production build                                    |
| `npm test`              | unit tests (settings, config consistency, framing, WAV)       |
| `npm run lint`          | ESLint                                                        |
| `npm run format`        | Prettier                                                      |
| `npm run docs`          | regenerate the settings table below from `config/*.json`      |
| `npm run render <clip>` | render video reels from a filmed clip (see below)             |

## Project layout

```
config/
  defaults.json     every default value (the single source of truth)
  controls.json     how each value appears in the panel: group, label, range, step
  presets.json      named looks: Fine rings (default), Blue squares, ASCII
src/
  main.js           entry: build the app, then start the loop (or record mode)
  app.js            wires camera, segmentation, dots, page, sound and panel together
  config/           settings.js (defaults < preset < saved < URL), constants.js (palettes, scales, fonts)
  vision/           source.js (camera / clip / frames), segmenter.js (MediaPipe mask + brightness)
  sim/              grid.js (dot grid, framing), pointer.js (cursor state)
  render/           dots.js (sample, physics and draw for every dot), page.js (word, labels, colours)
  audio/            graph.js (node graph), voices.js (bell, pluck), music.js (scales), engine.js
  ui/               panel.js (settings panel from controls.json), keys.js (shortcuts)
  record/           ?record=1 mode: drawn cursor, offline audio, WAV encoder
  styles/main.css
scripts/            render.mjs (video reels), gen-settings-docs.js
tests/              vitest
docs/               ARCHITECTURE.md, RECORDING.md, screenshot
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the pieces fit together.

## How it works

1. **Person mask:** every camera frame goes through MediaPipe's selfie segmenter, which gives a 0..1 "is this a person" value per pixel.
2. **Dot grid:** the screen is a grid of dots (`spacing`). Each dot samples the mask and the camera brightness at its spot. Dots outside the person disappear; inside, darker areas get bigger dots (`contrast`, `bright = big`). Framing (`zoom`, `move`) places the person anywhere on screen.
3. **Physics:** each dot sits on a spring at its grid position. The cursor repels, attracts or swirls them, and fast swipes drag them along.
4. **Drawing:** all dots are drawn on one 2D canvas as rings, circles, squares, diamonds or ASCII characters. **Blob** mode runs the canvas through an SVG "goo" filter so neighbouring dots melt together.
5. **Page:** a giant word ("BODY") with side captions sits behind the canvas, in the same layout as FORM. Dots can invert where they cross the letters.

## Sound

Everything is **synthesized live with the Web Audio API**: no samples, no files. Sound is off by default; press **Sound off/on** (browsers block audio before a click).

- **Body drone:** detuned saws through a resonant low-pass filter. It fades in when you are in frame, pans to where you stand, and opens up (gets brighter) when you move.
- **Movement bells:** moving your body plays bell notes from the chosen scale. Movement higher in the frame plays higher notes, and faster movement plays more of them.
- **Mouse plucks:** the cursor brushing through your dots plays short plucked notes; pitch follows the cursor height, pan follows its x position.
- **Click chord:** three quick bell notes.
- Scales: major / minor pentatonic, dorian, lydian, whole tone, japanese; any root note.

All sound goes through a generated convolution reverb and a compressor.

## Settings

Press **Settings** (bottom right) or `g`.

- Every change is **saved automatically** in this browser (localStorage) and restored on the next visit. **Reset to default** clears it.
- **Presets** (top of the panel): Fine rings (default), Blue squares, ASCII. Add your own in `config/presets.json`.
- **Copy settings (JSON)** copies the current values. Paste them over `config/defaults.json` to make them the new defaults, then run `npm run docs`.
- Any value can also be set from the URL, e.g. `?spacing=15&shape=square` or `?preset=ASCII`. URL values win over saved ones.

Keys: `1` dots, `2` blob, `space` next palette, `c` camera colours, `b` show background, `w` word, `m` mute, `s` save image, `+`/`-` density, `g` settings.

To add or change a setting, edit `config/defaults.json` (value) and `config/controls.json` (panel entry), and read it from `params` in the code. A test checks that the two files stay in sync.

### Current default settings

<details>
<summary>Show values</summary>

<!-- prettier-ignore-start -->
<!-- settings:start -->

| Group | Setting | Value |
|---|---|---|
| **Dots** | spacing | 5 |
|  | dotSize (size) | 0.76 |
|  | shape | `ring` |
|  | contrast (brightness to size) | 0.98 |
|  | invert (bright = big) | off |
|  | threshold (person threshold) | 0.75 |
|  | response (smoothing) | 0.18 |
| **ASCII** | asciiChars (characters (light to dense)) | ` .:-=+*#%@` |
|  | asciiFont (font) | `Menlo` |
|  | asciiBold (bold) | off |
| **Look** | mode | `dots` |
|  | gooBlur (blob softness) | 11.5 |
|  | palette | `night` |
|  | bg (background) | `#0a208f` |
|  | ink (dots) | `#f2efe9` |
|  | camColor (camera colors) | off |
|  | showAll (show background) | off |
|  | mirror | on |
| **Framing** | camZoom (zoom) | 1 |
|  | camX (move left / right) | 0 |
|  | camY (move up / down) | 0 |
| **Text** | word (big word) | `BODY` |
|  | showWord (show word) | on |
|  | font | `Arial Black` |
|  | weight | 900 |
|  | italic | off |
|  | uppercase | off |
|  | wordScale (size) | 0.86 |
|  | tracking (letter spacing) | 0 |
|  | lineHeight (line height) | 1 |
|  | offsetY (move up / down) | 0 |
|  | wordOpacity (opacity) | 0 |
|  | outline (outline only) | off |
|  | outlineWidth (outline width) | 5.5 |
|  | wordOwnColor (own color) | on |
|  | wordColor (word color) | `#000000` |
|  | wordInvert (invert dots over word) | off |
| **Page** | showLabels (show labels) | on |
|  | num (number) | `02` |
|  | title | `Camera experiment` |
|  | capLeft (left caption ( / = new line)) | `Realtime / Camera / MediaPipe` |
|  | capRight (right caption) | `Interactive / Visual study / 002` |
| **Mouse** | mouseMode (mode) | `repel` |
|  | mouseRadius (radius) | 79 |
|  | mouseForce (force) | 2.1 |
|  | spring (spring back) | 0.15 |
|  | damping | 0.76 |
| **Sound** | sound (on) | off |
|  | volume | 0.6 |
|  | droneVol (body drone) | 0.02 |
|  | notesVol (movement bells) | 0.6 |
|  | plucksVol (mouse plucks) | 0.6 |
|  | reverb | 0.71 |
|  | sensitivity (motion sensitivity) | 0.8 |
|  | root | `C` |
|  | scale | `lydian` |

<!-- settings:end -->
<!-- prettier-ignore-end -->

</details>

## Recording reels

`npm run render` turns a filmed clip into finished reels: the clip is extracted to frames and played through the page frame by frame (`?record=1`), a scripted cursor pushes the dots and clicks, and the soundtrack is rendered offline to match. Each run writes horizontal (1920x1080) and vertical (1080x1920) MP4s, with and without a drawn cursor. Needs `ffmpeg` and Google Chrome.

```bash
npm run render -- clips/me-16x9.mp4 --v clips/me-9x16.mp4 --name me \
  --hq "camZoom=0.78&camY=0.04" --vq "camZoom=0.85&camY=0.05"
```

See [docs/RECORDING.md](docs/RECORDING.md) for all options and filming tips.

## Notes

- `clips/` (source footage) and `.render/` (temporary frames) are git-ignored.
- Lower the dot density (bigger `spacing`) if it runs slowly; fine rings and ASCII are the heaviest.
