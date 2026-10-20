/* global window, document -- used inside page.evaluate() callbacks, which run in the browser */
// Render reels from a filmed clip: the clip plays through the page frame by frame
// (?record=1), a scripted cursor pushes the dots, the sound is rendered offline.
//
//   node scripts/render.mjs <clip> [--v <vertical clip>] [--hq "camZoom=0.8&spacing=15"] [--vq "..."]
//                         [--fps 30] [--dur 20] [--start 0] [--out <dir>] [--name <name>] [--formats h,v]
//
// --hq / --vq: page settings for the horizontal / vertical reels, as URL query (any Settings key).
//
// <clip> is used for every format; --v gives the vertical reels their own 9:16 clip.
//
// Writes <name>-horizontal.mp4, -horizontal-cursor.mp4, -vertical.mp4, -vertical-cursor.mp4.
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { basename, extname, join, resolve, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 8124;

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? args[i + 1] : def;
};
const clip = args.find((a) => !a.startsWith('--') && !args[args.indexOf(a) - 1]?.startsWith('--'));
if (!clip) {
  console.error('usage: node scripts/render.mjs <clip> [--fps 30] [--dur 20] [--start 0] [--out dir]');
  process.exit(1);
}
const fps = +opt('fps', 30);
const start = +opt('start', 0);
const name = opt('name', basename(clip, extname(clip)));
const outDir = resolve(opt('out', join(homedir(), 'knowledgebase/videos/camera-dots')));
const formats = opt('formats', 'h,v').split(',');
const work = join(ROOT, '.render');

const FORMATS = { h: { tag: 'horizontal', w: 1920, h: 1080 }, v: { tag: 'vertical', w: 1080, h: 1920 } };

// 1. normalise the clips: H.264, every frame a keyframe (exact, fast seeking), no audio
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
mkdirSync(outDir, { recursive: true });
const durArg = opt('dur') ? ['-t', opt('dur')] : [];
// clip -> numbered JPG frames at the output frame rate (the page reads one per video frame)
function prepare(input, dir) {
  mkdirSync(join(work, dir), { recursive: true });
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-ss',
    String(start),
    '-i',
    resolve(input),
    ...durArg,
    '-vf',
    `scale='if(gt(iw,ih),min(1280,iw),-2)':'if(gt(iw,ih),-2,min(1280,ih))',fps=${fps}`,
    '-q:v',
    '2',
    '-start_number',
    '0',
    join(work, dir, '%05d.jpg'),
  ]);
  const frames = readdirSync(join(work, dir)).filter((f) => f.endsWith('.jpg')).length;
  console.log(`clip ${basename(input)}: ${frames} frames at ${fps} fps (${(frames / fps).toFixed(2)} s)`);
  return { dir, frames };
}
const sources = { h: prepare(clip, 'src-h') };
sources.v = opt('v') ? prepare(opt('v'), 'src-v') : sources.h;

// 2. Vite dev server for the page (serves .render/ frames from the project root too)
const server = spawn(join(ROOT, 'node_modules/.bin/vite'), ['--port', String(PORT), '--strictPort'], {
  cwd: ROOT,
  stdio: 'ignore',
});
for (let i = 0; ; i++) {
  try {
    if ((await fetch(`http://localhost:${PORT}/`)).ok) break;
  } catch {
    /* not up yet */
  }
  if (i > 100) throw new Error('vite dev server did not start');
  await new Promise((ok) => setTimeout(ok, 200));
}

// cursor: wanders around the body, sweeping through it, with a click every ~4.5 s
function makeCursor(aspect) {
  let x = -0.1,
    y = 0.6,
    bx = 0.5,
    by = 0.5;
  const ampX = aspect > 1 ? 0.2 : 0.32,
    ampY = aspect > 1 ? 0.26 : 0.18;
  return (t, body) => {
    if (body.presence > 0.005) {
      bx += (body.cx - bx) * 0.05;
      by += (body.cy - by) * 0.05;
    }
    if (t < 0.8) return { nx: null, ny: null, click: false }; // enter after a moment
    const tx = bx + ampX * Math.sin(t * 0.9) + 0.07 * Math.sin(t * 2.3 + 1);
    const ty = by + ampY * Math.sin(t * 0.63 + 1) + 0.05 * Math.sin(t * 1.7);
    const k = t < 2 ? 0.05 : 0.12;
    x += (tx - x) * k;
    y += (ty - y) * k;
    const click = Math.abs((t - 3) % 4.5) < 0.5 / fps && t > 2.5;
    return { nx: Math.min(0.97, Math.max(0.03, x)), ny: Math.min(0.97, Math.max(0.03, y)), click };
  };
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--enable-unsafe-swiftshader'],
});
try {
  for (const f of formats) {
    const { tag, w, h } = FORMATS[f];
    const { dir: srcDir, frames } = sources[f];
    const page = await browser.newPage();
    page.on('console', (m) => {
      if (m.type() === 'error') console.log('  page:', m.text());
    });
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
    await page.goto(`http://localhost:${PORT}/?record=1&frames=/.render/${srcDir}&${opt(f + 'q', '')}`);
    await page.waitForFunction('window.__ready === true', { timeout: 120000 });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => window.__warm());

    const dirs = { cursor: join(work, `${tag}-cursor`), clean: join(work, `${tag}-clean`) };
    Object.values(dirs).forEach((d) => mkdirSync(d, { recursive: true }));
    const cursor = makeCursor(w / h);
    let body = { cx: 0.5, cy: 0.5, presence: 0 };
    const t0 = Date.now();
    for (let i = 0; i < frames; i++) {
      const t = i / fps,
        c = cursor(t, body);
      body = await page.evaluate(
        (t, nx, ny, click, dt, i) => window.__tick(t, nx, ny, click, dt, i),
        t,
        c.nx,
        c.ny,
        c.click,
        1 / fps,
        i,
      );
      const file = String(i).padStart(5, '0') + '.jpg';
      await page.screenshot({ path: join(dirs.cursor, file), type: 'jpeg', quality: 94 });
      await page.evaluate(() => window.__cursor(false));
      await page.screenshot({ path: join(dirs.clean, file), type: 'jpeg', quality: 94 });
      await page.evaluate(() => window.__cursor(true));
      if (i % 30 === 0)
        process.stdout.write(`\r  ${tag}: frame ${i}/${frames}  ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }
    console.log(`\r  ${tag}: ${frames} frames done                     `);

    const wav = join(work, `${tag}.wav`);
    writeFileSync(wav, Buffer.from(await page.evaluate((d) => window.__renderAudio(d), frames / fps), 'base64'));
    await page.close();

    for (const [kind, dir] of Object.entries(dirs)) {
      const out = join(outDir, `${name}-${tag}${kind === 'cursor' ? '-cursor' : ''}.mp4`);
      execFileSync('ffmpeg', [
        '-v',
        'error',
        '-y',
        '-framerate',
        String(fps),
        '-i',
        join(dir, '%05d.jpg'),
        '-i',
        wav,
        '-vf',
        'scale=in_range=pc:out_range=tv,format=yuv420p',
        '-color_range',
        'tv',
        '-c:v',
        'libx264',
        '-crf',
        '17',
        '-preset',
        'slow',
        '-movflags',
        '+faststart',
        '-af',
        'loudnorm=I=-16:TP=-1.5:LRA=11',
        '-ar',
        '48000',
        '-c:a',
        'aac',
        '-b:a',
        '256k',
        '-shortest',
        out,
      ]);
      console.log('  wrote', out);
    }
  }
} finally {
  await browser.close();
  server.kill();
  if (existsSync(work) && !args.includes('--keep')) rmSync(work, { recursive: true, force: true });
}
