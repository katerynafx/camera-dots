import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';

// keep the wasm version in step with @mediapipe/tasks-vision in package.json
const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

/** MediaPipe selfie segmenter; tries the GPU first and falls back to the CPU. */
export async function createSegmenter() {
  const fileset = await FilesetResolver.forVisionTasks(WASM);
  const options = (delegate) => ({
    baseOptions: { modelAssetPath: MODEL, delegate },
    runningMode: 'VIDEO',
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  });
  try {
    return await ImageSegmenter.createFromOptions(fileset, options('GPU'));
  } catch {
    return await ImageSegmenter.createFromOptions(fileset, options('CPU'));
  }
}

/**
 * What the dots sample each frame: the person mask (0..1 per pixel) and a small RGBA copy
 * of the picture for brightness and colour.
 */
export class Frame {
  constructor() {
    this.sample = document.createElement('canvas');
    this.sctx = this.sample.getContext('2d', { willReadFrequently: true });
    this.mask = null;
    this.mw = 0;
    this.mh = 0;
    this.pix = null;
    this.pw = 0;
    this.ph = 0;
    this.last = -1;
  }

  setup(source) {
    this.pw = 160;
    this.ph = Math.round((160 * source.height) / source.width);
    this.sample.width = this.pw;
    this.sample.height = this.ph;
  }

  /** Read a new picture if the source has one. Returns true when the mask was updated. */
  read(source, segmenter, timestampMs) {
    if (source.stamp === this.last) return false;
    this.last = source.stamp;
    const res = segmenter.segmentForVideo(source.el, timestampMs);
    const m = res.confidenceMasks?.[0];
    if (m) {
      this.mw = m.width;
      this.mh = m.height;
      this.mask = m.getAsFloat32Array().slice(); // copy before close
    }
    res.close();
    this.sctx.drawImage(source.el, 0, 0, this.pw, this.ph);
    this.pix = this.sctx.getImageData(0, 0, this.pw, this.ph).data;
    return true;
  }

  get ready() {
    return !!(this.mask && this.pix);
  }
}
