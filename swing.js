export const VERSION = 53; // the merged PR number; shown on the website. Keep equal to PAGE_V and ?v= in index.html
// Circle of Speed: swing analysis from MediaPipe pose landmarks (face-on view).
// Pure functions, no browser APIs, so the same code runs in the page and in Node tests.
//
// Two camera views: 'front' (face-on) and 'behind' (down-the-line, camera behind the hands
// looking at the target). Each view has its own metrics.
//
// Input frames: [{t, lm}] where t is REAL time in seconds (slow-motion already undone)
// and lm is the 33 MediaPipe pose landmarks [{x, y, visibility}] in 0..1 image coordinates
// (x to the right, y down), or null when no body was found.
//
// Everything is converted to "canonical" coordinates first: x grows toward the target (front view)
// or toward the ball, away from the golfer (behind view), and
// "lead"/"trail" replace left/right, so a left-handed golfer is handled by the same code.
// Distances are in torso lengths (shoulder midpoint to hip midpoint), so the numbers do not
// depend on how far away the camera stands.

export const PROFILE = {
  // Each metric: good / ok thresholds and which way is better.
  takeawayDeg:   { good: 30,  ok: 45,  better: 'low'  }, // hands' rise angle in the first part of the takeaway
  trailElbowDeg: { good: 155, ok: 140, better: 'high' }, // straightest the trail arm stays until hip height
  armsFirstMs:   { good: 0,   ok: -40, better: 'high' }, // arms start down before the body unwinds (ms)
  crossoverMs:   { good: [-20, 150], ok: [-60, 250], better: 'range' }, // trail hand passes lead hand (knuckles; elbows as backup), vs impact (ms). Estimate: tune on real swings
  finishHigh:    { good: 0.2, ok: 0,   better: 'high' }, // hands at the finish, torso lengths above the lead shoulder
  headDriftFront: { good: 0.40, ok: 0.55, better: 'low' }, // face-on: the head moves sideways in a good backswing (Rory 0.37), so this is wider than from behind
  headDrift:     { good: 0.20, ok: 0.30, better: 'low' }, // torso lengths: biggest sideways or upward head move, address to impact; a drop is allowed (user: spine tilt toward the ball)
  headRise:      { good: 0.05, ok: 0.10, better: 'low' }, // torso lengths the head is higher at impact than at address
  hipSway:       { good: 0.20, ok: 0.35, better: 'low' }, // torso lengths
  shoulderLoad:  { good: 0.55, ok: 0.75, better: 'low' }, // shoulder width at the top / at address (smaller = more turned, loaded)
  trailArmImpactDeg: { good: 160, ok: 145, better: 'high' }, // trail elbow at impact (180 = fully extended)
  trailArmSpeed: { good: 1000, ok: 600, better: 'high' }, // fastest the trail elbow straightens, top to just after impact (°/s). Estimate: tune on real swings
  // Behind view (first-guess targets: tune them with real swings)
  insideDrop:    { good: 0.05, ok: -0.05, better: 'high' }, // hands lower/closer to the body coming down than going up, at hip height
  pathOutDeg:    { good: [25, 60], ok: [15, 70], better: 'range' }, // hands travel out toward the ball, hip height to impact
  shoulderOpen:  { good: 0.15, ok: 0.30, better: 'low' }, // shoulders opened at impact vs address, torso lengths
  hipOpen:       { good: 0.25, ok: 0.40, better: 'low' }, // hips opened at impact vs address
  ballPos:       { good: [0.5, 1.1], ok: [0.2, 1.3], better: 'range' }, // clubhead at address: 0 = middle of the stance, 1 = the lead heel (driver: just inside the lead heel, set from the user's reading of Justin Thomas)
  earlyExt:      { good: 0.13, ok: 0.13, better: 'low' }, // hips moved toward the ball, address to impact. No 'close' band: any shooting out is a fault (user). User's clips: good form 0.07 and 0.12, hips shooting out 0.16
  trailHipBack:  { good: 0.124, ok: 0.074, better: 'high' }, // behind: the farthest the trail hip gets away from the ball, address to top. Set by the user: good about 2.5 in, ok about 1.5 in for a 6 ft golfer (a torso length is about 0.28 x height, 20.2 in at 6 ft). Rory McIlroy's clips measured 0.07 and 0.12 torso; the user's good day about 0.09
  trailHipBall:  { good: 0.05, ok: 0.05, better: 'low' }, // behind: trail hip moved toward the ball, address to impact. First guess
  trailHipTop:   { good: 0.03, ok: -0.05, better: 'high' }, // face-on: trail hip moved toward the target, address to top (an early sway away is allowed). First guess
  // Detection settings
  minPeakSpeed: 6,    // torso lengths per second: slower hand peaks are not counted as swings
  stillSpeed: 1.0,    // below this the hands count as still (address)
  minGap: 1.2,        // seconds between swings
};

export const METRICS_FRONT = [
  { key: 'trailArmImpactDeg', name: 'Trail arm fires through impact', unit: '°',
    cue: 'The trail arm extends hard through the ball, pushing the trail hand past the lead hand.' },
  { key: 'trailArmSpeed', name: 'Trail arm straightens fast', unit: '°/s',
    cue: 'The power move: the trail arm straightens hard and fast through the ball, pushing the hands past.' },
  { key: 'takeawayDeg',   name: 'Low and back takeaway', unit: '°',
    cue: 'Hands travel back low, close to the ground, before they lift.' },
  { key: 'trailElbowDeg', name: 'Trail arm extends early', unit: '°',
    cue: 'Trail arm stays long through the takeaway instead of folding early.' },
  { key: 'shoulderLoad', name: 'Shoulders load the backswing', unit: '',
    cue: 'The shoulders turn fully so the backswing is loaded; the club stays under the shoulder line.' },
  { key: 'armsFirstMs',   name: 'Arms start the downswing', unit: ' ms',
    cue: 'Arms start down first; shoulders and hips follow on their own.' },
  { key: 'crossoverMs',   name: 'Trail hand overtakes lead hand', unit: ' ms',
    cue: 'The trail arm rotates over the lead arm just after impact (read from the hand points; an estimate).' },
  { key: 'finishHigh',    name: 'Hands swing up over the lead shoulder', unit: ' torso lengths',
    cue: 'After impact the hands reach a high point over the lead shoulder before folding; the final finish can be lower.' },
  { key: 'headRise',      name: 'Head does not rise', unit: ' torso lengths',
    cue: 'The head does not come up before impact; it may drop a little as the spine tilts toward the ball.' },
  { key: 'headDrift',     name: 'Head does not move too much', unit: ' torso lengths',
    cue: 'Some head movement is fine; a big move sideways or up is not. A drop toward the ball is allowed.' },
  { key: 'hipSway',       name: 'Hips stay centred', unit: ' torso lengths',
    cue: 'Hips turn in place rather than sliding toward or away from the target.' },
  { key: 'trailHipTop', name: 'Trail hip turns toward the target by the top', unit: ' torso lengths', coach: false,
    cue: 'Face-on, the trail hip may sway away a little at the start, but by the top it has turned back toward the target (scored only).' },
];

export const METRICS_BEHIND = [
  { key: 'insideDrop', name: 'Hands drop inside', unit: ' torso lengths',
    cue: 'Coming down, the hands drop lower and closer to the body than they went up, never out over the top.' },
  { key: 'pathOutDeg', name: 'Path swings out to the ball', unit: '°',
    cue: 'From hip height the hands swing out toward the ball, inside-out, then straighten as the body turns.' },
  { key: 'shoulderOpen', name: 'Shoulders not open at impact', unit: ' torso lengths',
    cue: 'Shoulders arrive close to square at impact; the arms, not the shoulders, deliver the club.' },
  { key: 'hipOpen', name: 'Hips not spinning out', unit: ' torso lengths',
    cue: 'Hips turn but do not over-rotate before the arms arrive.' },
  { key: 'earlyExt', name: 'Hips stay back', unit: ' torso lengths',
    cue: 'Hips stay back instead of thrusting toward the ball, so the arms have room to swing out.' },
  { key: 'trailHipBack', name: 'Trail hip moves back in the backswing', unit: ' torso lengths',
    cue: 'From behind, the trail hip clears back, away from the ball, on the way to the top: it is the post you turn around.' },
  { key: 'trailHipBall', name: 'Trail hip stays off the ball at impact', unit: ' torso lengths', coach: false,
    cue: 'From behind, the trail hip does not move toward the ball by impact; the circle of speed keeps it back (scored only).' },
  { key: 'headRise', name: 'Head does not rise', unit: ' torso lengths',
    cue: 'The head does not come up before impact; it may drop a little as the spine tilts toward the ball.' },
  { key: 'headDrift', name: 'Head does not move too much', unit: ' torso lengths',
    cue: 'Some head movement is fine; a big move sideways or up is not. A drop toward the ball is allowed.' },
];
export const metricsFor = (view) => (view === 'behind' ? METRICS_BEHIND : METRICS_FRONT);
export const METRICS = METRICS_FRONT;

const LEFT = { sh: 11, el: 13, wr: 15, idx: 19, pk: 17, hip: 23, kn: 25, ank: 27 };
const RIGHT = { sh: 12, el: 14, wr: 16, idx: 20, pk: 18, hip: 24, kn: 26, ank: 28 };

const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const median = (a) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const deg = (r) => r * 180 / Math.PI;
function angleAt(a, b, c) { // angle ABC in degrees
  const v1 = { x: a.x - b.x, y: a.y - b.y }, v2 = { x: c.x - b.x, y: c.y - b.y };
  const d = Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y) || 1;
  return deg(Math.acos(Math.max(-1, Math.min(1, (v1.x * v2.x + v1.y * v2.y) / d))));
}

/** Convert one frame of landmarks to canonical points. hand: 'R' or 'L'. */
export function canon(lm, hand = 'R', ar = 1) { // ar = video width / height: x is scaled so x and y use the same units
  // Front view: a right-hander's target is image right. Behind view: a right-hander's ball is image right.
  const flip = hand === 'L';
  const P = (i) => ({ x: (flip ? 1 - lm[i].x : lm[i].x) * ar, y: lm[i].y, v: lm[i].visibility ?? 1 });
  // Right-handed golfer facing the camera: lead side is the body's left.
  const L = flip ? RIGHT : LEFT, T = flip ? LEFT : RIGHT;
  const p = {
    nose: P(0),
    head: lm.length > 8 ? mid(P(7), P(8)) : P(0), // middle of the ears: the nose swings around as the head turns
    lS: P(L.sh), lE: P(L.el), lW: P(L.wr), lH: P(L.hip), lK: lm[L.kn] ? P(L.kn) : P(L.ank), lA: P(L.ank),
    tS: P(T.sh), tE: P(T.el), tW: P(T.wr), tH: P(T.hip), tA: P(T.ank),
  };
  // Hand point: middle of the index and pinky knuckles when the tracker gives them (they sit past the wrist), else the wrist.
  const H = (side, w) => (lm.length > 20 ? mid(P(side.idx), P(side.pk)) : w);
  p.lHd = H(L, p.lW); p.tHd = H(T, p.tW);
  p.hands = mid(p.lW, p.tW);
  p.shM = mid(p.lS, p.tS);
  p.hipM = mid(p.lH, p.tH);
  p.torso = dist(p.shM, p.hipM);
  return p;
}

function smoothSeries(arr, half) {
  if (half < 1) return arr.slice();
  return arr.map((_, i) => {
    let s = 0, n = 0;
    for (let k = Math.max(0, i - half); k <= Math.min(arr.length - 1, i + half); k++) { s += arr[k]; n++; }
    return s / n;
  });
}

/** Build smoothed per-frame series for one continuous run of frames. */
export function series(frames, hand = 'R', ar = 1) {
  const rows = frames.filter((f) => f.lm).map((f) => ({ t: f.t, p: canon(f.lm, hand, ar) }));
  if (rows.length < 8) return null;
  const dt = median(rows.slice(1).map((r, i) => r.t - rows[i].t)) || 1 / 60;
  const fps = 1 / dt;
  const half = Math.max(1, Math.round(0.012 * fps));
  const S = median(rows.map((r) => r.p.torso)) || 0.25;
  const pick = (fn) => smoothSeries(rows.map((r) => fn(r.p)), half);
  const s = {
    t: rows.map((r) => r.t), fps, S, n: rows.length, raw: rows.map((r) => r.p),
    hx: pick((p) => p.hands.x), hy: pick((p) => p.hands.y),
    lWx: pick((p) => p.lW.x), lWy: pick((p) => p.lW.y),
    tWx: pick((p) => p.tW.x), tWy: pick((p) => p.tW.y),
    noseX: pick((p) => p.nose.x), noseY: pick((p) => p.nose.y), headX: pick((p) => p.head.x), headY: pick((p) => p.head.y),
    hipX: pick((p) => p.hipM.x), hipY: pick((p) => p.hipM.y), tHipX: pick((p) => p.tH.x), lHipX: pick((p) => p.lH.x), lHy: pick((p) => p.lH.y), lKx: pick((p) => p.lK.x), lKy: pick((p) => p.lK.y),
    shW: pick((p) => Math.abs(p.lS.x - p.tS.x)), hipW: pick((p) => Math.abs(p.lH.x - p.tH.x)),
    elbow: pick((p) => angleAt(p.tS, p.tE, p.tW)), leadElbow: pick((p) => angleAt(p.lS, p.lE, p.lW)),
    lHx: pick((p) => p.lHd.x), tHx: pick((p) => p.tHd.x),
    lEx: pick((p) => p.lE.x), tEx: pick((p) => p.tE.x), lSy: pick((p) => p.lS.y),
  };
  const vel = (xs, ys) => xs.map((_, i) => {
    const a = Math.max(0, i - 1), b = Math.min(xs.length - 1, i + 1);
    const d = s.t[b] - s.t[a];
    return d > 0 && d < 4 * dt ? Math.hypot(xs[b] - xs[a], ys[b] - ys[a]) / d / S : 0;
  });
  s.v = vel(s.hx, s.hy);
  s.vL = vel(s.lWx, s.lWy);
  s.vT = vel(s.tWx, s.tWy);
  return s;
}

const idxAt = (s, t) => { let i = 0; while (i < s.n - 1 && s.t[i] < t) i++; return i; };
function argBy(s, a, b, fn, better) { // index in [a,b] where fn(i) is lowest ('min') or highest ('max')
  let best = -1, bv = better === 'min' ? Infinity : -Infinity;
  for (let i = Math.max(0, a); i <= Math.min(s.n - 1, b); i++) {
    const v = fn(i);
    if (better === 'min' ? v < bv : v > bv) { bv = v; best = i; }
  }
  return best;
}

/** Find swings and their phases in one continuous series. */
const IMPACT_LAG_S = 0.006;
export function findSwings(s, profile = PROFILE) {
  const peaks = [];
  for (let i = 1; i < s.n - 1; i++) {
    if (s.v[i] < profile.minPeakSpeed) continue;
    const a = idxAt(s, s.t[i] - 0.3), b = idxAt(s, s.t[i] + 0.3);
    if (argBy(s, a, b, (k) => s.v[k], 'max') === i) peaks.push(i);
  }
  peaks.sort((a, b) => s.v[b] - s.v[a]);
  const chosen = [];
  for (const p of peaks) if (chosen.every((q) => Math.abs(s.t[q] - s.t[p]) >= profile.minGap)) chosen.push(p);
  chosen.sort((a, b) => a - b);

  const swings = [];
  for (const p of chosen) {
    const top = argBy(s, idxAt(s, s.t[p] - 1.6), p, (k) => -s.hy[k], 'max'); // highest hands before the peak
    if (top < 0 || s.hy[top] > s.hipY[top] - 0.3 * s.S) continue; // hands never got above the hips: not a full swing
    if (s.t[top] - s.t[0] < 0.4) continue; // the clip starts at or near the top: no backswing to read
    let impact = argBy(s, top + 1, idxAt(s, s.t[top] + 0.8), (k) => s.hy[k], 'max'); // lowest hands after the top
    if (impact <= top) continue;
    if (s.hy[impact] < s.hipY[impact] - 0.1 * s.S) continue; // hands never came back down to the hips: a backswing speed peak, not a swing
    // The club reaches the ball a little after the hands are lowest (the club trails the hands): on the user's 1/8 clip about 6 ms real time, 1.5 frames.
    impact = Math.min(s.n - 1, impact + Math.round(IMPACT_LAG_S * s.fps)); // whole frames: 0 under 83 fps real, 1 from there, 2 from 250 fps
    // Address: from the fastest point of the backswing, walk back until the hands were still.
    // (The hands are also briefly still at the top, so the walk cannot start there.)
    // Address must be a real pause with the hands low (below the hips) for about 0.2 s: a slow early takeaway
    // or a pause partway up must not count as address.
    let addr = argBy(s, idxAt(s, s.t[top] - 1.5), top, (k) => s.v[k], 'max'), found = false;
    const settled = (i) => {
      if (s.hy[i] <= s.hipY[i]) return false;
      const a = idxAt(s, s.t[i] - 0.2); let still = 0;
      for (let k = a; k <= i; k++) if (s.v[k] < 0.5 * profile.stillSpeed) still++;
      return i - a >= 2 && still >= 0.8 * (i - a + 1);
    };
    while (addr > 0 && s.t[top] - s.t[addr] < 6) { if (settled(addr)) { found = true; break; } addr--; }
    let estimated = false;
    if (!found) { // Backup: the start of the takeaway. Walking back from the top, the last moment the hands were low and
      // stayed within a small box for 0.15 s. Displacement, not speed, so tracker wobble and a small waggle don't break it.
      const box = 0.1 * s.S, low = (i) => s.hy[i] > s.hipY[i];
      const calm = (i) => { const a = idxAt(s, s.t[i] - 0.15); if (i - a < 2) return false; for (let k = a; k <= i; k++) if (!low(k) || Math.hypot(s.hx[k] - s.hx[i], s.hy[k] - s.hy[i]) > box) return false; return true; };
      let k = idxAt(s, s.t[top] - 0.3);
      while (k > 0 && s.t[top] - s.t[k] < 4 && !calm(k)) k--;
      if (k > 0 && calm(k)) { addr = k; estimated = true; } else addr = idxAt(s, s.t[top] - 1.0);
    }
    let fin = idxAt(s, s.t[impact] + 0.2);
    while (fin < s.n - 1 && s.v[fin] >= profile.stillSpeed * 1.5 && s.t[fin] - s.t[impact] < 1.2) fin++;
    swings.push({ addr, top, impact, fin, peak: p, addressFound: found, addressEstimated: estimated });
  }
  return swings;
}

function grade(key, v, profile) {
  const r = profile[key];
  if (v == null || !Number.isFinite(v) || !r) return 'na';
  if (r.better === 'range') return v >= r.good[0] && v <= r.good[1] ? 'good' : v >= r.ok[0] && v <= r.ok[1] ? 'ok' : 'work';
  if (r.better === 'low') return v <= r.good ? 'good' : v <= r.ok ? 'ok' : 'work';
  return v >= r.good ? 'good' : v >= r.ok ? 'ok' : 'work';
}

export function targetText(key, profile = PROFILE, view = 'behind') {
  const r = profile[key === 'headDrift' && view === 'front' ? 'headDriftFront' : key], u = [...METRICS_FRONT, ...METRICS_BEHIND].find((m) => m.key === key)?.unit || '';
  if (!r) return '';
  if (r.better === 'range') return `${r.good[0]} to ${r.good[1]}${u}`;
  return `${r.better === 'low' ? '≤' : '≥'} ${r.good}${u}`;
}

/** Measure one swing. */
export function measure(s, sw, profile = PROFILE, view = 'front') {
  const { addr, top, impact, fin } = sw;
  const T = (i) => s.t[i];
  const m = {};

  // 1. Takeaway: rise angle while the hands move back the first half torso length.
  let j = addr;
  while (j < top && s.hx[addr] - s.hx[j] < 0.5 * s.S) j++;
  const back = (s.hx[addr] - s.hx[j]) / s.S, rise = (s.hy[addr] - s.hy[j]) / s.S;
  m.takeawayDeg = back > 0.05 ? deg(Math.atan2(rise, back)) : null;

  // 2. Trail arm: straightest it stays from address until the hands reach hip height.
  let k2 = addr;
  while (k2 < top && s.hy[k2] > s.hipY[k2]) k2++;
  let minEl = Infinity;
  for (let i = addr; i <= k2; i++) minEl = Math.min(minEl, s.elbow[i]);
  m.trailElbowDeg = Number.isFinite(minEl) ? minEl : null;

  // 3. Arms first: when shoulders and hips are most turned (narrowest face-on) vs when the hands start down.
  const from = addr + Math.floor((top - addr) / 2);
  const shT = T(argBy(s, from, impact, (i) => s.shW[i], 'min'));
  const hipT = T(argBy(s, from, impact, (i) => s.hipW[i], 'min'));
  // The hands often pause at the top: time the arms from the end of that pause (hands moving again).
  let down = top; while (down < impact && s.v[down] < profile.stillSpeed) down++;
  if (T(down) - T(top) < 0.05) down = top; // no real pause
  m.shoulderLagMs = (shT - T(down)) * 1000;
  m.hipLagMs = (hipT - T(down)) * 1000;
  m.armsFirstMs = Math.min(m.shoulderLagMs, m.hipLagMs);

  // 4. Crossover, read from the hands (index/pinky knuckles): the trail hand passes the lead hand toward the target and stays past.
  // Face-on the forearms can rotate without crossing, so the elbows are only a backup when the hands give no reading.
  const findCross = (gx) => {
    const start = Math.max(top, idxAt(s, T(impact) - 0.1)), end = idxAt(s, T(impact) + 0.4), hold = Math.max(2, Math.round(0.03 * s.fps));
    let wasBehind = false;
    for (let i = start; i <= end; i++) {
      if (gx(i) <= 0) { wasBehind = true; continue; }
      if (!wasBehind) continue;
      let ok = true; for (let k = i; k < Math.min(s.n, i + hold); k++) if (gx(k) <= 0) ok = false;
      if (ok) return i;
    }
    return -1;
  };
  let cross = findCross((i) => s.tHx[i] - s.lHx[i]);
  m.crossoverFrom = 'hands';
  if (cross < 0) { cross = findCross((i) => s.tEx[i] - s.lEx[i]); m.crossoverFrom = cross >= 0 ? 'elbows' : null; }
  m.crossoverMs = cross >= 0 ? (T(cross) - T(impact)) * 1000 : null;

  // Shoulder load: how narrow the shoulders look face-on at the top compared with address.
  m.shoulderLoad = s.shW[addr] > 0.05 * s.S ? s.shW[top] / s.shW[addr] : null;
  // Trail arm through impact: elbow angle at impact (a pro's trail arm is nearly straight there, then folds in the follow-through).
  m.trailArmImpactDeg = s.elbow[impact];
  // The power move: how fast the trail elbow straightens, top to 0.1 s after impact (over ±20 ms, so repeated frames do not matter).
  let rate = null;
  for (let i = top; i <= idxAt(s, T(impact) + 0.1); i++) {
    const a = idxAt(s, T(i) - 0.02), b = idxAt(s, T(i) + 0.02);
    if (b > a && T(b) > T(a)) { const r = (s.elbow[b] - s.elbow[a]) / (T(b) - T(a)); if (rate == null || r > rate) rate = r; }
  }
  m.trailArmSpeed = rate;
  // Arm bends (shown, not graded): lead and trail elbow angles halfway down, at impact and 0.1 s after.
  const ab = (i) => ({ lead: s.leadElbow[i], trail: s.elbow[i] });
  // Hands versus the lead thigh at impact (face-on, shown, not graded): sideways distance from the hand dot to the hip-to-knee line at hand height, torso lengths, + = hands ahead (toward the target).
  { const i = impact, dyk = s.lKy[i] - s.lHy[i];
    if (dyk > 0.05 * s.S) { const t = Math.max(-0.5, Math.min(1.5, (s.hy[i] - s.lHy[i]) / dyk)); m.handsOverThigh = (s.hx[i] - (s.lHipX[i] + t * (s.lKx[i] - s.lHipX[i]))) / s.S } else m.handsOverThigh = null }
  m.armBends = { down: ab(Math.round((top + impact) / 2)), impact: ab(impact), after: ab(idxAt(s, T(impact) + 0.1)) };

  // Hand speed gap: how much faster the trail hand moves than the lead hand at its peak.
  let gap = -Infinity;
  for (let i = top; i <= idxAt(s, T(impact) + 0.1); i++) gap = Math.max(gap, s.vT[i] - s.vL[i]);
  m.speedGap = Number.isFinite(gap) ? gap : null;

  // 5. Finish: how high the hands get above the lead shoulder after impact (a big, easy-to-track movement).
  let best = -Infinity, bestI = -1;
  for (let i = impact; i < s.n && T(i) - T(impact) <= 1.2; i++) { const v = (s.lSy[i] - s.hy[i]) / s.S; if (v > best) { best = v; bestI = i } }
  // If the high point is in the last few frames of the clip, the video ended while the hands were still rising: not a real result.
  m.finishCut = bestI >= s.n - 4 && T(bestI) - T(impact) < 1.2;
  m.finishHigh = Number.isFinite(best) && !m.finishCut ? best : null;


  // 6-7. Stability from address to impact.
  let head = 0, hip = 0;
  for (let i = addr; i <= impact; i++) {
    const dx = s.headX[i] - s.headX[addr], up = Math.max(0, s.headY[addr] - s.headY[i]); // a drop (down) is left out
    head = Math.max(head, Math.hypot(dx, up) / s.S);
    hip = Math.max(hip, Math.abs(s.hipX[i] - s.hipX[addr]) / s.S);
  }
  m.headDrift = head;
  m.headRise = Math.max(0, s.headY[addr] - s.headY[impact]) / s.S; // at impact only (user): rising during the turn is not counted
  m.hipSway = hip;
  m.trailHipTop = (s.tHipX[top] - s.tHipX[addr]) / s.S; // face-on: + = toward the target

  // Speed and tempo (reported, not graded).
  m.peakHandSpeed = Math.max(...s.v.slice(top, fin + 1));
  m.backswingS = T(top) - T(addr);
  m.downswingS = T(impact) - T(top);
  m.tempo = m.downswingS > 0 ? m.backswingS / m.downswingS : null;

  // Real-world scale: distances are in torso lengths (s.S). perHeight converts one torso length to a share of the golfer's
  // height, from the address frames: from behind the torso lies flat to the camera (torso = 0.28 x height); face-on the
  // torso leans toward the camera, so use hip-to-ankle instead (about 0.47 x height).
  { const lo = Math.max(0, addr - 3), hi = Math.min(s.n - 1, addr + 3), ref = [];
    for (let i = lo; i <= hi; i++) { const p = s.raw[i]; ref.push(view === 'behind' ? p.torso / 0.28 : (dist(p.lH, p.lA) + dist(p.tH, p.tA)) / 2 / 0.47) }
    const hgt = median(ref); m.perHeight = hgt > 0 ? s.S / hgt : null; }
  // Real frames per second: in the fast part of the downswing the hands never stop, so a frame where they barely move is a
  // repeat (slow-motion copies of a normal video, or a screen recording). Real fps = fps seen x share of frames that moved.
  { const a = Math.round(top + 0.3 * (impact - top)), steps = [];
    for (let i = Math.max(a, 1); i <= impact; i++) steps.push(dist(s.raw[i].hands, s.raw[i - 1].hands));
    if (steps.length >= 4) { const avg = steps.reduce((x, y) => x + y, 0) / steps.length; m.realFps = s.fps * steps.filter((d) => d > 0.15 * avg).length / steps.length; }
    else m.realFps = s.fps; }
  if (view === 'behind') measureBehind(s, sw, m);
  const list = metricsFor(view);
  const grades = {};
  for (const { key } of list) grades[key] = grade(key === 'headDrift' && view === 'front' ? 'headDriftFront' : key, m[key], profile);
  const focus = pickFocus(grades, view), priority = focus[0]?.key ?? null;
  const warnings = [];
  if (!sw.addressFound) warnings.push('No still address position found before this swing; takeaway numbers are less reliable.');
  if (m.downswingS > 0.7) warnings.push('The downswing took longer than 0.7 s. If this is a slow-motion video, set "Video speed" to how much it is slowed.');
  if (m.realFps < 100) warnings.push(`This clip has about ${Math.round(m.realFps)} real frames per second in the downswing${m.realFps < 0.8 * s.fps ? ' (the slow-motion copy repeats frames)' : ''}. Impact and timing are rough; film at 120 or 240 fps.`);
  return {
    times: { address: T(addr), top: T(top), impact: T(impact), finish: T(fin), crossover: cross >= 0 ? T(cross) : null },
    idx: { addr, top, impact, fin, cross },
    metrics: m, grades, priority, focus, warnings,
  };
}

/** Behind-view metrics (down-the-line). x grows toward the ball, away from the golfer. */
function measureBehind(s, sw, m) {
  const { addr, top, impact } = sw;
  // Level: hip height. If the hands never cross hip height (a golfer whose hands start at hip height, e.g. Rory McIlroy), use
  // the level 35% of the way from the address hand height up to the top hand height instead. Golfers who cross hip height
  // keep exactly the same numbers as before.
  const climb = (lv) => { let u = addr; while (u < top && s.hy[u] > lv(u)) u++; let d = top; while (d < impact && s.hy[d] < lv(d)) d++; return [u, d]; };
  let [up, dn] = climb((i) => s.hipY[i]);
  if (!(up < top && dn < impact)) { const L = s.hy[addr] - 0.35 * (s.hy[addr] - s.hy[top]); [up, dn] = climb(() => L); }
  m.insideDrop = up < top && dn < impact ? (s.hx[up] - s.hx[dn]) / s.S : null;
  // Path out to the ball: from hip height to impact. If the hands are already at impact by hip height (the segment is too short
  // to measure, as for a golfer whose hands start at hip height), take it from the 35% level instead.
  const pathFrom = (d) => { const dx = s.hx[impact] - s.hx[d], dy = s.hy[impact] - s.hy[d]; return d < impact && Math.hypot(dx, dy) > 0.1 * s.S ? deg(Math.atan2(dx, dy)) : null; };
  m.pathOutDeg = pathFrom(dn);
  if (m.pathOutDeg == null) { const L = s.hy[addr] - 0.35 * (s.hy[addr] - s.hy[top]); m.pathOutDeg = pathFrom(climb(() => L)[1]); }
  m.shoulderOpen = (s.shW[impact] - s.shW[addr]) / s.S;
  m.hipOpen = (s.hipW[impact] - s.hipW[addr]) / s.S;
  let ext = 0;
  for (let i = addr; i <= impact; i++) ext = Math.max(ext, (s.hipX[i] - s.hipX[addr]) / s.S);
  m.earlyExt = ext;
  // + = away from the ball. The farthest the trail hip gets before the top: a pro's peak comes early and eases back a little by the top.
  let back = -Infinity; for (let i = addr; i <= top; i++) back = Math.max(back, (s.tHipX[addr] - s.tHipX[i]) / s.S);
  m.trailHipBack = back;
  m.trailHipBall = (s.tHipX[impact] - s.tHipX[addr]) / s.S; // + = toward the ball
  m.leadHipTop = (s.lHipX[top] - s.lHipX[addr]) / s.S; // + = lead hip toward the ball by the top (shown, not graded: partly hidden from behind)
}

/** Check that the camera setup suits the chosen view. */
export function setupCheck(frames, hand = 'R', view = 'front', fill = 1) {
  // fill: the share of the frame height the tracker saw (the crop box height; 1 = whole frame). Size is judged against what the tracker saw.
  const ps = frames.filter((f) => f.lm).map((f) => ({ lm: f.lm, p: canon(f.lm, hand) }));
  const notes = [];
  if (!ps.length) return ['No golfer was found in the video.'];
  const feet = ps.filter(({ lm }) => (lm[27].visibility ?? 1) > 0.5 && (lm[28].visibility ?? 1) > 0.5 && lm[27].y < 0.99 && lm[28].y < 0.99).length / ps.length;
  if (feet < 0.4) notes.push('Feet are out of frame in many frames. A little more room below the golfer helps, but the swing is still analysed.');
  const h = median(ps.map(({ p }) => (p.lA.y + p.tA.y) / 2 - p.nose.y));
  if (h / fill < 0.25) notes.push('The golfer is small in the frame, which can make tracking less steady. A closer camera helps, but the swing is still analysed.');
  const w = median(ps.slice(0, Math.max(3, Math.round(ps.length / 10))).map(({ p }) => Math.abs(p.lS.x - p.tS.x) / (p.torso || 1)));
  if (view === 'front' && w < 0.45) notes.push('The shoulders look narrow at address, so the camera may be behind or angled. Face-on means square to the golfer, level with the hands. For a camera behind the golfer, choose the Behind view.');
  if (view === 'behind' && w > 0.6) notes.push('The shoulders look wide at address, so the camera may be in front of the golfer. Behind means the camera looks past your hands toward the target. For a camera facing you, choose the Front view.');
  return notes;
}

/** Which camera view the clip looks like, from shoulder width at address: wide = face-on, narrow = behind. view is null when unclear. */
export function detectView(frames, hand = 'R') {
  const ps = frames.filter((f) => f.lm).map((f) => canon(f.lm, hand));
  if (ps.length < 3) return { view: null, w: null };
  const w = median(ps.slice(0, Math.max(3, Math.round(ps.length / 10))).map((p) => Math.abs(p.lS.x - p.tS.x) / (p.torso || 1)));
  return { view: w >= 0.6 ? 'front' : w <= 0.4 ? 'behind' : null, w };
}

/**
 * Pose trackers sometimes put a wrist on the feet or ankles for a few frames (fast hands blur). In a golf swing the
 * hands never go below the knees, and they don't jump a long way for one frame and back, so such points are replaced by
 * a straight line between the good points on either side. Changes frames in place; returns how many points were fixed.
 */
/** From behind the two hips nearly overlap and the tracker can swap which one it calls left and right for a few frames.
 *  Swap them back when the swapped labels fit the previous frame clearly better. */
export function fixHipSwaps(frames) {
  const rows = frames.filter((f) => f.lm); let n = 0;
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  for (let i = 1; i < rows.length; i++) {
    const p = rows[i - 1].lm, l = rows[i].lm;
    const same = d(l[23], p[23]) + d(l[24], p[24]), swap = d(l[23], p[24]) + d(l[24], p[23]);
    if (same > 0.02 && swap < 0.5 * same) { const t = l[23]; l[23] = l[24]; l[24] = t; rows[i].hipSwapped = true; n++; }
  }
  return n;
}

export function cleanHands(frames) {
  // The hands hold the club together, so they are one grip, not two independent points.
  // A wrist is "bad" when it is hidden, below the knees, or spikes away from its neighbours.
  // One bad wrist: it is put back next to the good one, at the gap the two had in the nearest frames where both were seen.
  // The frame is not counted as lost. Only when both wrists are bad is the grip lost: then both are filled in from the frames around.
  const rows = frames.filter((f) => f.lm);
  const torso = (l) => Math.hypot((l[11].x + l[12].x - l[23].x - l[24].x) / 2, (l[11].y + l[12].y - l[23].y - l[24].y) / 2) || 0.2;
  const badOf = (w) => {
    const bad = rows.map((f) => {
      const l = f.lm, q = l[w];
      if ((q.visibility ?? 1) < 0.2) return true;
      const knee = Math.max(l[25].y, l[26].y), hip = (l[23].y + l[24].y) / 2;
      return q.y > knee + 0.25 * Math.abs(knee - hip);
    });
    for (let i = 0; i < rows.length; i++) { // one- or two-frame spikes away from both neighbours
      if (bad[i]) continue;
      let a = i - 1; while (a >= 0 && bad[a]) a--;
      let b = i + 1; while (b < rows.length && bad[b]) b++;
      if (a < 0 || b >= rows.length || b - a > 4) continue;
      const P = (k) => rows[k].lm[w], T = torso(rows[i].lm);
      const mx = (P(a).x + P(b).x) / 2, my = (P(a).y + P(b).y) / 2;
      if (Math.hypot(P(i).x - mx, P(i).y - my) > 1.2 * T && Math.hypot(P(a).x - P(b).x, P(a).y - P(b).y) < 0.8 * T) bad[i] = true;
    }
    return bad;
  };
  const B = { 15: badOf(15), 16: badOf(16) };
  const both = rows.map((_, i) => B[15][i] && B[16][i]);
  const okBoth = (i) => !B[15][i] && !B[16][i];
  let lost = 0;
  for (let i = 0; i < rows.length; i++) {
    if (okBoth(i) || both[i]) continue;
    const w = B[15][i] ? 15 : 16, g = w === 15 ? 16 : 15; // w is the bad wrist, g the good one
    let a = i - 1; while (a >= 0 && !okBoth(a)) a--;
    let b = i + 1; while (b < rows.length && !okBoth(b)) b++;
    // Gap from the bad hand to the good one, blended between the nearest frames before and after where both were seen,
    // so the grip does not jump where one-hand frames begin and end.
    const f = a >= 0 && b < rows.length ? (i - a) / (b - a) : a >= 0 ? 0 : 1;
    const gapAt = (k, kk, kg) => rows[k].lm[kk] && rows[k].lm[kg] ? { x: rows[k].lm[kk].x - rows[k].lm[kg].x, y: rows[k].lm[kk].y - rows[k].lm[kg].y } : null;
    for (const o of [0, 2, 4, 6]) { // the wrist, then that hand's pinky, index and thumb points, moved with the good hand
      const k = w + o, kg = g + o; if (!rows[i].lm[k] || !rows[i].lm[kg]) continue;
      const A = a >= 0 ? gapAt(a, k, kg) : null, Bg = b < rows.length ? gapAt(b, k, kg) : null;
      const P = A || Bg || { x: 0, y: 0 }, Q = Bg || A || { x: 0, y: 0 };
      rows[i].lm[k] = { x: rows[i].lm[kg].x + P.x + (Q.x - P.x) * f, y: rows[i].lm[kg].y + P.y + (Q.y - P.y) * f, visibility: 0.5, fixed: true };
    }
    rows[i].handOne = true;
  }
  for (let i = 0; i < rows.length; i++) {
    if (!both[i]) continue;
    let a = i - 1; while (a >= 0 && both[a]) a--;
    let b = i + 1; while (b < rows.length && both[b]) b++;
    if (a < 0 && b >= rows.length) continue;
    const f = a >= 0 && b < rows.length ? (i - a) / (b - a) : 0;
    for (const w of [15, 16]) for (const k of [w, w + 2, w + 4, w + 6]) {
      if (!rows[i].lm[k]) continue;
      const A = a >= 0 ? rows[a].lm[k] : rows[b].lm[k], Bk = b < rows.length ? rows[b].lm[k] : A;
      rows[i].lm[k] = { x: A.x + (Bk.x - A.x) * f, y: A.y + (Bk.y - A.y) * f, visibility: 0.5, fixed: true };
    }
    rows[i].handFixed = true; lost++;
  }
  return lost;
}

/**
 * Find a cut to another shot: the golfer's hip position or body size jumps and stays changed.
 * Compares the middle of the 5 frames before each frame with the 5 after. Returns { i, keep } (i = index into frames of the
 * first frame of the new shot, keep = which side is longer: 'before' or 'after'), or null.
 */
export function detectCut(frames, ar = 1) {
  const idx = []; frames.forEach((f, i) => { if (f.lm) idx.push(i) });
  const W = 4; if (idx.length < 2 * W + 2) return null;
  const pos = idx.map((i) => { const l = frames[i].lm, hx = (l[23].x + l[24].x) / 2 * ar, hy = (l[23].y + l[24].y) / 2, sx = (l[11].x + l[12].x) / 2 * ar, sy = (l[11].y + l[12].y) / 2; return { hx, hy, torso: Math.hypot(sx - hx, sy - hy) || 0.2 } });
  const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1] };
  const S = med(pos.map((p) => p.torso));
  for (let k = W; k + W <= pos.length; k++) {
    const A = pos.slice(k - W, k), B = pos.slice(k, k + W);
    const dx = med(B.map((p) => p.hx)) - med(A.map((p) => p.hx)), dy = med(B.map((p) => p.hy)) - med(A.map((p) => p.hy));
    const ratio = med(B.map((p) => p.torso)) / med(A.map((p) => p.torso));
    if (Math.hypot(dx, dy) > 0.3 * S || ratio > 1.4 || ratio < 1 / 1.4) {
      let at = k, big = 0; // the single frame step with the biggest change near here is the cut itself
      for (let j = Math.max(1, k - W); j <= Math.min(pos.length - 1, k + W); j++) { const d = Math.hypot(pos[j].hx - pos[j - 1].hx, pos[j].hy - pos[j - 1].hy) / S + Math.abs(Math.log(pos[j].torso / pos[j - 1].torso)); if (d > big) { big = d; at = j } }
      return { i: idx[at], keep: at >= pos.length - at ? 'before' : 'after' };
    }
  }
  return null;
}

/** Full analysis of one continuous run of frames. guard: false = show the numbers even if the clip cuts to another shot or the timing is impossible. */
export function analyzeRun(frames, { hand = 'R', profile = PROFILE, view = 'front', ar = 1, fill = 1, guard = true } = {}) {
  for (const f of frames) if (f.lm0) { f.lm = f.lm0; delete f.lm0 } // undo an earlier cut
  let cut = null;
  if (guard) {
    cut = detectCut(frames, ar);
    if (cut) for (let i = 0; i < frames.length; i++) if (frames[i].lm && (cut.keep === 'before' ? i >= cut.i : i < cut.i)) { frames[i].lm0 = frames[i].lm; frames[i].lm = null }
  }
  cleanHands(frames);
  fixHipSwaps(frames);
  const s = series(frames, hand, ar > 0 ? ar : 1);
  if (!s) return { s: null, swings: [], cut: cut && { ...cut, t: frames[cut.i].vt ?? frames[cut.i].t } };
  const rows = frames.filter((f) => f.lm);
  const cutInfo = cut && { ...cut, t: frames[cut.i].vt ?? frames[cut.i].t };
  return { s, cut: cutInfo, swings: findSwings(s, profile).map((sw) => buildSwing(s, rows, sw, profile, view, fill, guard)) };
}
function buildSwing(s, rows, sw, profile, view, fill, guard = true) {
  const r = measure(s, sw, profile, view);
  // Only the frames the swing rows read count: address to 0.2 s after impact (the hands are often lost in the follow-through, which no row here needs).
  let end = sw.impact; while (end < sw.fin && s.t[end + 1] - s.t[sw.impact] <= 0.2) end++;
  let n = 0; for (let i = sw.addr; i <= end; i++) if (rows[i]?.handFixed) n++;
  r.handFixes = n;
  const tot = end - sw.addr + 1;
  if (n > 0 && n <= 0.15 * tot) r.warnings.push(`Correction: the tracker lost both hands in ${n} of ${tot} frames of this swing (for example to the feet). The app filled those frames in from the frames around them.`);
  if (n > 0.15 * tot) r.warnings.push(`The tracker lost both hands in ${n} frames of this swing (for example on the feet), and the app filled those in. Numbers may be less accurate; a plainer background and brighter light help.`);
  r.confidence = confidence(s, sw, r, n / tot, view, fill, (i) => !!rows[i]?.handFixed, guard);
  r.guarded = !!r.confidence.guarded;
  applyConfidence(r, view);
  r.base = { addr: sw.addr, top: sw.top, impact: sw.impact, fin: sw.fin, peak: sw.peak, addressFound: sw.addressFound, addressEstimated: sw.addressEstimated };
  return r;
}
/** Measure a swing again with impact on a frame the person chose (an index into the tracked rows). Returns null if it is not between the top and the finish. */
export function remeasureSwing(s, rows, base, impactIdx, { profile = PROFILE, view = 'front', fill = 1, guard = true } = {}) {
  if (!(impactIdx > base.top && impactIdx < base.fin)) return null;
  return buildSwing(s, rows, { ...base, impact: impactIdx }, profile, view, fill, guard);
}

/* ---------- confidence: how much to trust what was measured ----------
 * 4 High, 3 Medium, 2 Low, 1 or less Not reliable. Each problem takes one step off. */
export const CONF_NAMES = { 4: 'High', 3: 'Medium', 2: 'Low', 1: 'Not reliable' };
/** The user's fundamentals, in priority order. The Work-on box shows the first two that are not on model. */
export const FUNDAMENTALS = [
  { n: 1, name: 'Hands low and in, so the trail hip clears away from the ball and makes space', rows: { behind: ['trailHipBack', 'trailHipBall'], front: ['takeawayDeg'] } },
  { n: 2, name: 'Swing out with the hands low (semi-low for irons)', rows: { behind: ['insideDrop', 'pathOutDeg'], front: [] } },
  { n: 3, name: 'Hip to over the shoulder, like throwing a heavy bag, for hand speed', rows: { behind: [], front: ['finishHigh', 'trailArmImpactDeg', 'trailArmSpeed'] } },
];
/** Up to two things to work on: fundamentals first (worst row of each), then any other coachable row graded Work. */
export function pickFocus(grades, view) {
  const out = [], used = new Set();
  for (const f of FUNDAMENTALS) {
    const rows = f.rows[view] || []; rows.forEach((k) => used.add(k));
    const key = rows.find((k) => grades[k] === 'work') || rows.find((k) => grades[k] === 'ok');
    if (key && out.length < 2) out.push({ fundamental: f.n, name: f.name, key });
  }
  for (const x of metricsFor(view)) {
    if (out.length >= 2) break;
    if (x.coach !== false && !used.has(x.key) && grades[x.key] === 'work') out.push({ fundamental: null, name: x.name, key: x.key });
  }
  return out;
}
const TIMING_ROWS = ['armsFirstMs', 'crossoverMs', 'trailArmSpeed'];
const TRAIL_HIP_ROWS = ['trailHipBack', 'trailHipBall', 'trailHipTop'];
const BACKSWING_ROWS = ['takeawayDeg', 'trailElbowDeg', 'shoulderLoad', 'trailHipBack', 'trailHipTop'];
const HAND_ROWS = ['pathOutDeg', 'insideDrop', 'trailArmImpactDeg', 'trailArmSpeed', 'crossoverMs'];
export function confidence(s, sw, r, fixShare, view, fill = 1, lostAt = null, guard = true) {
  const { addr, top, impact } = sw, m = r.metrics, reasons = [], rows = {}, rowReasons = {};
  let lvl = 4;
  if (fixShare > 0.4) { lvl = 1; reasons.push(`The tracker lost both hands in ${Math.round(fixShare * 100)}% of the swing.`); }
  else if (fixShare > 0.25) { lvl -= 2; reasons.push(`The tracker lost both hands in ${Math.round(fixShare * 100)}% of the swing.`); }
  else if (fixShare > 0.10) { lvl -= 1; reasons.push(`The tracker lost both hands in ${Math.round(fixShare * 100)}% of the swing.`); }
  if (!sw.addressFound) { lvl -= 1; reasons.push(sw.addressEstimated ? 'Address estimated from the start of the takeaway (no still address found).' : 'No address found; the start of the swing is a guess.'); }
  const down = s.t[impact] - s.t[top];
  if (m.tempo != null && (m.tempo < 1.5 || m.tempo > 5) || down < 0.15 || down > 0.7) { lvl -= 1; reasons.push(`Timing looks impossible (tempo ${m.tempo == null ? '–' : Math.round(m.tempo * 10) / 10} : 1, downswing ${Math.round(down * 1000)} ms): check the Video speed setting.`); }
  // A downswing under 0.12 s or a tempo above 10:1 is not a golf swing: impact was found on the wrong frame (a clip that ends or cuts away before the downswing, or a wrong Video speed). The rows that read impact are blanked; the backswing rows stay.
  let guarded = false;
  if (guard && (down < 0.12 || (m.tempo != null && m.tempo > 10))) {
    guarded = true;
    for (const k of Object.keys(r.grades)) if (!BACKSWING_ROWS.includes(k)) { rows[k] = -9; rowReasons[k] = 'The downswing looks impossibly short, so impact was probably not found: the clip may end before the downswing or cut to another shot.' }
  }
  if (s.S / fill < 0.08) { lvl -= 1; reasons.push('You are very small in the frame; move the camera closer or crop to the golfer.'); } // only when really tiny: the hands-lost share already counts ordinary tracking trouble
  // Impact check: at impact the hands must be back down near where they were at address.
  if (Math.abs(s.hy[impact] - s.hy[addr]) > 0.5 * s.S) { lvl = Math.min(lvl, 1); reasons.push('The impact frame could not be found reliably (the hands were not back down near address).'); }
  const fpsReal = m.realFps ?? s.fps;
  if (fpsReal < 100) for (const k of [...TIMING_ROWS, 'pathOutDeg']) rows[k] = -1; // too few real frames to place impact well
  // Hand rows are unreliable when the tracker lost the hands in the part of the swing the row reads (the fast zone just before impact, or the follow-through).
  if (lostAt) {
    const share = (a, b) => { let n = 0, t = 0; for (let i = Math.max(0, a); i <= Math.min(s.n - 1, b); i++) { t++; if (lostAt(i)) n++ } return t ? n / t : 0 };
    let ia = impact; while (ia > top && s.t[impact] - s.t[ia - 1] <= 0.1) ia--;
    let ib = impact; while (ib < s.n - 1 && s.t[ib + 1] - s.t[impact] <= 0.5) ib++;
    if (share(ia, impact) >= 0.3) for (const k of HAND_ROWS) { rows[k] = -9; rowReasons[k] = 'The tracker lost the hands in the fast part of the downswing, so this reading would be a guess.' }
    if (share(impact, ib) >= 0.3) { rows.finishHigh = -9; rowReasons.finishHigh = 'The tracker lost the hands after impact, so the finish height would be a guess.' }
  }
  if (view === 'behind') { // the lead hip never gets closer to the ball in the downswing; if it seems to, the hip labels are mixed up
    if ((s.lHipX[impact] - s.lHipX[top]) / s.S > 0.05) { for (const k of TRAIL_HIP_ROWS) rows[k] = -9; reasons.push('Trail hip rows: the tracker mixed up your two hips.'); }
    else if (m.trailHipBack >= 0.2 && m.leadHipTop > 0.05) { for (const k of TRAIL_HIP_ROWS) rows[k] = -1; reasons.push('Hip rows: the two hips disagree in the backswing, so one may be mislabelled.'); }
  }
  return { level: Math.max(1, lvl), name: CONF_NAMES[Math.max(1, lvl)], reasons, rows, rowReasons, guarded };
}
/** Grey out (low) or blank (nr) the grades the swing can't support, and pick the Work-on cue only from trusted rows. */
function applyConfidence(r, view) {
  const c = r.confidence; c.byRow = {};
  for (const k of Object.keys(r.grades)) {
    const l = Math.max(1, c.level + (c.rows[k] || 0)); c.byRow[k] = l;
    if (r.grades[k] === 'na') continue;
    if (l <= 1) r.grades[k] = 'nr'; // Low (2) keeps its grade and is shown with a Low confidence tag
  }
  r.focus = pickFocus(r.grades, view); r.priority = r.focus[0]?.key ?? null;
}

/**
 * Clubhead measurements from clubhead points found in the video (rows[i].club, image coords 0..1, or null).
 * rows are the frames with a body pose, in the same order as series(). Returns null when too few points were found.
 */
export function clubMetrics(rows, sw, { hand = 'R', view = 'front', S = 0.25 } = {}) {
  const flip = hand === 'L', n = rows.length;
  // From behind, the club points almost straight at the camera for much of the swing, so the shaft finder locks onto
  // grass, legs or the arms and draws a zigzag. Tested on two behind clips: both junk. Don't show it there.
  if (view === 'behind') return { ok: false, reason: 'behind', coverage: 0, pts: [], ballPos: null };
  // Keep only points that sit about one club length from the (cleaned) hands, and the same length every frame:
  // a real clubhead does, while moving grass, trees or a shaking camera do not.
  const reach = rows.map((r) => {
    if (!r.club || !r.lm) return null;
    const l = r.lm, hx = (l[15].x + l[16].x) / 2, hy = (l[15].y + l[16].y) / 2;
    const T = Math.hypot((l[11].x + l[12].x - l[23].x - l[24].x) / 2, (l[11].y + l[12].y - l[23].y - l[24].y) / 2) || 0.2;
    return Math.hypot(r.club.x - hx, r.club.y - hy) / T;
  });
  const rs = reach.filter((v) => v != null && v >= 0.8 && v <= 3.5).sort((a, b) => a - b), med = rs.length ? rs[rs.length >> 1] : null;
  const pts = rows.map((r, i) => r.club && med != null && reach[i] >= 0.8 && reach[i] <= 3.5 && Math.abs(reach[i] - med) <= 0.3 * med ? { x: flip ? 1 - r.club.x : r.club.x, y: r.club.y } : null);
  // and no wild jumps: a point far from both neighbours is dropped
  for (let i = 1; i < n - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    if (a && b && c && Math.hypot(b.x - a.x, b.y - a.y) > 3 * Math.hypot(c.x - a.x, c.y - a.y) + 0.05) pts[i] = null;
  }
  // fill short gaps
  for (let i = 0; i < n; i++) {
    if (pts[i]) continue;
    let a = i - 1; while (a >= 0 && !pts[a]) a--;
    let b = i + 1; while (b < n && !pts[b]) b++;
    if (a >= 0 && b < n && b - a <= 6) { const f = (i - a) / (b - a); pts[i] = { x: pts[a].x + (pts[b].x - pts[a].x) * f, y: pts[a].y + (pts[b].y - pts[a].y) * f, filled: true } }
  }
  const { addr, top, impact, fin } = sw;
  let have = 0; for (let i = addr; i <= fin; i++) if (pts[i] && !pts[i].filled) have++;
  const coverage = have / Math.max(1, fin - addr + 1);
  let down = 0; for (let i = top; i <= impact; i++) if (pts[i] && !pts[i].filled) down++;
  if (coverage < 0.5 || down < Math.max(3, (impact - top) * 0.6)) return { coverage, pts, ok: false, ballPos: null };
  // Ball position (face-on): where the clubhead rests at address, between the middle of the stance (0) and the lead heel (1).
  let ballPos = null;
  if (view === 'front' && rows[addr]?.lm) {
    const xs = []; for (let i = Math.max(0, addr - 3); i <= Math.min(n - 1, addr + 3); i++) if (pts[i] && !pts[i].filled) xs.push(pts[i].x);
    if (xs.length) {
      xs.sort((a, b) => a - b); const l = rows[addr].lm, X = (i) => (flip ? 1 - l[i].x : l[i].x);
      const mid = (X(27) + X(28)) / 2, hl = flip ? 30 : 29, lead = (l[hl] && (l[hl].visibility ?? 1) >= 0.3) ? X(hl) : X(flip ? 28 : 27);
      if (Math.abs(lead - mid) > 0.02) ballPos = (xs[xs.length >> 1] - mid) / (lead - mid);
    }
  }
  const t = rows.map((r) => r.t);
  // Repeated frames (a screen recording of slowed video shows each real frame several times) would make the speed
  // jump between 0 and a spike, so measure across one real frame step on each side.
  const k = Math.max(1, Math.round(n / Math.max(1, rows.filter((r) => !r.dup).length)));
  const speed = pts.map((p, i) => {
    const a = i - k, b = i + k;
    if (a < 0 || b >= n || !pts[a] || !pts[b] || !p) return null;
    return Math.hypot(pts[b].x - pts[a].x, pts[b].y - pts[a].y) / (t[b] - t[a]) / S;
  });
  let maxI = -1;
  for (let i = top; i < n && t[i] <= t[impact] + 0.12; i++) if (speed[i] != null && (maxI < 0 || speed[i] > speed[maxI])) maxI = i;
  const out = { ok: true, ballPos, ballGrade: grade('ballPos', ballPos, PROFILE), coverage, pts, maxI, maxSpeed: maxI >= 0 ? speed[maxI] : null, maxMs: maxI >= 0 ? (t[maxI] - t[impact]) * 1000 : null, pathDeg: null };
  if (view === 'behind') { // direction the clubhead travels in the last 60 ms before impact, from straight down toward the ball
    let a = impact; while (a > top && t[impact] - t[a - 1] <= 0.06) a--;
    const p0 = pts[a], p1 = pts[impact];
    if (p0 && p1 && a < impact && Math.hypot(p1.x - p0.x, p1.y - p0.y) > 0.1 * S) out.pathDeg = Math.atan2(p1.x - p0.x, p1.y - p0.y) * 180 / Math.PI;
  }
  return out;
}

/* ---------- shaft lean at impact (face-on, tapped by the user) ---------- */
// Degrees the hands are ahead of the clubhead toward the target, seen face-on. User's numbers: driver (or wood off a tee) about 0,
// hybrid about 4, mid-iron about 10, wedge up toward 14. The bands around them are first guesses until checked on more swings.
export const LEAN_TARGETS = {
  driver: { name: 'Driver', aim: 0,  good: [-2, 3],  ok: [-5, 6] },
  hybrid: { name: 'Hybrid or long iron', aim: 4, good: [1, 7], ok: [-1, 10] },
  iron:   { name: 'Mid-iron', aim: 10, good: [7, 13], ok: [4, 16] },
  wedge:  { name: 'Wedge', aim: 14, good: [10, 17], ok: [7, 20] },
};
/** hands, tap: image points (0..1). ar = video width / height. Positive = hands ahead of the clubhead toward the target. */
export function shaftLean(hands, tap, hand = 'R', ar = 1) {
  const sign = hand === 'L' ? -1 : 1, dx = sign * (hands.x - tap.x) * ar, dy = (tap.y - hands.y);
  if (!(dy > 0.02)) return null; // the clubhead must be below the hands
  return deg(Math.atan2(dx, dy));
}
export function gradeLean(club, lean) {
  const t = LEAN_TARGETS[club] || LEAN_TARGETS.iron;
  if (lean == null) return 'na';
  return lean >= t.good[0] && lean <= t.good[1] ? 'good' : lean >= t.ok[0] && lean <= t.ok[1] ? 'ok' : 'work';
}

/** Face-on impact from the tracked clubhead: the first frame where the clubhead reaches the ball's side-to-side position
 * (where the clubhead rested at address), within about 0.05 s of the hands-lowest frame. Returns a row index, or null. */
export function impactFromClub(pts, rows, sw, window = 0.05) {
  const xs = []; for (let i = sw.addr; i < Math.min(sw.addr + 10, sw.top); i++) if (pts[i] && !pts[i].filled) xs.push(pts[i].x);
  if (xs.length < 3) return null;
  xs.sort((a, b) => a - b); const ballX = xs[xs.length >> 1], tI = rows[sw.impact]?.t;
  if (tI == null) return null;
  let prev = null;
  for (let i = sw.top + 1; i < Math.min(rows.length, sw.fin); i++) {
    if (!pts[i]) continue;
    if (rows[i].t > tI + window) break;
    if (prev != null && rows[i].t >= tI - window && pts[prev].x < ballX && pts[i].x >= ballX) return i;
    prev = i;
  }
  return null;
}

/* Hands versus the centre of the lead leg at impact, face-on, inches (+ = hands ahead of the hip-to-knee line, toward the target).
 * User: hands about in line with the lead thigh at impact (lower with irons, higher with the driver); hands over the inner thigh
 * left the shaft too upright. Bands are first guesses. */
export const HANDS_THIGH_TARGETS = { driver: { good: [-2, 2], ok: [-4, 4] }, other: { good: [0, 3], ok: [-1, 5] } };
export function gradeHandsThigh(club, inches) {
  if (inches == null || !Number.isFinite(inches)) return 'na';
  const t = club === 'driver' ? HANDS_THIGH_TARGETS.driver : HANDS_THIGH_TARGETS.other;
  return inches >= t.good[0] && inches <= t.good[1] ? 'good' : inches >= t.ok[0] && inches <= t.ok[1] ? 'ok' : 'work';
}
