// Circle of Speed coaching playbook.
// This is the ONLY coaching content the app uses. With the coach set to Off, the drills below are shown as written.
// With a coach model (your own Ollama model or Claude), the model is told to coach from this playbook and nothing else.
//
// Edit freely. Each principle has a source: 'notes' means it came from your own description, and the others point to
// a public lesson summary in SOURCES. Principles marked adjustable: true are only partly confirmed by a public source
// (or inferred from a video title), so check them against the lesson and reword them as needed.
// Keep the keys in PLAYBOOK as they are: they match the measurements in swing.js.

export const SOURCES = {
  notes: { title: 'Your own notes on the model', url: '' },
  podcast: { title: 'Flag Hunters Golf Podcast: What if your hands are the missing piece?', url: 'https://www.buzzsprout.com/1893771/episodes/19301305-what-if-your-hands-are-the-missing-piece' },
  circle: { title: 'The understanding behind the circle of speed', url: 'https://www.golf.studio/video/your-guide-to-better-golf-marcus-edblad-pga-pro-the-understanding-behind-the-circle-of-speed-qWIMvwasvys' },
  oneFeel: { title: 'One feel for every swing from pitch to driver', url: 'https://www.golf.studio/video/your-guide-to-better-golf-marcus-edblad-pga-pro-one-feel-for-every-swing-from-pitch-to-driver-qBS8cpsr1ig' },
  rotate: { title: 'Rotate with a purpose', url: 'https://www.golf.studio/video/your-guide-to-better-golf-marcus-edblad-pga-pro-rotate-with-a-purpose-nJwWa4kqrqE' },
  course: { title: 'How to make the circle of speed work on the golf course', url: 'https://www.golf.studio/video/your-guide-to-better-golf-marcus-edblad-pga-pro-how-to-make-the-circle-of-speed-work-on-the-golf-cou-dje6SJa_sjo' },
  release: { title: 'This will make you instantly better (release, face-on)', url: 'https://www.golf.studio/video/your-guide-to-better-golf-marcus-edblad-pga-pro-this-will-make-you-instantly-better-righthanded-DikZK8VbxrE' },
  forward: { title: 'Swing forward and everything will become easier', url: 'https://www.golf.studio/video/your-guide-to-better-golf-marcus-edblad-pga-pro-swing-forward-and-everything-will-become-easier' },
  effortless: { title: 'Effortless swing speed (video description)', url: 'https://golfdiscountmall.com/effortless-swingspeed-golf-with-marcus-edblad/' },
  hands: { title: 'Circle of speed on the course (article)', url: 'https://www.fogolf.com/1307306/how-to-make-the-circle-of-speed-work-on-the-golf-course/' },
  aids: { title: 'Do we need speed training aids?', url: 'https://www.golf.studio/video/your-guide-to-better-golf-marcus-edblad-pga-pro-do-we-need-speed-training-aids-kBoIg-tWZtE' },
};

export const PRINCIPLES = [
  { text: 'Speed comes from the arms and hands, not from the ground or the hips. The body is a stabiliser, not the engine; balance what the upper and lower body do.', source: 'podcast' },
  { text: 'Speed comes from one fast hand and one slow hand: the difference in speed between the hands, as the trail hand overtakes the lead hand, creates effortless clubhead speed.', source: 'podcast' },
  { text: 'The circle of speed: rotate the body around the spine, but swing the club around the shoulder line. The club is under the line between the shoulders in the backswing and over it in the follow-through.', source: 'circle' },
  { text: 'The swing is diagonal: the hands go low and back first, then lift.', source: 'notes' },
  { text: 'The trail arm starts extending early in the takeaway. A bent trail arm leads to a late, weak release.', source: 'podcast' },
  { text: 'The shoulders load the backswing: a full shoulder turn while the club stays under the shoulder line.', source: 'notes', adjustable: true },
  { text: 'One feel for every swing, wedge to driver: swing from the trail hip to the lead shoulder. It gives an inside-out path and a shallow angle that brushes the turf.', source: 'oneFeel' },
  { text: 'The arms start the downswing and swing inside-out, about 45° out from the target line; the path straightens out as the body turns through.', source: 'notes' },
  { text: 'Swing out across the target line instead of steering along it. Do not pull with the body; the hands and arms deliver the club. "Up and out" is the swing thought for after impact, not the impact position.', source: 'course' },
  { text: 'Swing forward, not side to side. The path follows where the nose and belt buckle point as you turn; the belt buckle faces the target at the finish.', source: 'forward' },
  { text: 'Rotation serves the hands. Pushing through with the trail hand creates exactly the body rotation needed; do not force the hip turn. Think of a two-handed throw.', source: 'rotate' },
  { text: 'The trail arm bends in the backswing and fires, extending, through impact; the trail elbow adds power as it straightens.', source: 'notes', adjustable: true },
  { text: 'The release goes low to high, up over the lead shoulder, not flat around the body. Wrapping the club flat behind the lead shoulder causes hooks.', source: 'release' },
  { text: 'The hands decide the shot. Hitting deliberate hooks and slices teaches what causes each.', source: 'hands' },
  { text: 'Why people slice: the hands and arms are missing from the swing, the hips spin out and over-rotate, the body pulls the club across from outside, or a bent trail arm releases late.', source: 'podcast' },
  { text: 'Speed training: little and often. 15 to 20 maximum-effort drives a session, 15 minutes a day beats one long weekly session; check real speed with a radar, because feel and real speed differ.', source: 'aids' },
  { text: 'The power move is the trail arm straightening through impact. Not lag, not firing the hips.', source: 'notes' },
  { text: 'At impact the hands are forward: ahead of the clubhead, about in line with the centre of the lead leg face-on. Shaft lean at impact is about 0° for the driver or a wood off a tee, about 4° for a hybrid, about 10° for a mid-iron, and up toward 14° for wedges; the ball is hit first, then the turf, which is the dynamic loft at impact. Hands over the inner thigh instead leaves the shaft too upright.', source: 'notes', adjustable: true },
  { text: 'The body turning naturally looks only slightly inside-out, or hips in-to-out, on the way down from behind, and up and in after impact.', source: 'notes', adjustable: true },
  { text: 'Setup: a slight hip bump toward the target at address, to about 65% of the weight on the lead foot, helps get the chest over the ball at impact.', source: 'notes', adjustable: true },
  { text: 'A small hand press as a trigger just before the takeaway sets the wrist angle and holds it for more compression.', source: 'notes', adjustable: true },
  { text: 'Do not coach ground forces, a rigidly straight lead arm, or firing the hips. Those are not part of this model.', source: 'notes' },
];

// One entry per measured cue. fault: what a "work on this" grade means. drill: one range drill. feel: the sensation to chase.
export const PLAYBOOK = {
  takeawayDeg: {
    fault: 'The hands lift too early in the takeaway instead of moving low and back first.',
    drill: 'Low-and-back rehearsal: put a second ball 30 cm behind the clubhead and push it back along the ground with the club before the hands are allowed to rise. 10 slow reps, then 5 balls.',
    feel: 'The hands stay low and travel back, close to the ground, before anything lifts.',
  },
  trailElbowDeg: {
    fault: 'The trail arm folds early in the takeaway.',
    drill: 'Long trail arm: take the club back to hip height with the trail arm reaching away from the target as if handing the club to someone behind you. Hold 2 seconds, then swing. 10 reps.',
    feel: 'The trail arm reaches and extends away from the target early in the takeaway.',
  },
  shoulderLoad: {
    fault: 'The shoulders turn too little, so the backswing is not loaded.',
    drill: 'Club across the chest: hold a club across your shoulders and turn back until the lead shoulder is under your chin, keeping the shaft under your shoulder line, 10 reps; then swing with the same turn.',
    feel: 'The lead shoulder turns under the chin and the club stays under the shoulder line.',
  },
  armsFirstMs: {
    fault: 'The body (hips or shoulders) starts the downswing before the arms.',
    drill: 'Arms-only starts: from the top, let the arms swing down to hip height while the chest stays turned away, then let the body follow. Half swings, 10 balls.',
    feel: 'The arms drop and swing first; the body comes along on its own.',
  },
  crossoverMs: {
    fault: 'The trail hand does not pass the lead hand on time (too late or not at all), so speed is lost through impact.',
    drill: 'Fast hand, slow hand: no ball, half swings, let the trail hand overtake the lead hand at the bottom so the toe of the club turns over; then feet together, 15 balls.',
    feel: 'One slow hand, one fast hand: the trail hand races past the lead hand through the ball.',
  },
  trailArmImpactDeg: {
    fault: 'The trail arm is still bent after impact, so it is not firing through the ball.',
    drill: 'Throw the trail hand: half swings where the trail arm straightens hard through the ball, like a two-handed throw past the target. 10 swings, then 10 soft 7-irons.',
    feel: 'The trail elbow straightens and fires the trail hand through the ball.',
  },
  trailArmSpeed: {
    fault: 'The trail arm straightens slowly, so the power move is missing: the club is carried by the body instead of pushed by the trail arm.',
    drill: 'Throw the trail hand: half swings where the trail arm straightens hard through the ball, like a two-handed throw past the target. 10 swings, then 10 soft 7-irons.',
    feel: 'The trail elbow snaps straight and fires the trail hand through the ball.',
  },
  finishHigh: {
    fault: 'After passing, the trail hand goes flat around the body (hook risk) instead of up over the lead shoulder.',
    drill: 'Finish high: soft 7-irons where the hands go from low at impact up over the lead shoulder and hold a high finish, then build to full speed. 10 balls.',
    feel: 'Low to high: the trail hand climbs up over the lead shoulder after the ball.',
  },
  headRise: {
    fault: 'The head is higher at impact than at address: the body rises out of the shot.',
    drill: 'Quiet head: watch your shadow, or have a friend hold a club shaft lightly against the top of your head, and make 10 swings where the head stays put while the arms swing.',
    feel: 'The head stays level or drops a little as the spine tilts toward the ball; it never comes up.',
  },
  headDrift: {
    fault: 'The head moves too much sideways or up, so the body is not stabilising the swing. Some movement, and a drop toward the ball, is fine.',
    drill: 'Quiet head: watch your shadow, or have a friend hold a club shaft lightly against the top of your head, and make 10 swings where the head stays put while the arms swing.',
    feel: 'The head and chest stay quiet while the arms do the swinging.',
  },
  hipSway: {
    fault: 'The hips slide toward or away from the target instead of turning in place.',
    drill: 'Hip wall: stand with your trail hip touching a bag or chair; turn back without pushing it, then turn through without sliding off it. 10 swings.',
    feel: 'The hips turn in a barrel and stay centred.',
  },
  insideDrop: {
    fault: 'The hands come down outside where they went up (over the top), pulling the club across.',
    drill: 'Trail hip to lead shoulder: place a headcover just outside and behind the ball and swing from the trail hip toward the lead shoulder without touching it. 15 balls.',
    feel: 'Coming down, the hands drop toward the trail hip before swinging out.',
  },
  pathOutDeg: {
    fault: 'The path does not swing out across the target line, so it is not inside-out.',
    drill: 'Cross the line: aim an alignment stick about 45° out from the target and swing the hands out along it from hip height, crossing the target line. 15 balls.',
    feel: 'The arms swing out across the target line; the body turning straightens the path.',
  },
  shoulderOpen: {
    fault: 'The shoulders are already open at impact, so the body is pulling the club instead of the arms delivering it.',
    drill: 'Closed-chest impact: pause at impact with the chest still facing the ball and arms ahead, then make half swings with that picture. 10 balls.',
    feel: 'The chest is still facing the ball as the arms swing through.',
  },
  hipOpen: {
    fault: 'The hips spin open early and over-rotate before the arms arrive, a main cause of a slice.',
    drill: 'Let the trail hand turn you: narrow stance, push through with the trail hand and let it turn the body, with no effort to turn the hips. 15 balls.',
    feel: 'The hips are patient; the trail hand pushing through turns the body.',
  },
  trailHipBack: {
    fault: 'The trail hip does not clear back in the backswing, so there is no post to turn around. Usually the arms lifted instead of the hands going in and low on the J.',
    drill: 'Low-and-back rehearsal: put a second ball 30 cm behind the clubhead and push it back along the ground with the club before the hands are allowed to rise. 10 slow reps, then 5 balls.',
    feel: 'Hands in and low on the J; the trail hip moves back out of the way and becomes the post.',
  },
  earlyExt: {
    fault: 'The hips shoot toward the ball before impact: the body spins up or down and the arms have no room, the main reason for coming over the top.',
    drill: 'Chair behind: set a chair touching your seat at address and keep contact with it through impact. 10 swings.',
    feel: 'The seat stays back so the arms have room to swing out.',
  },
};

// Slice check: which known slice causes this swing shows. Each test reads the graded measurements.
export const SLICE_CAUSES = [
  { name: 'Hands and arms missing: the trail hand does not overtake the lead hand on time', source: 'podcast', keys: ['crossoverMs'],
    test: (m, g) => g.crossoverMs === 'work' || (m.crossoverMs == null && g.crossoverMs != null) },
  { name: 'Late release from a bent trail arm', source: 'podcast', keys: ['trailArmImpactDeg', 'trailElbowDeg'],
    test: (m, g) => g.trailArmImpactDeg === 'work' || g.trailElbowDeg === 'work' },
  { name: 'Hips spin out and over-rotate', source: 'rotate', keys: ['hipOpen', 'armsFirstMs'],
    test: (m, g) => g.hipOpen === 'work' || (g.armsFirstMs === 'work' && m.hipLagMs < m.shoulderLagMs) },
  { name: 'The body pulls the club across from outside (over the top)', source: 'course', keys: ['insideDrop', 'pathOutDeg', 'shoulderOpen'],
    test: (m, g) => g.insideDrop === 'work' || g.pathOutDeg === 'work' || g.shoulderOpen === 'work' },
  { name: 'Hips shoot toward the ball: the body spins up or down and the arms have no room, so they come over the top', source: 'notes', keys: ['earlyExt'],
    test: (m, g) => g.earlyExt === 'work' },
  { name: 'Trail hip moves toward the ball by impact: it stops being the post, the body has no room to turn, and the arms come over the top', source: 'notes', keys: ['trailHipBall'],
    test: (m, g) => g.trailHipBall === 'work' },
  { name: 'Ball too far forward for the driver: it should sit between the middle of the stance and just inside the lead shoulder', source: 'notes', keys: ['ballPos'],
    test: (m, g) => g.ballPos === 'work' && m.ballPos > 0 },
];
export function sliceCheck(m, g) {
  return SLICE_CAUSES.filter((c) => c.keys.some((k) => g[k] && g[k] !== 'na') && c.test(m, g));
}

const principleText = (p) => typeof p === 'string' ? p : p.text;

/** The playbook as plain text, for a coach model. */
export function playbookText(keys) {
  const lines = ['PRINCIPLES:', ...PRINCIPLES.map((p) => '- ' + principleText(p)), '', 'CUES (fault / drill / feel):'];
  for (const k of keys) { const e = PLAYBOOK[k]; if (e) lines.push(`- ${k}: fault: ${e.fault} Drill: ${e.drill} Feel: ${e.feel}`) }
  lines.push('', 'SLICE CAUSES:', ...SLICE_CAUSES.map((c) => '- ' + c.name));
  return lines.join('\n');
}
