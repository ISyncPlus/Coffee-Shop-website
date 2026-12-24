import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { readMp4 } from '../lib/mp4.ts';
import { INTRO_END, REEL_START, filmSecond, headlineAt, irisRadius, outlineAt, readScroll } from '../lib/reel.ts';

const load = (file: string) => new Uint8Array(readFileSync(new URL(file, import.meta.url)));

test('finds every frame of a film, with sound mixed in', () => {
  const bytes = load('./tiny.mp4'), film = readMp4(bytes, bytes.length)!;
  assert.equal(film.samples.length, 12);
  assert.deepEqual(film.samples.map(s => s.key), [true, false, false, false, false, false, true, false, false, false, false, false]);
  assert.deepEqual(film.samples.map(s => s.show), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.equal(film.reordered, false); assert.match(film.config.codec, /^avc1\.64[0-9a-f]{4}$/); assert.deepEqual([film.config.codedWidth, film.config.codedHeight], [64, 36]);
  for (const { start, end } of film.samples) {   // each frame is whole: its length-prefixed pieces add up exactly
    const view = new DataView(bytes.buffer, bytes.byteOffset); let at = start; while (at < end) at += 4 + view.getUint32(at);
    assert.equal(at, end);
  }
});
test('works out the playing order when frames are stored out of order', () => {
  const bytes = load('./tiny-reordered.mp4'), film = readMp4(bytes, bytes.length)!;
  assert.equal(film.reordered, true); assert.deepEqual(film.samples.map(s => s.show).toSorted((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]); assert.notDeepEqual(film.samples.map(s => s.show), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
});
test('waits for the index while the film is still downloading', () => {
  const bytes = load('./tiny.mp4'); assert.equal(readMp4(bytes, 20), null); assert.equal(readMp4(bytes, 400), null);
});
test('refuses anything that isn’t a film', () => assert.throws(() => readMp4(new Uint8Array(64), 64)));

test('the film moves from the first pixel of scrolling, and never backwards', () => {
  const vh = 900, at = (y: number) => filmSecond(readScroll(y, vh).reel, INTRO_END); let last = at(0);
  assert.equal(last, INTRO_END);
  for (let y = 1; y <= vh * 3; y++) { const now = at(y); assert.ok(now > last, `stuck at ${y}px`); last = now; }
  assert.ok(Math.abs(last - 5.16) < 1e-9);
});
test('the opening pour runs on, however far the page is scrolled', () => {
  assert.equal(filmSecond(REEL_START, 0), 0); assert.equal(filmSecond(REEL_START, .5), .5);
  const early = filmSecond(5, .4), late = filmSecond(5, .8); assert.ok(Math.abs(late - early - .4) < 1e-9);
});
test('the headline has gone before the outlined word is fully there', () => {
  for (let reel = REEL_START; reel < 6.94; reel += .01) assert.ok(headlineAt(reel) + outlineAt(reel) <= 1.001);
});
test('the circle opens from nothing to past the corners', () => {
  assert.equal(irisRadius(8.3, 1440, 900), 0); assert.ok(irisRadius(9, 1440, 900) > Math.hypot(1440, 900) / 2);
  let last = 0; for (let t = 8.3; t <= 9; t += .01) { const r = irisRadius(t, 1440, 900); assert.ok(r >= last); last = r; }
});
