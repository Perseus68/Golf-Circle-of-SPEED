# Circle of Speed

Golf swing trainer for an arms-led swing: a low-and-back takeaway with the trail arm extending early, the arms starting the downswing while the body stabilises, and speed from the trail hand overtaking the lead hand through impact.

Film a swing on your phone from the front (face-on) or from behind (down-the-line). The page tracks the body with MediaPipe pose, finds each swing and its phases (address, top, impact, finish), measures the cues for that view, shows the swing in slow motion with the hand path traced, and names the one thing to work on. Claude can add a short coaching note with a drill.

### Front view (face-on)

| Cue | What is measured | Target |
| --- | --- | --- |
| Low and back takeaway | Angle the hands rise while moving back the first half torso length | ≤ 30° |
| Trail arm extends early | Most bent trail elbow before the hands reach hip height | ≥ 155° |
| Shoulders load the backswing | Shoulder width seen at the top ÷ at address (smaller = fuller turn) | ≤ 0.55 (adjustable) |
| Arms start the downswing | Shoulders' and hips' most-turned moment vs the hands leaving the top | ≥ 0 ms (arms first) |
| Trail hand overtakes lead hand | When the trail wrist passes the lead wrist toward the target, vs impact | −20 to +80 ms |
| Trail arm fires through impact | Trail elbow 50 ms after impact | ≥ 160° (adjustable) |
| Release up over the lead shoulder | Direction the trail hand travels right after passing | ≥ 45° |
| Head stays steady | Head movement, address to impact | ≤ 0.15 torso lengths |
| Hips stay centred | Hip slide, address to impact | ≤ 0.20 torso lengths |

### Behind view (down-the-line)

| Cue | What is measured | Target |
| --- | --- | --- |
| Hands drop inside | At hip height, how far inside (closer to the body) the hands come down compared with going up | ≥ 0.05 torso lengths |
| Path swings out to the ball | Direction the hands travel from hip height to impact, from straight down toward the ball | 25° to 60° |
| Shoulders not open at impact | Extra shoulder width seen at impact vs address | ≤ 0.15 torso lengths |
| Hips not spinning out | Extra hip width seen at impact vs address | ≤ 0.25 torso lengths |
| Hips stay back | Hips moving toward the ball, address to impact | ≤ 0.10 torso lengths |
| Head stays steady | Head movement, address to impact | ≤ 0.15 torso lengths |

The behind-view targets are first guesses and need tuning against real swings.

Targets live in `PROFILE` at the top of `swing.js`, so they can be tuned without touching the analysis.

## Files

- `index.html`: the app (one page, no build step).
- `swing.js`: swing detection and metrics. Pure functions, shared by the page and the tests.
- `mp/`: MediaPipe tasks-vision 0.10.14 bundle, WASM and the lite pose model, copied from Court Load. The page loads the more accurate full pose model from Google's CDN and falls back to the bundled lite model.
- `supabase/functions/swing-coach/`: Claude proxy, adapted from Court Load's `coach` function. Setup: [docs/claude-setup.md](docs/claude-setup.md).
- `test/`: synthetic-swing tests. Run `npm test` (Node 20 or later, no installs).

## Slice check

The scorecard lists any slice causes the swing shows, from the playbook: hands and arms missing (late or no crossover), a late release from a bent trail arm, hips spinning out, and the body pulling the club across from outside. Each is read from the cues above. The Playbook tab shows every principle with the public lesson it came from; lines marked **check** are only partly backed by a public source.

## Coaching

All scoring is done by the app itself, in `swing.js`, against the swing model above. Coaching text comes only from the playbook in `playbook.js` (principles, and a fault, drill and feel for every cue). Edit that file to add concepts or change drills. The **Coach** setting picks who turns the playbook into advice:

- **Off**: the playbook's drill and feel for your top priority, shown as written. Nothing leaves the device.
- **My computer (Ollama)**: your own model, such as Granite 3B or 8B, through Ollama at `http://localhost:11434`. The model gets the numbers and the playbook, not the swing pictures. Ollama stays bound to localhost; the app must run on the same computer (see below).
- **Claude**: gets the numbers, four frames and the playbook, and is told to coach only from the playbook. Inside Claude's viewer it works with no setup; elsewhere it needs the `swing-coach` function ([docs/claude-setup.md](docs/claude-setup.md)).

## Running it

**On your Windows PC (needed for the Ollama coach and for analysing a browser tab):** double-click `start-golf-coach.bat`. It serves the folder at `http://localhost:8080` and opens it. It needs Python. Ollama allows pages on `http://localhost` by default, so nothing in Ollama has to change.


Serve the folder over HTTP (for example `python3 -m http.server`) and open it. GitHub Pages works too; on a private repository Pages needs a paid GitHub plan, otherwise make the repository public or host the folder elsewhere.

Inside Claude's artifact viewer, the Claude button works without the proxy.

## Limits

One phone camera gives 2D estimates. The club itself is not tracked; the hand path stands in for it. Wrists blur near impact even at 120 fps, so the crossover time can be a frame or two off. From behind, the path is judged from the hands, and a camera angled between the two views blurs both sets of numbers.
