// The screenshot scenes behind ?shot=cover|market|zoom|win. Each one drives the real
// rules into a staged moment — genuine finds through clickPanel, a genuine miss, a real
// hint, a real win — then freezes effects so the frame is repeatable for a given seed.
// Nothing here draws; it only sets world state the renderer then paints as usual.
import { PANEL } from './config.js';
import { SCREEN_PLAY } from './world.js';

/** Click the centre of the i-th still-unfound difference, on alternating panels. */
function findNext(world, panel) {
  const open = world.state.level.differences.filter((d) => !d.found);
  if (open.length === 0) return;
  const target = open[0];
  world.clickPanel(target.x, target.y, panel);
}

/** Click a spot guaranteed clear of every difference, so the miss penalty really fires. */
function missOnce(world, panel) {
  const spots = [[70, 400], [520, 60], [300, 420], [90, 90], [500, 400]];
  for (const [x, y] of spots) {
    const clear = world.state.level.differences.every((d) => Math.hypot(d.x - x, d.y - y) > d.r + 30);
    if (clear) {
      world.clickPanel(x, y, panel);
      return;
    }
  }
}

function settleEffects(world) {
  // Hold the miss cross and score popups mid-animation, clearly visible in a still frame.
  for (const effect of world.state.fx) effect.t = effect.kind === 'cross' ? 0.25 : 0.35;
  if (world.state.hintFx) world.state.hintFx.t = 0.6;
  world.state.frozen = true;
}

/**
 * Stage the named screenshot on `world`:
 *  cover  — Lantern Festival mid-hunt: 3 ringed finds, 5 still hiding, a fresh miss
 *           cross, combo streak, evidence in the tray, Wren quoting the ledger.
 *  market — Night Market in Timed Rush with the hint lantern pulsing.
 *  zoom   — Clockmaker Workshop under the 1.9x magnifier.
 *  win    — the cleared-scene settlement: stars, stats, Wren's verdict.
 */
export function stageShot(name, world) {
  const state = world.state;
  if (name === 'market') {
    world.startRun('rush', 1);
    findNext(world, 'left');
    findNext(world, 'right');
    findNext(world, 'left');
    world.useHint();
    state.timeLeft = 41;
    state.line = 'Hint number 1 spent, three catalogued. The market glitters, detective.';
    settleEffects(world);
    return;
  }
  if (name === 'zoom') {
    world.startRun('story', 10);
    findNext(world, 'right');
    findNext(world, 'left');
    const open = state.level.differences.find((d) => !d.found && d.x > 150 && d.x < 440 && d.y > 110 && d.y < 330)
      || state.level.differences.find((d) => !d.found);
    state.zoom = true;
    state.mouse = { x: PANEL.rightX + open.x, y: PANEL.top + open.y };
    state.timeLeft = 88;
    state.line = 'Under the glass, even a clock confesses.';
    settleEffects(world);
    return;
  }
  if (name === 'win') {
    world.startRun('story', 9);
    state.stars = [3, 3, 2, 3, 2, 3, 2, 3, 2, 0, 0, 0];
    missOnce(world, 'left');
    let panel = 'left';
    while (state.screen === SCREEN_PLAY && state.remaining > 0) {
      findNext(world, panel);
      panel = panel === 'left' ? 'right' : 'left';
    }
    state.fx = [];
    state.frozen = true;
    return;
  }
  // cover (and the fallback for unknown names)
  world.startRun('story', 9);
  state.stars = [3, 3, 2, 3, 2, 3, 2, 3, 2, 0, 0, 0];
  state.curator.misses = 6; // a sitting's worth of history for Wren to quote
  state.curator.finds = 41;
  state.curator.hints = 2;
  state.curator.scenesCleared = 9;
  missOnce(world, 'right');
  findNext(world, 'left');
  findNext(world, 'right');
  findNext(world, 'left');
  state.line = 'Miss 7 is in the ledger, detective. So are those three finds.';
  state.timeLeft = 72;
  state.score = 1250;
  settleEffects(world);
}
