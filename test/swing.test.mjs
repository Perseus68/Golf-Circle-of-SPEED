import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeRun, setupCheck, clubMetrics, detectCut } from '../swing.js';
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
  assert.ok(Math.abs(m.crossoverMs - 30) < 25, // impact now sits one frame after the lowest hands (about 6 ms), so this moved about 8 ms at 120 fps
     `crossover ${m.crossoverMs}`);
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
  const { r } = one({ crossAfterImpactMs: 300 });
  assert.equal(r.swings[0].grades.crossoverMs, 'work', String(r.swings[0].metrics.crossoverMs));
});

test('head sway is flagged', () => {
  const { r } = one({ headSway: 2 });
  assert.equal(r.swings[0].grades.headDrift, 'work');
});

test('left-handed mirror gives the same numbers', () => {
  const a = one({}).r.swings[0].metrics, b = one({ hand: 'L' }).r.swings[0].metrics;
  for (const k of ['takeawayDeg', 'trailElbowDeg', 'armsFirstMs', 'crossoverMs', 'finishHigh', 'headDrift'])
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

import { makeBehindSwing } from './synthetic.mjs';
const behind = (o) => analyzeRun(makeBehindSwing(o).frames, { hand: o?.hand ?? 'R', view: 'behind' });

test('behind view: inside drop and outward path grade well', () => {
  const sw = behind({}).swings[0];
  console.log(JSON.stringify(sw.metrics, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
  assert.equal(sw.grades.insideDrop, 'good', String(sw.metrics.insideDrop));
  assert.equal(sw.grades.pathOutDeg, 'good', String(sw.metrics.pathOutDeg));
  assert.equal(sw.grades.shoulderOpen, 'good');
  assert.equal(sw.grades.earlyExt, 'good');
  assert.equal(sw.priority, null);
});

test('behind view: over the top is flagged first', () => {
  const sw = behind({ inside: -0.06 }).swings[0];
  assert.equal(sw.grades.insideDrop, 'work', String(sw.metrics.insideDrop));
  assert.equal(sw.priority, 'insideDrop');
});

test('behind view: open shoulders, spinning hips and early extension are flagged', () => {
  const sw = behind({ shoulderOpen: 0.08, hipOpen: 0.1, thrust: 0.06 }).swings[0];
  assert.equal(sw.grades.shoulderOpen, 'work', String(sw.metrics.shoulderOpen));
  assert.equal(sw.grades.hipOpen, 'work', String(sw.metrics.hipOpen));
  assert.equal(sw.grades.earlyExt, 'work', String(sw.metrics.earlyExt));
});

test('behind view: left-handed mirror matches', () => {
  const a = behind({}).swings[0].metrics, b = behind({ hand: 'L' }).swings[0].metrics;
  for (const k of ['insideDrop', 'pathOutDeg', 'shoulderOpen', 'earlyExt']) assert.ok(Math.abs(a[k] - b[k]) < 1e-6, k);
});

test('behind view: setup check passes, front setup check warns', () => {
  const f = makeBehindSwing({}).frames;
  assert.deepEqual(setupCheck(f, 'R', 'behind'), []);
  assert.equal(setupCheck(f, 'R', 'front').length, 1);
});

test('short shoulder turn is flagged', () => {
  const sw = one({ shoulderTurn: 30 }).r.swings[0];
  assert.equal(sw.grades.shoulderLoad, 'work', String(sw.metrics.shoulderLoad));
  assert.equal(one({}).r.swings[0].grades.shoulderLoad, 'good');
});

test('trail arm still bent through impact is flagged', () => {
  const sw = one({ bentImpact: true }).r.swings[0];
  assert.equal(sw.grades.trailArmImpactDeg, 'work', String(sw.metrics.trailArmImpactDeg));
  assert.equal(one({}).r.swings[0].grades.trailArmImpactDeg, 'good');
});

test('slice check: clean swings show no causes, faults show the right ones', async () => {
  const { sliceCheck } = await import('../playbook.js');
  const names = (sw) => sliceCheck(sw.metrics, sw.grades).map((c) => c.name);
  assert.deepEqual(names(one({}).r.swings[0]), []);
  assert.ok(names(one({ bentImpact: true }).r.swings[0]).some((n) => /bent trail arm/.test(n)));
  assert.deepEqual(names(behind({}).swings[0]), []);
  assert.ok(names(behind({ inside: -0.06 }).swings[0]).some((n) => /over the top/.test(n)));
});

test('clubhead: speed peaks near impact and coverage is counted', async () => {
  const { clubMetrics } = await import('../swing.js');
  const { frames } = makeSwing({});
  // put a clubhead one and a half torso lengths out from the shoulders through the hands
  for (const f of frames) {
    const l = f.lm, hx = (l[15].x + l[16].x) / 2, hy = (l[15].y + l[16].y) / 2, sx = (l[11].x + l[12].x) / 2, sy = (l[11].y + l[12].y) / 2;
    const dx = hx - sx, dy = hy - sy, n = Math.hypot(dx, dy) || 1; f.club = { x: hx + dx / n * 0.3, y: hy + dy / n * 0.3 };
  }
  const r = analyzeRun(frames, { hand: 'R' }), sw = r.swings[0], rows = frames.filter((f) => f.lm);
  const c = clubMetrics(rows, sw.idx, { hand: 'R', view: 'front', S: r.s.S });
  assert.ok(c.ok && c.coverage > 0.95);
  assert.ok(Math.abs(c.maxMs) < 150, String(c.maxMs));
  const none = clubMetrics(rows.map((f) => ({ ...f, club: null })), sw.idx, { S: r.s.S });
  assert.equal(none.ok, false);
});

test('camera view is detected from the clip', async () => {
  const { detectView } = await import('../swing.js');
  const f = detectView(makeSwing({}).frames), b = detectView(makeBehindSwing({}).frames);
  assert.equal(f.view, 'front', String(f.w));
  assert.equal(b.view, 'behind', String(b.w));
  assert.equal(detectView(makeSwing({ hand: 'L' }).frames, 'L').view, 'front');
});

test('a wrist that jumps to the feet is caught and filled in', () => {
  const clean = one({}).r.swings[0].metrics;
  const { frames } = makeSwing({});
  const imp = frames.length >> 1;
  for (const k of [imp - 40, imp - 20, imp - 5, imp + 10]) { const l = frames[k].lm; l[16] = { x: l[28].x, y: l[28].y, visibility: 0.9 }; l[15] = { x: l[27].x, y: l[27].y, visibility: 0.9 } }
  const sw = analyzeRun(frames, { hand: 'R' }).swings[0];
  assert.equal(frames.filter((f) => f.handFixed).length, 4);
  assert.ok(frames.every((f) => !f.lm || f.lm[16].y < f.lm[26].y));
  assert.ok(Math.abs(sw.metrics.peakHandSpeed - clean.peakHandSpeed) < 0.15 * clean.peakHandSpeed, `${sw.metrics.peakHandSpeed} vs ${clean.peakHandSpeed}`);
  assert.equal(sw.grades.takeawayDeg, one({}).r.swings[0].grades.takeawayDeg);
});

test('clubhead: scattered points (grass, trees) are rejected instead of drawn', async () => {
  const { clubMetrics } = await import('../swing.js');
  const { frames } = makeSwing({});
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const f of frames) f.club = { x: rnd(), y: rnd() };
  const r = analyzeRun(frames, { hand: 'R' }), sw = r.swings[0];
  assert.equal(clubMetrics(frames.filter((f) => f.lm), sw.idx, { S: r.s.S }).ok, false);
});

test('crossover is read from the hands even when the forearms rotate without crossing', () => {
  const m = one({ noElbowSwap: true }).r.swings[0].metrics;
  assert.equal(m.crossoverFrom, 'hands');
  assert.ok(m.crossoverMs != null && Math.abs(m.crossoverMs - 30) < 40, String(m.crossoverMs));
});


test('power move: trail arm straightening speed is measured, and higher when the arm fires than when it stays bent', () => {
  const a = one({}).r.swings[0].metrics, b = one({ bentImpact: true }).r.swings[0].metrics;
  assert.ok(a.trailArmSpeed > 0, String(a.trailArmSpeed));
  assert.ok(a.trailArmSpeed > (b.trailArmSpeed ?? -Infinity), `${a.trailArmSpeed} vs ${b.trailArmSpeed}`);
});

test('clubhead tracer is not shown from behind (it locks onto grass and legs there)', () => {
  const rows = Array.from({ length: 40 }, (_, i) => ({ t: i / 30, club: { x: 0.5 + 0.01 * i, y: 0.5 }, lm: null }));
  const c = clubMetrics(rows, { addr: 0, top: 10, impact: 20, fin: 30 }, { view: 'behind' });
  assert.equal(c.ok, false);
  assert.equal(c.reason, 'behind');
});

test('trail hip readings are measured, scored only, and never become the priority', () => {
  const { r } = one({});
  const m = r.swings[0].metrics;
  assert.ok(Number.isFinite(m.trailHipTop));
  assert.notEqual(r.swings[0].priority, 'trailHipTop');
});

test('any hips shooting out past the target is a warning and flags over the top', async () => {
  const { PROFILE } = await import('../swing.js');
  const { sliceCheck } = await import('../playbook.js');
  assert.equal(PROFILE.earlyExt.ok, PROFILE.earlyExt.good); // no 'close' band
  assert.ok(sliceCheck({ earlyExt: 0.16 }, { earlyExt: 'work' }).some((c) => /Hips shoot/.test(c.name)));
  assert.ok(!sliceCheck({ earlyExt: 0.07 }, { earlyExt: 'good' }).some((c) => /Hips shoot/.test(c.name)));
});

test('confidence: a clean swing is High and keeps its grades', () => {
  const { r } = one({});
  const sw = r.swings[0];
  assert.equal(sw.confidence.name, 'High');
  assert.ok(!Object.values(sw.grades).some((g) => g === 'low' || g === 'nr'));
});

test('confidence: hands lost in most of the swing makes it Not reliable, with no Work-on cue', () => {
  const { frames, times } = makeSwing({});
  frames.forEach((f, i) => { if (f.t > times.address && f.t < times.impact + 0.4 && i % 3) { f.lm[15].visibility = 0.05; f.lm[16].visibility = 0.05 } });
  const sw = analyzeRun(frames, { hand: 'R' }).swings[0];
  assert.equal(sw.confidence.name, 'Not reliable');
  assert.ok(Object.values(sw.grades).every((g) => g === 'nr' || g === 'na'));
  assert.equal(sw.priority, null);
});

test('backup address: tracker wobble at address still finds the start of the takeaway', () => {
  const { frames, times } = makeSwing({});
  frames.forEach((f) => { if (f.t < times.address) { const w = 0.004 * Math.sin(f.t * 2 * Math.PI * 30); for (const k of [15, 16, 17, 18, 19, 20, 21, 22]) f.lm[k].x += w } });
  const sw = analyzeRun(frames, { hand: 'R' }).swings[0];
  assert.ok(sw.confidence.reasons.some((x) => /estimated/.test(x)), sw.confidence.reasons.join(' | '));
  assert.ok(Math.abs(sw.times.address - times.address) < 0.1, `address ${sw.times.address} vs ${times.address}`);
});

test('hip-swap guard swaps mixed-up hip labels back', async () => {
  const { fixHipSwaps } = await import('../swing.js');
  const { frames } = makeSwing({});
  const k = 50, a = { ...frames[k].lm[23] }, b = { ...frames[k].lm[24] };
  frames[k].lm[23] = b; frames[k].lm[24] = a;
  fixHipSwaps(frames);
  assert.ok(Math.abs(frames[k].lm[23].x - a.x) < 1e-9);
});

test('behind view: a trail hip that never clears back is flagged, with a likely cause', () => {
  const sw = behind({ trailBack: 0 }).swings[0];
  assert.equal(sw.grades.trailHipBack, 'work', String(sw.metrics.trailHipBack));
  assert.equal(sw.priority, 'trailHipBack');
});

test('confidence: a golfer filling about 10% of the frame (torso) is not marked down for size', () => {
  const { frames } = makeSwing({});
  for (const f of frames) for (const p of f.lm) { p.x = 0.5 + (p.x - 0.5) * 0.45; p.y = 0.5 + (p.y - 0.5) * 0.45 }
  const sw = analyzeRun(frames, { hand: 'R' }).swings[0];
  assert.ok(!sw.confidence.reasons.some((r) => /small/.test(r)), sw.confidence.reasons.join(' | '));
});

test('confidence: size is judged against the crop box, not the whole frame', () => {
  const { frames } = makeSwing({});
  for (const f of frames) for (const p of f.lm) { p.x = 0.5 + (p.x - 0.5) * 0.25; p.y = 0.5 + (p.y - 0.5) * 0.25 }
  const whole = analyzeRun(frames, { hand: 'R' }).swings[0];
  assert.ok(whole.confidence.reasons.some((r) => /small/.test(r)), 'tiny golfer in the whole frame is marked down');
  const cropped = analyzeRun(frames, { hand: 'R', fill: 0.4 }).swings[0];
  assert.ok(!cropped.confidence.reasons.some((r) => /small/.test(r)), cropped.confidence.reasons.join(' | '));
});

test('one grip: one hand hidden for a quarter of the swing costs no confidence and keeps the grades', () => {
  const clean = analyzeRun(makeSwing({}).frames, { hand: 'R' }).swings[0];
  const { frames, times } = makeSwing({});
  const a = times.address, span = times.impact - a;
  frames.forEach((f) => { if (f.t > a + 0.2 * span && f.t < a + 0.6 * span) { f.lm[15].visibility = 0.05; f.lm[15].x = 0.9; f.lm[15].y = 0.98 } });
  const sw = analyzeRun(frames, { hand: 'R' }).swings[0];
  assert.equal(sw.handFixes, 0);
  assert.equal(sw.confidence.name, clean.confidence.name, sw.confidence.reasons.join(' | '));
  assert.deepEqual(sw.grades, clean.grades);
});

test('one grip: both hands lost for a big share of the swing still lowers confidence', () => {
  const { frames, times } = makeSwing({});
  const a = times.address, span = times.finish ? times.finish - a : (times.impact - a) * 1.6;
  frames.forEach((f, i) => { if (f.t > a && f.t < a + span && i % 3 === 0) { f.lm[15].visibility = 0.05; f.lm[16].visibility = 0.05 } });
  const sw = analyzeRun(frames, { hand: 'R' }).swings[0];
  assert.ok(sw.handFixes > 0);
  assert.ok(sw.confidence.level < 4, sw.confidence.reasons.join(' | '));
  assert.ok(sw.confidence.reasons.some((r) => /both hands/.test(r)));
});

test('index.html loads swing.js and playbook.js with the same version tag (no mixed cached code)', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const v = [...html.matchAll(/from '\.\/(swing|playbook)\.js\?v=(\w+)'/g)].map((m) => m[2]);
  assert.ok(v.length >= 2); assert.ok(v.every((x) => x === v[0]));
  const { VERSION } = await import('../swing.js');
  assert.equal(String(VERSION), v[0], 'VERSION in swing.js matches the import tag');
  assert.equal(html.match(/const PAGE_V = (\d+)/)[1], v[0], 'PAGE_V matches the import tag');
});

test('slice check: trail hip moving toward the ball by impact is a behind-view slice cause', async () => {
  const { sliceCheck } = await import('../playbook.js');
  assert.ok(sliceCheck({ trailHipBall: 0.15 }, { trailHipBall: 'work' }).some((c) => /Trail hip moves toward the ball/.test(c.name)));
  assert.ok(!sliceCheck({ trailHipBall: 0.02 }, { trailHipBall: 'good' }).some((c) => /Trail hip moves toward the ball/.test(c.name)));
});

test('frame rate: a 240 fps swing with each frame repeated 4 times reads about 60 real fps and warns', () => {
  const { frames } = makeSwing({ fps: 240 });
  const rep = frames.map((f, i) => ({ ...f, lm: frames[i - (i % 4)].lm.map((k) => ({ ...k })) }));
  const sw = analyzeRun(rep, { hand: 'R' }).swings[0];
  assert.ok(sw.metrics.realFps > 45 && sw.metrics.realFps < 80, String(sw.metrics.realFps));
  assert.ok(sw.warnings.some((w) => /real frames per second/.test(w)));
  const clean = analyzeRun(makeSwing({ fps: 240 }).frames, { hand: 'R' }).swings[0];
  assert.ok(clean.metrics.realFps > 200, String(clean.metrics.realFps));
  assert.ok(!clean.warnings.some((w) => /real frames per second/.test(w)));
});

test('head: a 3 in drop toward the ball at impact is on model, a 3 in rise is Work', () => {
  const drop = analyzeRun(makeSwing({ headDrop: 0.15 }).frames, { hand: 'R' }).swings[0];
  assert.equal(drop.grades.headRise, 'good'); assert.equal(drop.grades.headDrift, 'good');
  const rise = analyzeRun(makeSwing({ headRise: 0.15 }).frames, { hand: 'R' }).swings[0];
  assert.equal(rise.grades.headRise, 'work');
  assert.notEqual(rise.priority, 'headDrift');
});

test('focus: fundamentals come first, in order, and at most two are shown', async () => {
  const { pickFocus } = await import('../swing.js');
  const f = pickFocus({ insideDrop: 'work', trailHipBack: 'good', trailHipBall: 'good', earlyExt: 'work', headDrift: 'work', pathOutDeg: 'good' }, 'behind');
  assert.deepEqual(f.map((x) => x.key), ['insideDrop', 'earlyExt']);
  assert.equal(f[0].fundamental, 2);
  const g = pickFocus({ trailHipBall: 'work', insideDrop: 'ok', earlyExt: 'work' }, 'behind');
  assert.deepEqual(g.map((x) => [x.fundamental, x.key]), [[1, 'trailHipBall'], [2, 'insideDrop']]);
  assert.deepEqual(pickFocus({ trailHipBack: 'good', insideDrop: 'good', headDrift: 'ok' }, 'behind'), []);
  const fr = pickFocus({ takeawayDeg: 'good', finishHigh: 'work', armsFirstMs: 'work' }, 'front');
  assert.deepEqual(fr.map((x) => [x.fundamental, x.key]), [[3, 'finishHigh'], [null, 'armsFirstMs']]);
});

test('behind: hands that start at hip height still get "Hands drop inside" and "Path swings out" (the level falls back to 35% of the climb)', () => {
  const sw = behind({ handsY: 0.5 }).swings[0];
  assert.notEqual(sw.metrics.insideDrop, null);
  assert.notEqual(sw.metrics.pathOutDeg, null);
  assert.notEqual(sw.grades.insideDrop, 'na');
  const normal = behind({}).swings[0];
  assert.notEqual(normal.metrics.insideDrop, null);
});

test('trail hip back is the farthest it gets before the top, so an early peak that eases back still counts', () => {
  const clean = behind({}).swings[0];
  assert.ok(clean.metrics.trailHipBack >= 0.065, String(clean.metrics.trailHipBack));
  assert.equal(clean.grades.trailHipBack, 'good');
});

test('face-on head movement has a wider target than from behind', async () => {
  const { PROFILE, targetText } = await import('../swing.js');
  assert.ok(PROFILE.headDriftFront.good > PROFILE.headDrift.good);
  assert.match(targetText('headDrift', undefined, 'front'), /0\.4/);
  assert.match(targetText('headDrift', undefined, 'behind'), /0\.2/);
});

test('shaft lean: hands ahead of the clubhead read as degrees, in line is zero, left-handers mirror', async () => {
  const { shaftLean, gradeLean } = await import('../swing.js');
  const ar = 16 / 9, hands = { x: 0.5, y: 0.4 }, dy = 0.3;
  const tapAt = (d, sign = 1) => ({ x: 0.5 - sign * Math.tan(d * Math.PI / 180) * dy / ar, y: 0.4 + dy });
  assert.ok(Math.abs(shaftLean(hands, tapAt(10), 'R', ar) - 10) < 1e-6);
  assert.ok(Math.abs(shaftLean(hands, tapAt(0), 'R', ar)) < 1e-6);
  assert.ok(Math.abs(shaftLean(hands, tapAt(10, -1), 'L', ar) - 10) < 1e-6);
  assert.ok(shaftLean(hands, tapAt(-6), 'R', ar) < 0); // hands behind the clubhead
  assert.equal(shaftLean(hands, { x: 0.5, y: 0.41 }, 'R', ar), null); // clubhead not below the hands
  assert.equal(gradeLean('driver', 0), 'good'); assert.equal(gradeLean('driver', 12), 'work');
  assert.equal(gradeLean('iron', 10), 'good'); assert.equal(gradeLean('iron', 5), 'ok'); assert.equal(gradeLean('iron', 0), 'work');
  assert.equal(gradeLean('wedge', 14), 'good'); assert.equal(gradeLean('hybrid', 4), 'good');
});

test('hands versus the lead thigh is measured face-on at impact', () => {
  const { r } = one({});
  const v = r.swings[0].metrics.handsOverThigh;
  assert.ok(v === null || Number.isFinite(v));
});

test('impact can be set on another frame and the swing is measured again', async () => {
  const { remeasureSwing } = await import('../swing.js');
  const { r } = one({});
  const sw = r.swings[0], rows = r.run?.rows;
  const again = remeasureSwing(r.s, r.s ? Array(r.s.n).fill({}) : [], sw.base, sw.idx.impact + 2, {});
  assert.equal(again.idx.impact, sw.idx.impact + 2);
  assert.equal(remeasureSwing(r.s, [], sw.base, sw.idx.top, {}), null);
  assert.equal(remeasureSwing(r.s, [], sw.base, sw.idx.fin + 1, {}), null);
});

test('impact from the clubhead: first frame it reaches the ball side-to-side, near the hands-lowest frame', async () => {
  const { impactFromClub } = await import('../swing.js');
  const n = 60, rows = Array.from({ length: n }, (_, i) => ({ t: i * 0.004 }));
  const pts = rows.map((_, i) => ({ x: i < 10 ? 0.5 : 0.5 - 0.01 * (30 - i) * (i < 30 ? 1 : 0) + (i >= 30 ? 0.02 * (i - 30) : 0), y: 0.8 }));
  const sw = { addr: 0, top: 12, impact: 28, fin: 55 };
  const k = impactFromClub(pts, rows, sw);
  assert.ok(k != null && k >= 30 && k <= 32, String(k)); // x passes 0.5 just after frame 30
  assert.equal(impactFromClub(pts.map(() => null), rows, sw), null); // no clubhead points: keep the hands-based frame
});

test('hands over the lead leg: irons want the hands at the centre of the lead leg or ahead, driver in line', async () => {
  const { gradeHandsThigh } = await import('../swing.js');
  assert.equal(gradeHandsThigh('iron', 1.5), 'good'); assert.equal(gradeHandsThigh('iron', -5), 'work');
  assert.equal(gradeHandsThigh('wedge', -0.5), 'ok'); assert.equal(gradeHandsThigh('driver', 0), 'good');
  assert.equal(gradeHandsThigh('driver', 6), 'work'); assert.equal(gradeHandsThigh('iron', null), 'na');
});

test('hands lost in the fast zone before impact: hand rows are Not reliable with their own reason, body rows keep their grades', () => {
  const { frames, times } = makeSwing({});
  for (const f of frames) if (f.t > times.impact - 0.09 && f.t <= times.impact + 0.01) { const l = f.lm; l[16] = { x: l[28].x, y: l[28].y, visibility: 0.9 }; l[15] = { x: l[27].x, y: l[27].y, visibility: 0.9 } }
  const sw = analyzeRun(frames, { hand: 'R' }).swings[0];
  assert.equal(sw.grades.trailArmImpactDeg, 'nr');
  assert.equal(sw.grades.crossoverMs, 'nr');
  assert.match(sw.confidence.rowReasons.trailArmImpactDeg, /fast part of the downswing/);
  assert.equal(sw.grades.headDrift, 'good');
});

test('a clip that ends while the hands are still rising gives no finish grade, and says so', () => {
  const { frames, times } = makeSwing({});
  const cut = frames.filter((f) => f.t <= times.impact + 0.12);
  const sw = analyzeRun(cut, { hand: 'R' }).swings[0];
  assert.ok(sw, 'swing found in the shortened clip');
  assert.equal(sw.metrics.finishCut, true);
  assert.equal(sw.metrics.finishHigh, null);
  assert.equal(sw.grades.finishHigh, 'na');
});

test('a clip that cuts to another golfer is cut at the right frame, only the first part is analysed, and the guard can be turned off', () => {
  const { frames, times } = makeSwing({});
  const mk = (f) => ({ ...f, lm: f.lm && f.lm.map((p) => ({ ...p, x: 0.5 + (p.x - 0.5) * 1.6 + 0.2, y: 0.5 + (p.y - 0.5) * 1.6 })) });
  const at = frames.findIndex((f) => f.t > times.top + 0.02);
  const joined = [...frames.slice(0, at), ...frames.slice(at, at + 12).map(mk)];
  const cut = detectCut(joined, 1);
  assert.equal(cut.i, at);
  assert.equal(cut.keep, 'before');
  const res = analyzeRun(joined, { hand: 'R' });
  assert.equal(res.cut.i, at);
  assert.ok(joined.slice(at).every((f) => !f.lm), 'frames after the cut are not tracked');
  analyzeRun(joined, { hand: 'R', guard: false });
  assert.ok(joined.slice(at).every((f) => f.lm), 'with the guard off the frames come back');
  assert.equal(detectCut(makeSwing({}).frames, 1), null);
});

test('impossible timing blanks the rows that read impact, keeps the backswing rows, and turns off with the guard', () => {
  const { frames, times } = makeSwing({});
  const ta = times.address, tt = times.top;
  const slowBack = frames.map((f) => ({ ...f, t: f.t <= tt ? ta + (f.t - ta) * 8 : f.t + (tt - ta) * 7 }));
  const sw = analyzeRun(slowBack, { hand: 'R' }).swings[0];
  assert.equal(sw.guarded, true);
  assert.equal(sw.grades.headDrift, 'nr');
  assert.equal(sw.grades.trailArmImpactDeg, 'nr');
  assert.equal(sw.grades.trailElbowDeg, 'good');
  assert.match(sw.confidence.rowReasons.headDrift, /impossibly short/);
  const off = analyzeRun(slowBack, { hand: 'R', guard: false }).swings[0];
  assert.equal(off.guarded, false);
  assert.equal(off.grades.headDrift, 'good');
});

test('hands lost only in the follow-through do not cost confidence', () => {
  const { frames, times } = makeSwing({});
  for (const f of frames) if (f.t > times.impact + 0.3) { f.lm[15].visibility = 0.05; f.lm[16].visibility = 0.05 }
  const sw = analyzeRun(frames, { hand: 'R' }).swings[0];
  assert.equal(sw.confidence.name, 'High');
  assert.equal(sw.warnings.length, 0);
});
