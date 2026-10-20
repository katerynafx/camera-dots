import { buildGraph } from './graph.js';
import { VOICES } from './voices.js';
import { rootFreq, scaleFreq } from './music.js';

const DRONE = { gain: (g) => g.droneGain.gain, cutoff: (g) => g.filter.frequency, pan: (g) => g.panner.pan };

/**
 * Sound lifecycle and the per-frame mapping from what the camera sees to sound.
 * Live: plays on an AudioContext started by the first click.
 * Record: logs every note and drone change with its time; `renderOffline` replays the log.
 */
export function createAudio(params, { record = false } = {}) {
  let graph = null;
  const log = { t: 0, events: [], auto: [] };
  const snd = { lastNote: 0, lastPluck: 0, motion: 0, mx: 0.5, my: 0.5 };

  const setDronePitch = () => {
    if (!graph) return;
    const f = rootFreq(params.root, 2),
      t = graph.ac.currentTime;
    for (const o of graph.oscs) o.frequency.setTargetAtTime(f * o.mul, t, 0.4);
  };

  const play = (kind, f, pan, vel, delay = 0) => {
    if (record) log.events.push({ kind, f, pan, vel, t: log.t + delay });
    else if (!graph || !params.sound) return;
    else if (delay) setTimeout(() => VOICES[kind](graph, params, f, pan, vel), delay * 1000);
    else VOICES[kind](graph, params, f, pan, vel);
  };

  const setDrone = (name, value, tc) => {
    if (record) log.auto.push([name, value, log.t, tc]);
    else DRONE[name](graph).setTargetAtTime(value, graph.ac.currentTime, tc);
  };

  const audio = {
    get running() {
      return !!graph;
    },

    /** Live mode: create (or resume) the AudioContext. Needs a user gesture. */
    start() {
      if (record) return;
      if (graph) graph.ac.resume();
      else {
        graph = buildGraph(new AudioContext(), params);
        setDronePitch();
      }
    },

    /** Call after sound settings change. */
    update() {
      if (!graph) return;
      const t = graph.ac.currentTime;
      graph.master.gain.setTargetAtTime(params.sound ? params.volume : 0, t, 0.05);
      graph.wet.gain.setTargetAtTime(params.reverb, t, 0.05);
      setDronePitch();
    },

    /** Click: three quick bell notes from the scale, pitch from height, pan from x. */
    chord(px, py, W, H) {
      const f = scaleFreq(params.scale, params.root, 1 - py / H),
        pan = (px / W) * 2 - 1;
      [1, 1.5, 2].forEach((m, k) => play('bell', f * m, pan, 0.7, k * 0.06));
    },

    /** Per frame: body presence and movement drive the drone and bells, the cursor drives plucks. */
    drive(stats, pointer, W, H, now) {
      if ((!record && !graph) || !params.sound) return;
      if (stats.motion !== null) {
        const m = Math.min(1, stats.motion * params.sensitivity * 30);
        snd.motion += (m - snd.motion) * 0.4;
        snd.mx = stats.mx;
        snd.my = stats.my;
      }
      setDrone('gain', params.droneVol * 0.12 * Math.min(1, stats.presence * 4), 0.4);
      setDrone('cutoff', 150 + snd.motion * 3500, 0.15);
      setDrone('pan', stats.cx * 2 - 1, 0.3);

      // body movement -> bells; pitch from where the movement happens (top = high)
      const gap = 90 + (1 - snd.motion) * 400;
      if (snd.motion > 0.08 && now - snd.lastNote > gap) {
        snd.lastNote = now;
        play('bell', scaleFreq(params.scale, params.root, 1 - snd.my), snd.mx * 2 - 1, snd.motion);
      }
      // cursor brushing through the body -> plucks
      if (stats.mouseHits > 0 && stats.mouseSpeed > 3 && now - snd.lastPluck > 55) {
        snd.lastPluck = now;
        const f = scaleFreq(params.scale, params.root, 1 - pointer.y / H, 4);
        play('pluck', f, (pointer.x / W) * 2 - 1, Math.min(1, stats.mouseSpeed / 40));
      }
    },

    // ----- record mode -----
    get time() {
      return log.t;
    },
    set time(t) {
      log.t = t;
    },
    clearLog() {
      log.events.length = 0;
      log.auto.length = 0;
    },

    /** Replay the log on an OfflineAudioContext; resolves to an AudioBuffer (+2.5 s reverb tail). */
    async renderOffline(duration, sampleRate = 48000) {
      const oc = new OfflineAudioContext(2, Math.ceil((duration + 2.5) * sampleRate), sampleRate);
      graph = buildGraph(oc, { ...params, sound: true });
      setDronePitch();
      for (const [name, value, t, tc] of log.auto) DRONE[name](graph).setTargetAtTime(value, t, tc);
      for (const e of log.events) VOICES[e.kind](graph, params, e.f, e.pan, e.vel, e.t);
      return oc.startRendering();
    },
  };
  return audio;
}
