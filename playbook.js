// Circle of Speed coaching playbook.
// This is the ONLY coaching content the app uses. With the coach set to Off, the drills below are shown as written.
// With a coach model (your own Ollama model or Claude), the model is told to coach from this playbook and nothing else.
// Edit freely: add concepts to PRINCIPLES, and change any drill, feel or fault text. Keep the keys as they are,
// because they match the measurements in swing.js.

export const PRINCIPLES = [
  'Speed comes from the arms and hands, not from the ground or the hips. The body is a stabiliser, not the engine.',
  'The swing is diagonal: the hands go low and back first, then lift.',
  'The arms start the downswing and swing inside-out, about 45° out to the right of the target line for a right-hander; the path straightens out as the body turns through.',
  'The trail hand overtakes the lead hand through impact. The speed difference between the two hands is what creates clubhead speed.',
  'After the trail hand passes, it travels up over the lead shoulder (a draw), not flat around the body (a hook).',
  'The trail arm starts extending early in the takeaway. A trail arm that folds early leads to a late, weak release.',
  'Upper and lower body stay balanced. Hips and shoulders turn, but they do not fire or over-rotate ahead of the arms.',
  'A big slice usually means the hands and arms are missing from the swing, not that the body needs to turn harder.',
  'Do not coach ground forces, a rigidly straight lead arm, or firing the hips. Those are not part of this model.',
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
  armsFirstMs: {
    fault: 'The body (hips or shoulders) starts the downswing before the arms.',
    drill: 'Arms-only starts: from the top, let the arms swing down to hip height while the chest stays turned away, then let the body follow. Half swings, 10 balls.',
    feel: 'The arms drop and swing first; the body comes along on its own.',
  },
  crossoverMs: {
    fault: 'The trail hand does not pass the lead hand on time (too late or not at all), so speed is lost through impact.',
    drill: 'Hand-pass swings: feet together, half swings, let the trail hand overtake the lead hand right at the ball so the toe of the club turns over. 15 balls.',
    feel: 'The trail hand overtakes the lead hand through the ball, as if the hands race and the trail hand wins.',
  },
  releaseDeg: {
    fault: 'After passing, the trail hand goes flat around the body (hook risk) instead of up over the lead shoulder.',
    drill: 'Over-the-shoulder finish: after impact send the trail hand up toward the lead shoulder and hold the finish there. 10 slow swings, then 10 balls.',
    feel: 'The trail hand climbs up over the lead shoulder after the ball.',
  },
  headDrift: {
    fault: 'The head moves a lot, so the body is not stabilising the swing.',
    drill: 'Quiet head: have a friend hold a club shaft lightly against the top of your head, or watch your shadow, and make 10 swings where the head stays put while the arms swing.',
    feel: 'The head and chest stay quiet while the arms do the swinging.',
  },
  hipSway: {
    fault: 'The hips slide toward or away from the target instead of turning in place.',
    drill: 'Hip wall: stand with your trail hip touching a bag or chair; turn back without pushing it, then turn through without sliding off it. 10 swings.',
    feel: 'The hips turn in a barrel and stay centred.',
  },
  insideDrop: {
    fault: 'The hands come down outside where they went up (over the top).',
    drill: 'Headcover outside the ball: place a headcover just outside and behind the ball and swing without hitting it, dropping the hands inside first. 15 balls.',
    feel: 'Coming down, the hands drop lower and closer to the body before swinging out.',
  },
  pathOutDeg: {
    fault: 'The path does not swing out toward the ball, so it is not inside-out.',
    drill: 'Swing to right field: aim an alignment stick about 45° out to the right of the target (for a right-hander) and swing the hands out along it from hip height. 15 balls.',
    feel: 'The arms swing out toward right field, then the body turning straightens the path.',
  },
  shoulderOpen: {
    fault: 'The shoulders are already open at impact, so they are delivering the club instead of the arms.',
    drill: 'Closed-chest impact: pause at impact position with the chest still facing the ball, arms ahead; then make half swings keeping that picture. 10 balls.',
    feel: 'The chest is still facing the ball as the arms swing through.',
  },
  hipOpen: {
    fault: 'The hips spin open early and over-rotate before the arms arrive.',
    drill: 'Quiet-hips half swings: narrow stance, swing the arms through while the belt buckle stays pointing near the ball until after impact. 15 balls.',
    feel: 'The hips are calm and patient; the arms arrive first.',
  },
  earlyExt: {
    fault: 'The hips push toward the ball before impact, leaving no room for the arms to swing out.',
    drill: 'Chair behind: set a chair touching your seat at address and keep contact with it through impact. 10 swings.',
    feel: 'The seat stays back so the arms have room to swing out.',
  },
};

/** The playbook as plain text, for a coach model. */
export function playbookText(keys) {
  const lines = ['PRINCIPLES:', ...PRINCIPLES.map((p) => '- ' + p), '', 'CUES (fault / drill / feel):'];
  for (const k of keys) { const e = PLAYBOOK[k]; if (e) lines.push(`- ${k}: fault: ${e.fault} Drill: ${e.drill} Feel: ${e.feel}`) }
  return lines.join('\n');
}
