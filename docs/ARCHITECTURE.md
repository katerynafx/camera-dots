# Architecture

## Frame pipeline

`app.js → step(now)` runs once per animation frame:

1. `Frame.read` (vision/segmenter.js) checks whether the source has a new picture. If so, MediaPipe's selfie segmenter returns a person mask (0..1 per pixel) and a 160 px wide copy of the picture is read back for brightness and colour.
2. `stepDots` (render/dots.js) loops over every dot once: it samples the mask and brightness at the dot's home cell (via the `u`, `v` lookup that `Grid.map` precomputed for the current framing), eases the dot radius toward its target, moves the dot (spring home plus cursor force) and draws it. It returns frame stats: how much of the screen is person, where the body is, how much and where it moved, and whether the cursor touched it.
3. The page shows the live dot and the hint ("Step into the frame" / "Move your cursor").
4. `audio.drive` turns the stats into sound.

Dots are drawn into one path per frame (one `fill` or `stroke`) unless camera colours are on, which needs a fill per dot.

## Settings

`config/defaults.json` is a flat `{ key: value }` map. Flat keys keep `localStorage` and `?key=value` URLs simple.
`config/controls.json` describes the panel: folders, labels, ranges, option lists (by name, from `src/config/constants.js`) and the names of handlers (`onChange`, `action`) that `app.js` supplies to `ui/panel.js`.
`config/presets.json` holds named looks as differences from the defaults.
Precedence at startup: defaults (+ `?preset=`) < localStorage < URL query (`src/config/settings.js`). Record mode skips localStorage so videos only depend on the URL.

## Framing

`Grid.map` maps every screen cell to a point of the source picture: "cover" fit (crop the longer side), then the framing zoom around the screen centre and shift. Cells outside the picture are empty, except below it, where the bottom row repeats so the shoulders still run off the bottom edge when zoomed out.

## Audio

`audio/graph.js` builds the node graph once: voices → master + convolution reverb → compressor, plus the body drone (two detuned saws and a sub through a resonant low-pass and a panner). `voices.js` are the one-shot instruments, `music.js` maps screen height to scale notes, and `engine.js` owns the lifecycle and the per-frame mapping. In record mode the engine logs every note and drone change with its time instead of playing it; `renderOffline` replays the log on an `OfflineAudioContext`.

## Record mode

See [RECORDING.md](RECORDING.md). The clip is fed as numbered JPG frames rather than a seeking `<video>`, because headless Chrome does not repaint a paused video after a seek.
