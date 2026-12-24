/* The scroll-scrubbed film. Every frame is cached as the video plays once, unseen, and scrolling picks one.
   The film is shot on flat green and keyed in WebGL over the linen stage, so the page colour shows through.
   While the stream is falling, the top of the frame is also copied to a layer above the nav. */
import { clamp, lerp, seg, smooth } from './motion.ts';
import { INTRO_END, REEL_START, filmSecond } from './reel.ts';

const FPS = 25, LINEN = [.949, .925, .894] as const;
type Source = HTMLImageElement | ImageBitmap;

const VERTEX = 'attribute vec2 p;attribute vec2 uv;varying vec2 v;void main(){v=uv;gl_Position=vec4(p,0.,1.);}';
// alpha from how far green rises above red and blue; the clamp pulls spilled green down so blurred edges stay brown, not olive
const FRAGMENT = `precision mediump float;varying vec2 v;uniform sampler2D tex;void main(){
  vec3 c=texture2D(tex,v).rgb;float m=max(c.r,c.b);float a=1.-smoothstep(.06,.32,c.g-m);
  c.g=min(c.g,min(m*.96,(c.r+c.b)*.5+.05));gl_FragColor=vec4(c*a,a);}`;

function createKeyer(canvas: HTMLCanvasElement, stream: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false }), top = stream.getContext('2d');
  if (!gl || !top) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type); if (!shader) return null;
    gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
  }
  gl.linkProgram(program); gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  (['p', 'uv'] as const).forEach((name, i) => { const at = gl.getAttribLocation(program, name); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 16, i * 8); });
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR);
  for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return (source: Source, [x, y, w, h]: Box, streamOpacity: number) => {
    const cw = canvas.width, ch = canvas.height, X = (v: number) => v / cw * 2 - 1, Y = (v: number) => 1 - v / ch * 2;
    const pass = (r: number, g: number, b: number, a: number) => { gl.clearColor(r, g, b, a); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    gl.viewport(0, 0, cw, ch);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([X(x), Y(y), 0, 0, X(x), Y(y + h), 0, 1, X(x + w), Y(y), 1, 0, X(x + w), Y(y + h), 1, 1]), gl.DYNAMIC_DRAW);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    top.clearRect(0, 0, stream.width, stream.height);
    if (streamOpacity > 0) {   // once over nothing, to lift the stream out, then over linen for the page
      pass(0, 0, 0, 0);
      top.globalAlpha = streamOpacity; top.drawImage(canvas, 0, 0, cw, stream.height, 0, 0, stream.width, stream.height);
    }
    pass(...LINEN, 1);
  };
}
type Box = [x: number, y: number, w: number, h: number];

export type Film = ReturnType<typeof createFilm>;
export function createFilm(canvas: HTMLCanvasElement, stream: HTMLCanvasElement, source: { film: string; still: string; reduced: boolean }) {
  const paint = createKeyer(canvas, stream); if (!paint) return null;
  const frames: Blob[] = [], decoded = new Map<number, Promise<ImageBitmap>>();
  let total = 0, wanted = 0, shown = -1, stillShown = false, stopped = false, raf = 0;
  let intro = 0, introStarted = false, reel = REEL_START, diving = false;
  /** How far the vortex is from the middle of the stage, as a share of its width. The tags follow it. */
  let shift = 0;

  const still = new Image(); still.crossOrigin = 'anonymous';
  still.onload = () => { stillShown = false; draw(); }; still.src = source.still;

  // cover the stage. On upright screens the framing slides from the cup to the vortex as the camera pushes in
  function place(sw: number, sh: number, second: number): Box {
    const cw = canvas.width, ch = canvas.height, s = Math.max(cw / sw, ch / sh), w = sw * s, h = sh * s, upright = cw < ch * .9;
    const focus = lerp(.345, .5, smooth(clamp((second - 1.1) / 1)));
    const x = upright ? clamp(cw * .5 - w * focus, cw - w, 0) : (cw - w) / 2, y = upright ? clamp(ch * .62 - h * .5, ch - h, 0) : (ch - h) / 2;
    shift = (x + w * .5 - cw / 2) / cw;
    return [x, y, w, h];
  }

  function bitmap(i: number) {   // the 14 frames used most recently stay decoded
    const kept = decoded.get(i); if (kept) { decoded.delete(i); decoded.set(i, kept); return kept; }
    const next = createImageBitmap(frames[i]); decoded.set(i, next);
    if (decoded.size > 14) { const [key, old] = decoded.entries().next().value!; decoded.delete(key); old.then(b => b.close(), () => {}); }
    return next;
  }

  async function draw() {
    if (stopped) return;
    const second = filmSecond(reel, intro), streamOpacity = diving ? 0 : 1 - smooth(seg(second, 1.6, 1.85));
    if (!total) {
      if (still.complete && still.naturalWidth && !stillShown) { stillShown = true; paint!(still, place(still.naturalWidth, still.naturalHeight, 0), streamOpacity); }
      return;
    }
    wanted = clamp(Math.round(second * FPS), 0, total - 1);
    let i = -1;
    for (let d = 0; d < total && i < 0; d++) { if (frames[wanted - d]) i = wanted - d; else if (frames[wanted + d]) i = wanted + d; }
    if (i < 0 || i === shown) return;
    const image = await bitmap(i).catch(() => null);
    // a frame that arrives late is still drawn if it's nearer to where the scroll is now than what's on screen
    if (!image || stopped || i === shown || (shown >= 0 && Math.abs(i - wanted) >= Math.abs(shown - wanted))) return;
    shown = i;
    try { paint!(image, place(image.width, image.height, second), streamOpacity); } catch { shown = -1; }
  }

  const video = document.createElement('video');
  async function cache() {
    video.crossOrigin = 'anonymous'; video.muted = true; video.playsInline = true; video.preload = 'auto'; video.src = source.film;
    video.setAttribute('aria-hidden', 'true');
    video.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
    document.body.append(video);
    await new Promise<void>((done, fail) => { if (video.readyState >= 2) return done(); video.addEventListener('loadeddata', () => done(), { once: true }); video.addEventListener('error', fail, { once: true }); });
    const count = Math.floor(video.duration * FPS), w = Math.min(1600, video.videoWidth), h = Math.round(w * video.videoHeight / video.videoWidth);
    const copy = document.createElement('canvas'); copy.width = w; copy.height = h; const g = copy.getContext('2d')!;
    const grab = async (i: number) => {
      if (stopped || frames[i] || i < 0 || i >= count) return;
      g.drawImage(video, 0, 0, w, h);
      const blob = await new Promise<Blob | null>(done => copy.toBlob(done, 'image/jpeg', .9));
      if (!blob || stopped) return;
      frames[i] = blob; total = Math.max(total, i + 1);
      if (shown < 0 || Math.abs(i - wanted) < Math.abs(shown - wanted)) draw();
    };
    // play it through once, keeping every frame the browser presents
    if ('requestVideoFrameCallback' in video) {
      await new Promise<void>(done => {
        const each: VideoFrameRequestCallback = (_, meta) => { grab(Math.floor(meta.mediaTime * FPS + .001)); if (!video.ended && !stopped) video.requestVideoFrameCallback(each); };
        video.requestVideoFrameCallback(each);
        video.addEventListener('ended', () => done(), { once: true }); video.play().catch(() => done()); setTimeout(done, 15_000);
      });
      video.pause();
    }
    // then fetch any it skipped
    for (let i = 0; i < count && !stopped; i++) {
      if (frames[i]) continue;
      await new Promise<void>(done => { const late = setTimeout(done, 1500); video.addEventListener('seeked', () => { clearTimeout(late); done(); }, { once: true }); video.currentTime = (i + .5) / FPS; });
      await grab(i);
    }
    for (let i = 1; i < count; i++) frames[i] ??= frames[i - 1];
    for (let i = count - 2; i >= 0; i--) frames[i] ??= frames[i + 1];
    total = frames[0] ? count : 0; draw(); release();
  }
  const release = () => { video.removeAttribute('src'); video.load(); video.remove(); };
  if (!source.reduced) cache().catch(() => { /* the still stays */ });

  return {
    get shift() { return shift; },
    size(w: number, h: number, navHeight: number) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), band = Math.ceil(navHeight + 6);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      stream.width = canvas.width; stream.height = Math.round(band * dpr); stream.style.width = `${w}px`; stream.style.height = `${band}px`;
      shown = -1; stillShown = false; draw();
    },
    scrub(toReel: number, isDiving: boolean) { reel = toReel; diving = isDiving; draw(); },
    /** The stream falls in once, in real time, as soon as its frames are ready (or after 4 s). */
    pour() {
      if (introStarted) return; introStarted = true;
      if (source.reduced) { intro = INTRO_END; draw(); return; }
      const asked = performance.now(); let start = 0;
      const step = (now: number) => {
        if (stopped) return;
        if (!start && !frames[Math.round(INTRO_END * FPS)] && performance.now() - asked < 4000) { raf = requestAnimationFrame(step); return; }
        start ||= now; intro = Math.min(INTRO_END, (now - start) / 1000); draw();
        if (intro < INTRO_END) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    },
    stop() { stopped = true; cancelAnimationFrame(raf); still.onload = null; release(); decoded.forEach(b => b.then(x => x.close(), () => {})); decoded.clear(); },
  };
}
