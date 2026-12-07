import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeRun, setupCheck } from '../swing.js';
import { makeSwing } from './synthetic.mjs';

const one = (o) => { const { frames, times } = makeSwing(o); const r = analyzeRun(frames, { hand: o?.hand ?? 'R' }); return { r, times, frames }; };

test('finds one swing and its phases', () => {
  const { r, times } = one({});
  assert.equal(r.swings.length, 1);
  const sw = r.swings[0];
  assert.ok(Math.abs(sw.times.top - times.top) < 0.03, `top ${sw.times.top} vs ${times.top}`);
  assert.ok(Math.abs(sw.times.impact - times.impact) < 0.03, `impact ${sw.times.impact} vs ${times.impact}`);
  assert.ok(Math.abs(sw.times.address - times.address) < 0.1, `address ${sw.times.address} vs ${times.address}`);
});

test('model swing grades well', () => {
  const { r } = one({});
  const m = r.swings[0].metrics, g = r.swings[0].grades;
  console.log(JSON.stringify(m, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
  assert.equal(g.takeawayDeg, 'good');
  assert.equal(g.trailElbowDeg, 'good');
  assert.equal(g.armsFirstMs, 'good');
  assert.equal(g.crossoverMs, 'good');
  assert.ok(Math.abs(m.crossoverMs - 30) < 20, `crossover ${m.crossoverMs}`);
  assert.equal(g.headDrift, 'good');
  assert.equal(g.hipSway, 'good');
});

test('hips-first swing is flagged', () => {
  const { r } = one({ hipPeakMs: -120 });
  assert.ok(r.swings[0].metrics.armsFirstMs < -80, String(r.swings[0].metrics.armsFirstMs));
  assert.equal(r.swings[0].grades.armsFirstMs, 'work');
});

test('steep takeaway is flagged', () => {
  const { r } = one({ liftEarly: true });
  assert.notEqual(r.swings[0].grades.takeawayDeg, 'good', String(r.swings[0].metrics.takeawayDeg));
});

test('early trail-arm fold is flagged', () => {
  const { r } = one({ bendEarly: true });
  assert.equal(r.swings[0].grades.trailElbowDeg, 'work', String(r.swings[0].metrics.trailElbowDeg));
});

test('late release is flagged', () => {
  const { r } = one({ crossAfterImpactMs: 200 });
  assert.equal(r.swings[0].grades.crossoverMs, 'work', String(r.swings[0].metrics.crossoverMs));
});

test('head sway is flagged', () => {
  const { r } = one({ headSway: 2 });
  assert.equal(r.swings[0].grades.headDrift, 'work');
});

test('left-handed mirror gives the same numbers', () => {
  const a = one({}).r.swings[0].metrics, b = one({ hand: 'L' }).r.swings[0].metrics;
  for (const k of ['takeawayDeg', 'trailElbowDeg', 'armsFirstMs', 'crossoverMs', 'releaseDeg', 'headDrift'])
    assert.ok(Math.abs(a[k] - b[k]) < 1e-6, `${k}: ${a[k]} vs ${b[k]}`);
});

test('works at 60 fps', () => {
  const { r } = one({ fps: 60 });
  assert.equal(r.swings.length, 1);
  assert.equal(r.swings[0].grades.armsFirstMs, 'good');
});

test('two swings in one clip', () => {
  const a = makeSwing({}).frames, last = a[a.length - 1].t;
  const b = makeSwing({ hipPeakMs: -120 }).frames.map((f) => ({ ...f, t: f.t + last + 1 / 120 }));
  const r = analyzeRun([...a, ...b], { hand: 'R' });
  assert.equal(r.swings.length, 2);
  assert.equal(r.swings[0].grades.armsFirstMs, 'good');
  assert.equal(r.swings[1].grades.armsFirstMs, 'work');
});

test('setup check passes a good face-on clip', () => {
  assert.deepEqual(setupCheck(makeSwing({}).frames), []);
});
