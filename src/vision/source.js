/**
 * The picture the dots read from: the webcam, a video file (`?src=`), or pre-extracted
 * JPG frames (`?frames=`, used by record mode because headless Chrome does not repaint
 * a paused <video> after a seek).
 */
export class Source {
  constructor(video) {
    this.video = video;
    this.el = video;
    this.frame = -1;
  }

  get width() {
    return this.el === this.video ? this.video.videoWidth : this.el.width;
  }

  get height() {
    return this.el === this.video ? this.video.videoHeight : this.el.height;
  }

  /** Changes whenever a new picture is available. */
  get stamp() {
    return this.el === this.video ? this.video.currentTime : this.frame;
  }

  async openCamera() {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 1280, height: 720, facingMode: 'user' },
      audio: false,
    });
    this.video.srcObject = stream;
    await this.video.play();
  }

  async openClip(url) {
    const v = this.video;
    v.src = url;
    v.loop = true;
    await new Promise((ok, fail) => {
      v.onloadeddata = ok;
      v.onerror = () => fail(new Error('cannot load ' + url));
    });
    await v.play();
  }

  async openFrames(dir) {
    this.dir = dir;
    this.el = document.createElement('canvas');
    await this.loadFrame(0);
  }

  /** Record mode: show frame `i` of the extracted clip (`<dir>/00000.jpg` ...). */
  async loadFrame(i) {
    const img = new Image();
    img.src = `${this.dir}/${String(i).padStart(5, '0')}.jpg`;
    await img.decode();
    this.el.width = img.naturalWidth;
    this.el.height = img.naturalHeight;
    this.el.getContext('2d').drawImage(img, 0, 0);
    this.frame = i;
  }
}
