import { createRecordCursor } from './cursor.js';
import { encodeWav, toBase64 } from './wav.js';

/**
 * `?record=1&frames=<dir>`: no real-time loop; scripts/render.mjs drives the page through
 * window.__warm / __tick / __cursor / __renderAudio. See docs/RECORDING.md.
 */
export function installRecordMode(app) {
  const { params, audio, pointer } = app;
  document.body.classList.add('rec');
  document.body.classList.toggle('tall', innerHeight > innerWidth);
  params.sound = true;
  const cursor = createRecordCursor();

  // settle the dots on the first frame so the reel starts with the full figure
  window.__warm = () => {
    for (let k = 0; k < 120; k++) app.step(0);
    audio.clearLog();
  };

  window.__cursor = (on) => cursor.setVisible(on);

  // one video frame: load clip frame `frame`, move the cursor (nx, ny 0..1 or null), step physics twice
  window.__tick = async (t, nx, ny, click, dt, frame) => {
    audio.time = t;
    await app.source.loadFrame(frame);
    const away = nx == null;
    if (away) pointer.leave();
    else pointer.moveTo(nx * app.W, ny * app.H);
    pointer.down = !!click;
    if (click && !away) audio.chord(pointer.x, pointer.y, app.W, app.H);
    app.step(t * 1000);
    app.step(t * 1000 + dt * 500);
    cursor.show(away ? null : pointer.x, away ? null : pointer.y, dt, click);
    return { ...app.body };
  };

  // the logged sound rendered offline, as a base64 16-bit stereo WAV
  window.__renderAudio = async (duration) => {
    const buf = await audio.renderOffline(duration);
    return toBase64(encodeWav(buf.getChannelData(0), buf.getChannelData(1), buf.sampleRate));
  };

  app.start().then(() => (window.__ready = true));
}
