import assert from 'node:assert/strict';
import { test } from 'node:test';
import { frontBag, isSmall, measureFrame } from '../lib/frame.ts';
import { RingMotion } from '../lib/ring-motion.ts';

/** Runs the ring for some seconds at 60 frames a second. Returns the time it ended on. */
const run = (ring: RingMotion, seconds: number, from = 0) => { let now = from; for (let i = 0; i < seconds * 60; i++) { now += 1000 / 60; ring.tick(now, 1 / 60); } return now; };
const landed = () => { const ring = new RingMotion(6, 2); ring.scroll(1, 9); return { ring, now: run(ring, 2) }; };

test('lands once the circle covers the screen, and rewinds when you scroll back', () => {
  const ring = new RingMotion(6, 2); ring.scroll(.5, 8.5); run(ring, 1); assert.equal(ring.button, 0);
  ring.scroll(1, 9); const now = run(ring, 2); assert.deepEqual([ring.button, ring.pager, ring.warm, ring.active], [1, 1, 1, 2]);
  ring.scroll(.6, 8.6); run(ring, 1, now); assert.deepEqual([ring.button, ring.warm], [0, 0]);
});
test('turns the short way round, and past either end', () => {
  const { ring, now } = landed(); ring.goTo(5, now); let t = run(ring, 2, now); assert.equal(ring.active, 5);
  ring.turn(1, t); t = run(ring, 2, t); assert.equal(ring.active, 0); ring.turn(-1, t); run(ring, 2, t); assert.equal(ring.active, 5);
});
test('quick presses are kept, one at a time', () => {
  const { ring, now } = landed(); ring.turn(1, now); ring.turn(1, now); run(ring, 3, now); assert.equal(ring.active, 4); assert.equal(ring.spin, 0); assert.equal(ring.labels, 1);
});
test('the bag in front faces you, and the one behind can’t be seen', () => {
  const { ring } = landed(), front = ring.place(2, 720, 1190), behind = ring.place(5, 720, 1190);
  assert.ok(Math.abs(front.x) < 1e-6 && Math.abs(front.yaw) < 1e-6 && front.opacity === 1); assert.equal(behind.opacity, 0);
});
test('with less movement asked for, it jumps straight there', () => { const ring = new RingMotion(6, 2, true); ring.scroll(1, 9); ring.tick(16, .016); ring.goTo(3, 16); assert.equal(ring.active, 3); });

for (const [name, w, h, small] of [['phone', 390, 844, true], ['small phone', 360, 640, true], ['phone on its side', 844, 390, false], ['tablet', 768, 1024, true], ['laptop', 1440, 900, false], ['big screen', 2560, 1440, false]] as const)
  test(`the front bag is in the middle of a ${name}`, () => {
    const frame = measureFrame(w, h), [x, y] = frontBag(frame); assert.equal(isSmall(w, h), small);
    assert.ok(Math.abs(x - w / 2) < 2, `x ${x}`); assert.ok(y > h * .25 && y < h * .75, `y ${y}`);
  });
