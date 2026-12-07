// Builds synthetic face-on swings as MediaPipe-style landmark frames, for tests.
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const rad = (d) => d * Math.PI / 180;

/**
 * opts: fps, hand ('R'|'L'), hipPeakMs / shoulderPeakMs (when each is most turned, relative to the top),
 * crossAfterImpactMs, liftEarly (true = hands rise steeply in the takeaway), bendEarly (trail arm folds early),
 * headSway (torso lengths), release ('up' | 'around')
 */
export function makeSwing(o = {}) {
  const fps = o.fps ?? 120, hand = o.hand ?? 'R';
  const tAddr = 0.6, tTop = tAddr + 0.85, tImp = tTop + 0.27, tFin = tImp + 0.45, tBack = tFin + 0.4, tEnd = tBack + 1.6;
  const tCross = tImp + (o.crossAfterImpactMs ?? 30) / 1000;
  const shPk = tTop + (o.shoulderPeakMs ?? 30) / 1000, hipPk = tTop + (o.hipPeakMs ?? 50) / 1000;
  const C = { x: 0.5, y: 0.38 }, r = 0.22;
  const frames = [];
  for (let i = 0; i * (1 / fps) <= tEnd; i++) {
    const t = i / fps;
    // phi: hand angle around C, 0 = straight down, positive toward the trail side (image left for a right-hander).
    let phi;
    if (t < tAddr) phi = 0;
    else if (t < tTop) phi = 150 * ease((t - tAddr) / (tTop - tAddr));
    else if (t < tImp) { const u = (t - tTop) / (tImp - tTop); phi = 150 * (1 - u * u); }
    else if (t < tFin) phi = -150 * Math.sin((t - tImp) / (tFin - tImp) * Math.PI / 2);
    else if (t < tBack) phi = -150;
    else phi = -150 * (1 - ease((t - tBack) / 1.1)); // walk the club back down to address
    let hx = C.x - r * Math.sin(rad(phi)), hy = C.y + r * Math.cos(rad(phi));
    if (o.liftEarly && t > tAddr && t < tTop) hy -= 0.10 * Math.sin(Math.min(1, (t - tAddr) / 0.3) * Math.PI / 2) * (1 - ease((t - tAddr) / (tTop - tAddr)));
    // Shaft lag behind the hands until the crossover, then released.
    const lag = t < tTop ? 0 : t < tCross ? 70 * Math.min(1, (tCross - t) / 0.2) : -40 * Math.min(1, (t - tCross) / 0.1);
    let sa = phi + lag;
    if (t >= tTop && t < tCross) sa = Math.max(sa, 3); // shaft still behind the hands until the release
    if (t >= tCross) sa = Math.min(sa, -3);
    const sh = rad(sa);
    const gx = -0.035 * Math.sin(sh), gy = 0.035 * Math.cos(sh);
    let lW = { x: hx - gx / 2, y: hy - gy / 2 }, tW = { x: hx + gx / 2, y: hy + gy / 2 };
    if (o.release === 'around' && t > tCross) { const k = Math.min(1, (t - tCross) / 0.12); tW = { x: tW.x + 0.05 * k, y: tW.y + 0.06 * k }; }
    const turn = (pk, max, width) => { // a rise to max at pk, then unwind; returns apparent width
      const up = t < tAddr ? 0 : t < pk ? ease((t - tAddr) / (pk - tAddr)) : Math.max(-0.6, 1 - (t - pk) / 0.22);
      return width * Math.cos(rad(max * up));
    };
    const shW = turn(shPk, 80, 0.16), hipW = turn(hipPk, 45, 0.09);
    const sway = (o.headSway ?? 0) * 0.2 * ease((t - tAddr) / (tImp - tAddr));
    const nose = { x: 0.5 - sway, y: 0.24 };
    const lS = { x: 0.5 + shW / 2, y: 0.33 }, tS = { x: 0.5 - shW / 2, y: 0.33 };
    const lH = { x: 0.5 + hipW / 2, y: 0.53 }, tH = { x: 0.5 - hipW / 2, y: 0.53 };
    // Trail elbow: straight while the hands are low, bends as they rise (or early with bendEarly).
    const bendStart = o.bendEarly ? 15 : 70;
    const bend = Math.max(0, Math.min(1, (phi - bendStart) / 60));
    const mE = { x: (tS.x + tW.x) / 2, y: (tS.y + tW.y) / 2 };
    const len = Math.hypot(tW.x - tS.x, tW.y - tS.y), nx = -(tW.y - tS.y) / (len || 1), ny = (tW.x - tS.x) / (len || 1);
    const bk = o.bendEarly ? 0.1 : 0.06;
    const tE = { x: mE.x + nx * bk * bend, y: mE.y + ny * bk * bend };
    const lE = { x: (lS.x + lW.x) / 2, y: (lS.y + lW.y) / 2 };
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
    const put = (i, p) => { lm[i] = { x: p.x, y: p.y, visibility: 0.95 }; };
    put(0, nose); put(11, lS); put(12, tS); put(13, lE); put(14, tE); put(15, lW); put(16, tW);
    put(19, lW); put(20, tW); put(23, lH); put(24, tH);
    put(25, { x: lH.x, y: 0.7 }); put(26, { x: tH.x, y: 0.7 }); put(27, { x: 0.56, y: 0.88 }); put(28, { x: 0.44, y: 0.88 });
    if (hand === 'L') for (let k = 0; k < 33; k++) lm[k] = { ...lm[k], x: 1 - lm[k].x };
    // A left-handed golfer's lead side is the body's right, so swap left/right landmark pairs.
    if (hand === 'L') for (const [a, b] of [[11, 12], [13, 14], [15, 16], [19, 20], [23, 24], [25, 26], [27, 28]]) [lm[a], lm[b]] = [lm[b], lm[a]];
    frames.push({ t, lm });
  }
  return { frames, times: { address: tAddr, top: tTop, impact: tImp, cross: tCross } };
}
