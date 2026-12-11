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
    const shW = turn(shPk, o.shoulderTurn ?? 80, 0.16), hipW = turn(hipPk, 45, 0.09);
    const sway = (o.headSway ?? 0) * 0.2 * ease((t - tAddr) / (tImp - tAddr));
    const ky = ((o.headDrop ?? 0) - (o.headRise ?? 0)) * 0.2 * ease((t - tAddr) / (tImp - tAddr));
    const nose = { x: 0.5 - sway, y: 0.24 + ky };
    const lS = { x: 0.5 + shW / 2, y: 0.33 }, tS = { x: 0.5 - shW / 2, y: 0.33 };
    const lH = { x: 0.5 + hipW / 2, y: 0.53 }, tH = { x: 0.5 - hipW / 2, y: 0.53 };
    // Trail elbow: straight while the hands are low, bends as they rise (or early with bendEarly).
    const bendStart = o.bendEarly ? 15 : 70;
    let bend = Math.max(0, Math.min(1, (phi - bendStart) / 60));
    if (o.bentImpact && t > tTop) bend = 1.6;
    const mE = { x: (tS.x + tW.x) / 2, y: (tS.y + tW.y) / 2 };
    const len = Math.hypot(tW.x - tS.x, tW.y - tS.y), nx = -(tW.y - tS.y) / (len || 1), ny = (tW.x - tS.x) / (len || 1);
    const bk = o.bendEarly ? 0.1 : 0.06;
    const tE = { x: mE.x + nx * bk * bend, y: mE.y + ny * bk * bend };
    const lE = { x: (lS.x + lW.x) / 2, y: (lS.y + lW.y) / 2 };
    // Release: after the crossover the lead arm folds and the trail forearm rolls over it, so the elbows swap sides.
    if (t > tCross && !o.noElbowSwap) lE.x -= 0.16 * Math.min(1, (t - tCross) / 0.06);
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
    const put = (i, p) => { lm[i] = { x: p.x, y: p.y, visibility: 0.95 }; };
    put(0, nose); put(7, { x: nose.x + 0.03, y: nose.y - 0.01 }); put(8, { x: nose.x - 0.03, y: nose.y - 0.01 }); put(11, lS); put(12, tS); put(13, lE); put(14, tE); put(15, lW); put(16, tW);
    put(17, lW); put(18, tW); put(19, lW); put(20, tW); put(23, lH); put(24, tH);
    put(25, { x: lH.x, y: 0.7 }); put(26, { x: tH.x, y: 0.7 }); put(27, { x: 0.56, y: 0.88 }); put(28, { x: 0.44, y: 0.88 });
    if (hand === 'L') for (let k = 0; k < 33; k++) lm[k] = { ...lm[k], x: 1 - lm[k].x };
    // A left-handed golfer's lead side is the body's right, so swap left/right landmark pairs.
    if (hand === 'L') for (const [a, b] of [[11, 12], [13, 14], [15, 16], [17, 18], [19, 20], [23, 24], [25, 26], [27, 28]]) [lm[a], lm[b]] = [lm[b], lm[a]];
    frames.push({ t, lm });
  }
  return { frames, times: { address: tAddr, top: tTop, impact: tImp, cross: tCross } };
}

/**
 * Behind (down-the-line) view of a right-hander: golfer on the left, ball to the right.
 * opts: fps, hand, inside (how far the hands drop inside on the way down, image units; negative = over the top),
 * shoulderOpen / hipOpen (extra apparent width at impact), thrust (hips move toward the ball by impact),
 * trailBack (how far the trail hip clears back by the top and holds; 0 = it never moves)
 */
export function makeBehindSwing(o = {}) {
  const fps = o.fps ?? 120, hand = o.hand ?? 'R', inside = o.inside ?? 0.05;
  const tAddr = 0.6, tTop = tAddr + 0.85, tImp = tTop + 0.27, tFin = tImp + 0.45, tBack = tFin + 0.4, tEnd = tBack + 1.6;
  const A = { x: 0.55, y: o.handsY ?? 0.62 }, TOP = { x: 0.47, y: 0.22 }, FIN = { x: 0.45, y: 0.2 };
  const lerp = (a, b, u) => a + (b - a) * u;
  const frames = [];
  for (let i = 0; i / fps <= tEnd; i++) {
    const t = i / fps;
    let h;
    if (t < tAddr) h = A;
    else if (t < tTop) { const u = ease((t - tAddr) / (tTop - tAddr)); h = { x: lerp(A.x, TOP.x, u), y: lerp(A.y, TOP.y, u) } }
    else if (t < tImp) { const w = ((t - tTop) / (tImp - tTop)) ** 2; h = { x: lerp(TOP.x, A.x, w) - inside * Math.sin(Math.PI * w), y: lerp(TOP.y, A.y, w) } }
    else if (t < tFin) { const u = Math.sin((t - tImp) / (tFin - tImp) * Math.PI / 2); h = { x: lerp(A.x, FIN.x, u), y: lerp(A.y, FIN.y, u) } }
    else if (t < tBack) h = FIN;
    else { const u = ease((t - tBack) / 1.1); h = { x: lerp(FIN.x, A.x, u), y: lerp(FIN.y, A.y, u) } }
    const k = t < tAddr ? 0 : t < tImp ? ease((t - tAddr) / (tImp - tAddr)) : 1;
    const shW = 0.03 + (o.shoulderOpen ?? 0) * k * (t > tTop ? 1 : 0), hipW = 0.03 + (o.hipOpen ?? 0) * k * (t > tTop ? 1 : 0);
    const hx = 0.4 + (o.thrust ?? 0) * k;
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
    const put = (j, p) => { lm[j] = { x: p.x, y: p.y, visibility: 0.95 } };
    put(0, { x: 0.46, y: 0.24 }); put(7, { x: 0.44, y: 0.23 }); put(8, { x: 0.44, y: 0.23 });
    put(11, { x: 0.42 + shW / 2, y: 0.33 }); put(12, { x: 0.42 - shW / 2, y: 0.33 });
    put(13, { x: (0.43 + h.x) / 2, y: (0.33 + h.y) / 2 }); put(14, { x: (0.41 + h.x) / 2, y: (0.33 + h.y) / 2 });
    put(15, { x: h.x + 0.005, y: h.y }); put(16, { x: h.x - 0.005, y: h.y + 0.01 }); put(17, lm[15]); put(18, lm[16]); put(19, lm[15]); put(20, lm[16]);
    const tb = t < tAddr ? 0 : (o.trailBack ?? 0.04) * ease(Math.min(1, (t - tAddr) / (tTop - tAddr))); // trail hip clears back and holds (the post)
    put(23, { x: hx + hipW / 2, y: 0.5 }); put(24, { x: hx - hipW / 2 - tb, y: 0.5 });
    put(25, { x: 0.45, y: 0.7 }); put(26, { x: 0.43, y: 0.7 }); put(27, { x: 0.42, y: 0.88 }); put(28, { x: 0.4, y: 0.88 });
    if (hand === 'L') for (let j = 0; j < 33; j++) lm[j] = { ...lm[j], x: 1 - lm[j].x };
    frames.push({ t, lm });
  }
  return { frames, times: { address: tAddr, top: tTop, impact: tImp } };
}
