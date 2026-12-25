/* Every frame of the film, ready to be picked by scrolling. The file is decoded in background threads while it is
   still downloading, so frames arrive in order, well before anyone can scroll to them. If the connection drops it tries
   once more. Browsers that can't decode that way play the video through once, unseen, and copy each frame instead. */
import type { FromWorker, ToWorker } from './film-worker';
import { readMp4, type Mp4 } from './mp4';

const FPS = 25, WIDEST = 1600;

export class FilmFrames {
  readonly frames: Blob[] = []; total = 0; ready = 0; failed = false;
  private began = 0; private had = 0; private listeners = new Set<(index: number) => void>(); private url: string;

  constructor(url: string) {
    this.url = url;
    this.decode().catch(() => this.decode()).catch(() => this.capture()).catch(() => { this.failed = true; this.listeners.forEach(fn => fn(-1)); });
  }
  subscribe(fn: (index: number) => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  /** Share of the film that is ready, 0 to 1. */
  get progress() { return this.failed ? 1 : this.total ? this.ready / this.total : 0; }
  /** Milliseconds until the rest is ready, at the speed so far. */
  get remaining() { const got = this.ready - this.had; return this.progress >= 1 ? 0 : got ? (performance.now() - this.began) * (this.total - this.ready) / got : Infinity; }
  private begin() { this.began = performance.now(); this.had = this.ready; }

  private keep(index: number, blob: Blob) {
    if (this.frames[index]) return;
    this.frames[index] = blob; this.ready++; this.listeners.forEach(fn => fn(index));
  }

  private async decode() {
    if (typeof VideoDecoder === 'undefined' || typeof OffscreenCanvas === 'undefined') throw new Error('No background decoding here.');
    this.begin(); const response = await fetch(this.url); if (!response.ok || !response.body) throw new Error(`Film: ${response.status}`);
    const reader = response.body.getReader(); let bytes = new Uint8Array(Number(response.headers.get('content-length')) || 8_000_000), received = 0, film: Mp4 | null = null, sent = 0;
    let threads: Worker[] = [], group = 0, trouble = '', fail: (reason: Error) => void = () => {};
    const finished = new Promise<void>((done, reject) => { fail = reject; this.subscribe(() => { if (this.total && this.ready >= this.total) done(); }); });
    const hire = ({ config }: Mp4) => {
      const width = Math.min(WIDEST, config.codedWidth), height = Math.round(width * config.codedHeight / config.codedWidth), thread = new Worker(new URL('./film-worker.ts', import.meta.url), { type: 'module' });
      thread.onmessage = ({ data }: MessageEvent<FromWorker>) => { if ('blob' in data) this.keep(data.show, data.blob); else fail(new Error(trouble = data.failed)); };
      thread.onerror = event => fail(new Error(trouble = event.message || 'The decoder stopped.'));
      thread.postMessage({ config, width, height } satisfies ToWorker);
      return thread;
    };
    finished.catch(() => {});
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (value) {
          if (received + value.length > bytes.length) { const bigger = new Uint8Array(Math.max(bytes.length * 2, received + value.length)); bigger.set(bytes); bytes = bigger; }
          bytes.set(value, received); received += value.length;
        }
        if (!film && (film = readMp4(bytes, received))) {
          if (!(await VideoDecoder.isConfigSupported(film.config)).supported) throw new Error('This device can’t decode the film.');
          const parts = film.samples.filter(s => s.key).length;   // each part starts with a whole picture, so two threads can share the work
          const plan = film; threads = Array.from({ length: plan.reordered ? 1 : Math.min(2, parts) }, () => hire(plan)); this.total = plan.samples.length; group = -1;
        }
        while (film && sent < film.samples.length && film.samples[sent].end <= received) {
          const { start, end, key, show } = film.samples[sent++], data = bytes.slice(start, end); if (key) group++;
          threads[Math.max(0, group) % threads.length].postMessage({ data, key, show } satisfies ToWorker, [data.buffer]);
        }
        if (done || trouble) break;
      }
      if (trouble || !film || sent < film.samples.length) throw new Error(trouble || 'The film is incomplete.');
      threads.forEach(t => t.postMessage({ end: true } satisfies ToWorker));
      await finished;
    } finally { threads.forEach(t => t.terminate()); }
  }

  private async capture() {
    const response = await fetch(this.url); if (!response.ok) throw new Error(`Film: ${response.status}`);
    const file = URL.createObjectURL(await response.blob()), video = document.createElement('video'); video.muted = true; video.playsInline = true; video.preload = 'auto'; video.src = file;
    video.setAttribute('aria-hidden', 'true'); video.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none'; document.body.append(video);
    try {
      await new Promise<void>((done, fail) => { if (video.readyState >= 2) return done(); video.addEventListener('loadeddata', () => done(), { once: true }); video.addEventListener('error', () => fail(new Error('The film could not be loaded.')), { once: true }); });
      const total = Math.floor(video.duration * FPS), w = Math.min(WIDEST, video.videoWidth), h = Math.round(w * video.videoHeight / video.videoWidth);
      const copy = document.createElement('canvas'); copy.width = w; copy.height = h; const g = copy.getContext('2d')!;
      this.total = total; this.begin();
      const grab = async (i: number) => { if (this.frames[i] || i < 0 || i >= total) return; g.drawImage(video, 0, 0, w, h); const blob = await new Promise<Blob | null>(done => copy.toBlob(done, 'image/jpeg', .9)); if (blob) this.keep(i, blob); };
      if ('requestVideoFrameCallback' in video) await new Promise<void>(done => {   // keep every frame the browser presents
        const each: VideoFrameRequestCallback = (_, meta) => { void grab(Math.floor(meta.mediaTime * FPS + .001)); if (!video.ended) video.requestVideoFrameCallback(each); };
        video.requestVideoFrameCallback(each); video.addEventListener('ended', () => done(), { once: true }); video.playbackRate = 2; video.play().catch(() => done()); setTimeout(done, 15_000);
      });
      video.pause();
      for (let i = 0; i < total; i++) if (!this.frames[i]) {   // then fetch any it skipped
        await new Promise<void>(done => { const late = setTimeout(done, 1500); video.addEventListener('seeked', () => { clearTimeout(late); done(); }, { once: true }); video.currentTime = (i + .5) / FPS; });
        await grab(i);
      }
      this.total = this.ready || total;
    } finally { video.removeAttribute('src'); video.load(); video.remove(); URL.revokeObjectURL(file); }
  }
}

const films = new Map<string, FilmFrames>();
/** One copy of each film for the whole visit. */
export const filmFrames = (url: string) => { let film = films.get(url); if (!film) films.set(url, film = new FilmFrames(url)); return film; };
