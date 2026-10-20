import { clearSaved, createDefaults, loadSettings, presetSettings, writeSaved } from './config/settings.js';
import { Source } from './vision/source.js';
import { createSegmenter, Frame } from './vision/segmenter.js';
import { Grid } from './sim/grid.js';
import { Pointer } from './sim/pointer.js';
import { stepDots } from './render/dots.js';
import { createPage } from './render/page.js';
import { createAudio } from './audio/engine.js';
import { createPanel } from './ui/panel.js';
import { installKeys } from './ui/keys.js';
import { ASCII_SETS } from './config/constants.js';

const $ = (id) => document.getElementById(id);

/** Wire camera, segmentation, dots, page, sound and the settings panel together. */
export function createApp({ search = location.search } = {}) {
  const query = new URLSearchParams(search);
  const record = query.has('record');
  const params = loadSettings({ search, record });

  const els = {
    video: $('video'),
    canvas: $('c'),
    word: $('word'),
    gooBlur: $('gooBlur'),
    capL: $('capL'),
    capR: $('capR'),
    num: $('num'),
    title: $('title'),
    hint: $('hint'),
    live: $('live'),
    soundBtn: $('soundBtn'),
    setBtn: $('setBtn'),
  };
  const ctx = els.canvas.getContext('2d');
  const source = new Source(els.video);
  const frame = new Frame();
  const grid = new Grid();
  const pointer = new Pointer();
  const page = createPage(params, els);
  const audio = createAudio(params, { record });
  let segmenter = null,
    seen = false,
    saveTimer = 0;

  const app = {
    params,
    source,
    frame,
    grid,
    pointer,
    page,
    audio,
    W: 0,
    H: 0,
    body: { cx: 0.5, cy: 0.5, presence: 0 },
  };

  app.rebuild = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    app.W = innerWidth;
    app.H = innerHeight;
    els.canvas.width = app.W * dpr;
    els.canvas.height = app.H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    grid.build(app.W, app.H, params.spacing);
    grid.map(params, source.width, source.height);
    page.fitWord();
  };

  app.framing = () => grid.map(params, source.width, source.height);

  /** One frame: new camera picture (if any) -> dots -> page status -> sound. */
  app.step = (now) => {
    if (!segmenter) return;
    const fresh = frame.read(source, segmenter, record ? audio.time * 1000 + 1 : performance.now());
    const stats = stepDots(ctx, { grid, frame, pointer, params, color: page.drawColor, fresh });
    if (fresh) {
      const here = stats.presence > 0.01;
      els.live.classList.toggle('on', here);
      if (here !== seen) {
        seen = here;
        els.hint.textContent = here ? 'Move your cursor' : 'Step into the frame';
      }
    }
    if (stats.presence > 0) Object.assign(app.body, { cx: stats.cx, cy: stats.cy });
    app.body.presence = stats.presence;
    audio.drive(stats, pointer, app.W, app.H, now);
  };

  /** Open the camera / clip / frames and load the segmenter. */
  app.start = async () => {
    try {
      if (query.get('frames')) await source.openFrames(query.get('frames'));
      else if (query.get('src')) await source.openClip(query.get('src'));
      else await source.openCamera();
    } catch (err) {
      els.hint.textContent = 'Camera not available';
      console.error(err);
      return false;
    }
    els.hint.textContent = 'Loading person detection';
    segmenter = await createSegmenter();
    els.hint.textContent = 'Step into the frame';
    frame.setup(source);
    app.framing();
    return true;
  };

  // ----- settings changes -----
  app.changed = () => {
    if (record) return;
    panel?.refresh();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => writeSaved(params), 200);
  };

  const updateSoundButton = () => {
    const on = audio.running && params.sound;
    els.soundBtn.textContent = on ? 'Sound on' : 'Sound off';
    els.soundBtn.setAttribute('aria-pressed', on);
  };
  app.soundChanged = () => {
    audio.update();
    updateSoundButton();
  };

  const applyAll = () => {
    app.rebuild();
    page.applyAll();
    app.soundChanged();
  };

  let panel = null;
  if (!record) {
    panel = createPanel(
      params,
      {
        rebuild: app.rebuild,
        framing: app.framing,
        mode: page.mode,
        palette: () => {
          page.palette();
          panel.refresh();
        },
        colors: page.colors,
        blend: page.blend,
        word: page.fitWord,
        font: () => {
          page.fitWord();
          page.loadFont();
        },
        page: page.page,
        labels: page.labels,
        sound: app.soundChanged,
        preset: (name) => {
          Object.assign(params, presetSettings(name));
          panel.refresh();
          applyAll();
        },
        asciiSet: (name) => {
          params.asciiChars = ASCII_SETS[name];
          params.shape = 'ascii';
          panel.refresh();
        },
        copy: (ctl) => {
          navigator.clipboard?.writeText(JSON.stringify(params, null, 2));
          ctl.name('Copied');
          setTimeout(() => ctl.name('copy settings (json)'), 1500);
        },
        reset: () => {
          Object.assign(params, createDefaults());
          clearSaved();
          panel.refresh();
          applyAll();
        },
        screenshot: page.screenshot,
      },
      { onAnyChange: app.changed },
    );
  }

  app.togglePanel = () => {
    if (panel) els.setBtn.setAttribute('aria-pressed', panel.toggle());
  };

  // ----- input -----
  if (record) els.soundBtn.style.display = els.setBtn.style.display = 'none';
  else {
    addEventListener('pointermove', (e) => pointer.moveTo(e.clientX, e.clientY));
    addEventListener('pointerdown', (e) => {
      if (e.target === els.soundBtn) return; // the button handles sound itself
      audio.start();
      updateSoundButton();
      if (e.target !== els.canvas) return;
      pointer.down = true;
      audio.chord(e.clientX, e.clientY, app.W, app.H); // click = small chord
    });
    addEventListener('pointerup', () => (pointer.down = false));
    document.addEventListener('pointerleave', () => pointer.leave());
    els.soundBtn.addEventListener('click', () => {
      if (!audio.running) {
        params.sound = true;
        audio.start();
      } else params.sound = !params.sound;
      app.soundChanged();
      app.changed();
    });
    els.setBtn.addEventListener('click', app.togglePanel);
    installKeys(app);
  }
  addEventListener('resize', app.rebuild);

  app.rebuild();
  page.applyAll();
  updateSoundButton();
  return app;
}

/** Real-time mode: start the camera, then step every animation frame. */
export async function startLoop(app) {
  if (!(await app.start())) return;
  const loop = (now) => {
    app.step(now);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
