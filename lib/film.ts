/* Draws the film where the scroll is. It is shot on flat green and keyed in WebGL over the linen stage, so the page
   colour shows through. Between two frames it draws a blend of both, so even the smallest scroll moves the picture.
   (Not during the opening pour: that plays at the film's own speed, where a blend would look like a double image.)
   While the stream is falling, the top of the frame is also copied to a layer above the nav. */
import type { FilmFrames } from './film-frames';
import { clamp, easeInOut, lerp, seg, smooth } from './motion.ts';
import { isSmall } from './frame.ts';
import { INTRO_END, REEL_START, filmSecond } from './reel.ts';

const FPS = 25, LINEN = [.949, .925, .894] as const;
/** Frames kept on the graphics card, and fetched ahead of the scroll. */
const ON_CARD = 12, AHEAD = 5;
type Box = [x: number, y: number, w: number, h: number];
type Picture = { texture: WebGLTexture; w: number; h: number };

const VERTEX = 'attribute vec2 p;attribute vec2 uv;varying vec2 v;void main(){v=uv;gl_Position=vec4(p,0.,1.);}';
// see-through where green rises above red and blue. Green that has spilled on to the edges is taken out, and the page
// shows through by the same amount, so they stay soft instead of turning into dark lines
const FRAGMENT = `precision mediump float;varying vec2 v;uniform sampler2D now,next;uniform float blend;
vec4 key(vec3 c){float m=max(c.r,c.b),a=1.-smoothstep(.10,.42,c.g-m),g=min(c.g,min(m*.96,(c.r+c.b)*.5+.05)),spill=min(1.,(c.g-g)*1.3);return vec4(vec3(c.r,g,c.b)*a,a*(1.-spill));}
void main(){gl_FragColor=mix(key(texture2D(now,v).rgb),key(texture2D(next,v).rgb),blend);}`;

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
  gl.uniform1i(gl.getUniformLocation(program, 'now'), 0); gl.uniform1i(gl.getUniformLocation(program, 'next'), 1); const blendAt = gl.getUniformLocation(program, 'blend');
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let striped = false;

  return {
    upload(source: ImageBitmap | HTMLImageElement, w: number, h: number, reuse?: WebGLTexture): Picture {
      const texture = reuse ?? gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texture);
      for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR);
      for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
      return { texture, w, h };
    },
    paint(now: Picture, next: Picture, blend: number, [x, y, w, h]: Box, streamOpacity: number) {
      const cw = canvas.width, ch = canvas.height, X = (v: number) => v / cw * 2 - 1, Y = (v: number) => 1 - v / ch * 2;
      const pass = (r: number, g: number, b: number, a: number) => { gl.clearColor(r, g, b, a); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      gl.viewport(0, 0, cw, ch); gl.uniform1f(blendAt, blend);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([X(x), Y(y), 0, 0, X(x), Y(y + h), 0, 1, X(x + w), Y(y), 1, 0, X(x + w), Y(y + h), 1, 1]), gl.DYNAMIC_DRAW);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, next.texture); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, now.texture);
      if (streamOpacity > 0) {   // once over nothing, to lift the stream out, then over linen for the page
        pass(0, 0, 0, 0); top.clearRect(0, 0, stream.width, stream.height);
        top.globalAlpha = streamOpacity; top.drawImage(canvas, 0, 0, cw, stream.height, 0, 0, stream.width, stream.height); striped = true;
      } else if (striped) { top.clearRect(0, 0, stream.width, stream.height); striped = false; }
      pass(...LINEN, 1);
    },
    drop: (picture: Picture) => gl.deleteTexture(picture.texture),
  };
}

export type Film = ReturnType<typeof createFilm>;
/** Pass `frames: null` to show only the still. `sharp` is canvas pixels per screen pixel. */
export function createFilm(canvas: HTMLCanvasElement, stream: HTMLCanvasElement, frames: FilmFrames | null, stillUrl: string) {
  const keyer = createKeyer(canvas, stream); if (!keyer) return null;
  const onCard = new Map<number, Picture>(), decoding = new Set<number>();   // the frames used most recently stay on the graphics card
  let still: Picture | null = null, stopped = false, small = false, raf = 0, intro = 0, introStarted = false, pouring = false, reel = REEL_START, diving = false, at = 0, heading = 1;
  let rest = 0, resting = 0, nudge = 0;   // once the scroll stops, the picture eases on to the nearest whole frame, so it is never left as a blend of two
  /** How far the vortex is from the middle of the stage, as a share of its width. The tags follow it. */
  let shift = 0;

  const picture = new Image(); picture.crossOrigin = 'anonymous';
  picture.onload = () => { if (stopped) return; still = keyer.upload(picture, picture.naturalWidth, picture.naturalHeight); draw(); };
  const late = setTimeout(() => { if (!frames?.ready) picture.src = stillUrl; }, frames ? 2500 : 0);   // only fetched if the film isn't coming, or is slow

  // cover the stage. On phones the stream falls to the right of the headline, then the framing slides over to the vortex as the camera pushes in
  function place(sw: number, sh: number, second: number): Box {
    const cw = canvas.width, ch = canvas.height, s = Math.max(cw / sw, ch / sh), w = sw * s, h = sh * s, upright = cw < ch * .9;
    const focus = lerp(small ? .345 - .28 * cw / w : .345, .5, smooth(seg(second, INTRO_END, 2.1)));
    const x = upright ? clamp(cw * .5 - w * focus, cw - w, 0) : (cw - w) / 2, y = upright ? clamp(ch * .62 - h * .5, ch - h, 0) : (ch - h) / 2;
    shift = (x + w * .5 - cw / 2) / cw;
    return [x, y, w, h];
  }

  const nearest = (i: number) => { const all = frames!.frames; for (let d = 0; d < frames!.total; d++) { if (all[i - d]) return i - d; if (all[i + d]) return i + d; } return -1; };
  /** The frame, if it's on the card. If not, it's sent for, and drawn when it arrives. */
  function get(i: number): Picture | undefined {
    const ready = onCard.get(i); if (ready) { onCard.delete(i); onCard.set(i, ready); return ready; }
    if (decoding.has(i) || !frames!.frames[i]) return;
    decoding.add(i);
    createImageBitmap(frames!.frames[i]).then(image => {
      decoding.delete(i); if (stopped || Math.abs(i - at) > ON_CARD) { image.close(); return; }   // the scroll has moved on
      let reuse: WebGLTexture | undefined; if (onCard.size >= ON_CARD) { const [oldest, old] = onCard.entries().next().value!; onCard.delete(oldest); reuse = old.texture; }
      onCard.set(i, keyer!.upload(image, image.width, image.height, reuse)); image.close(); draw();
    }, () => decoding.delete(i));
  }

  /** The closest frame already on the card, for scrolling faster than frames can be fetched. */
  const closest = (x: number) => { let best: Picture | undefined, gap = Infinity; onCard.forEach((picture, i) => { const d = Math.abs(i - x); if (d < gap) { gap = d; best = picture; } }); return best; };

  function draw() {
    if (stopped || !canvas.width) return;
    const second = filmSecond(reel, intro), streamOpacity = diving || small ? 0 : 1 - smooth(seg(second, 1.6, 1.85));
    if (!frames?.ready) { if (still) keyer!.paint(still, still, 0, place(still.w, still.h, 0), streamOpacity); return; }
    const x = clamp(second * FPS + nudge, 0, frames.total - 1), i = Math.floor(x + 1e-4); at = x;
    const now = get(nearest(i)), next = get(nearest(Math.min(frames.total - 1, i + 1))), shown = now ?? next ?? closest(x);
    if (shown) keyer!.paint(now ?? shown, next ?? shown, now && next && !pouring ? clamp(x - i) : 0, place(shown.w, shown.h, second), streamOpacity);
    for (let ahead = 1; ahead <= AHEAD && decoding.size < AHEAD; ahead++) get(i + (heading > 0 ? 1 + ahead : -ahead));   // have the next few ready
  }
  function settle() {
    const from = nudge, x = clamp(filmSecond(reel, intro) * FPS, 0, frames!.total - 1), to = Math.round(x) - x, start = performance.now();
    const step = (time: number) => { if (stopped) return; const k = seg(time - start, 0, 260); nudge = lerp(from, to, easeInOut(k)); draw(); resting = k < 1 ? requestAnimationFrame(step) : 0; };
    resting = requestAnimationFrame(step);
  }
  const offFrames = frames?.subscribe(i => { if (frames.failed && !frames.ready) picture.src = stillUrl; else if (Math.abs(i - at) <= AHEAD || frames.ready === 1) draw(); });

  return {
    get shift() { return shift; },
    size(w: number, h: number, navHeight: number, sharp: number) {
      const band = Math.ceil(navHeight + 6); small = isSmall(w, h);
      canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp);
      stream.width = canvas.width; stream.height = Math.round(band * sharp); stream.style.width = `${w}px`; stream.style.height = `${band}px`;
      draw();
    },
    scrub(toReel: number, isDiving: boolean) {
      if (toReel === reel && isDiving === diving) return;
      heading = toReel >= reel ? 1 : -1; reel = toReel; diving = isDiving; nudge *= .8; cancelAnimationFrame(resting); clearTimeout(rest); draw();
      if (frames?.ready) rest = window.setTimeout(settle, 120);
    },
    /** The stream falls in once, in real time, as soon as its frames are ready (or after 4 s). */
    pour() {
      if (introStarted) return; introStarted = true;
      if (!frames) { intro = INTRO_END; draw(); return; }
      const asked = performance.now(); let start = 0;
      const step = (now: number) => {
        if (stopped) return;
        if (!start && !frames.frames[Math.round(INTRO_END * FPS)] && performance.now() - asked < 4000) { raf = requestAnimationFrame(step); return; }
        start ||= now; intro = Math.min(INTRO_END, (now - start) / 1000); pouring = intro < INTRO_END; draw();
        if (pouring) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    },
    stop() { stopped = true; cancelAnimationFrame(raf); cancelAnimationFrame(resting); clearTimeout(rest); clearTimeout(late); picture.onload = null; offFrames?.(); onCard.forEach(keyer!.drop); onCard.clear(); if (still) keyer!.drop(still); },
  };
}
