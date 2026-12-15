// The game's rules and state, with no drawing in it: screens, modes, the clock, score,
// combo streaks, mistakes, hints, the evidence tray and Curator Wren's memory. main.js
// feeds it clicks and fixed time steps; render.js only reads what is here. Every rule
// returns an event name ('find', 'miss', 'win'...) so sound and dialogue react in one place.
import { DIFF_COUNTS, RULES, SCENE_SECONDS } from './config.js';
import { buildLevel } from './differences.js';
import { createCuratorMemory, curatorLine, curatorVerdict } from './curator.js';
import { SCENES } from './scenes.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';
export const SCREEN_LOSE = 'lose';

export function createWorld(seedBase) {
  const state = {
    screen: SCREEN_TITLE,
    mode: 'story',
    sceneIndex: 0,
    level: null,            // {left, right, differences} from buildLevel
    remaining: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    mistakes: 0,
    hintsLeft: RULES.storyHints,
    hintsUsed: 0,
    timeLeft: 0,
    elapsed: 0,
    evidence: [],           // keepsakes from finds this scene, for the tray
    stars: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    lastStars: 0,
    loseReason: '',
    verdict: '',
    curator: createCuratorMemory(),
    line: curatorLine('welcome', createCuratorMemory(), 0),
    zoom: false,
    mouse: { x: -100, y: -100 },
    fx: [],                 // {kind:'ring'|'cross'|'points', x, y, panel, t, text}
    hintFx: null,           // {x, y, t} pulsing lantern ring over an unfound difference
    frozen: false,          // screenshot staging: effects hold still
    rushScenes: 0,
  };

  function say(event, detail) {
    state.line = curatorLine(event, state.curator, detail || 0);
  }

  function loadScene(index) {
    state.sceneIndex = index;
    const count = DIFF_COUNTS[index];
    state.level = buildLevel(index, count, seedBase + index * 131);
    state.remaining = count;
    state.mistakes = 0;
    state.combo = 0;
    state.evidence = [];
    state.fx = [];
    state.hintFx = null;
    state.hintsUsed = 0;
    state.hintsLeft = state.mode === 'zen' ? RULES.zenHints : RULES.storyHints;
    if (state.mode === 'story') state.timeLeft = SCENE_SECONDS[index];
    if (state.mode === 'zen') state.timeLeft = Infinity;
    // Rush keeps its one shared clock across scenes.
  }

  /** Start a run in a mode, optionally at a chosen scene (title gallery picks). */
  function startRun(mode, sceneIndex) {
    state.mode = mode;
    state.score = 0;
    state.bestCombo = 0;
    state.elapsed = 0;
    state.rushScenes = 0;
    state.zoom = false;
    if (mode === 'rush') state.timeLeft = RULES.rushSeconds;
    loadScene(sceneIndex || 0);
    state.screen = SCREEN_PLAY;
    say(mode === 'zen' ? 'zen' : mode === 'rush' ? 'rush' : 'welcome', sceneIndex || 0);
    return 'start';
  }

  function finishWin() {
    const timeBonus = state.mode === 'zen' ? 0 : Math.max(0, Math.round(state.timeLeft)) * 5;
    state.score += timeBonus;
    state.curator.scenesCleared += 1;
    let stars = 3;
    if (state.mistakes >= 1 || state.hintsUsed >= 1) stars = 2;
    if (state.mistakes >= 2 || state.hintsUsed >= 2) stars = 1;
    state.lastStars = stars;
    if (stars > state.stars[state.sceneIndex]) state.stars[state.sceneIndex] = stars;
    state.verdict = curatorVerdict(stars, state.mistakes, state.hintsUsed);
    state.screen = SCREEN_WIN;
    say('win', state.sceneIndex);
    return 'win';
  }

  function finishLose(reason) {
    state.loseReason = reason;
    state.screen = SCREEN_LOSE;
    say(reason === 'time' ? 'loseTime' : 'loseMistakes', state.sceneIndex);
    return 'lose';
  }

  /**
   * A click inside a panel, in scene coordinates. Clicking either twin counts: a hit
   * rings the difference on BOTH panels; a miss burns time, score and one of three
   * mistake slots (zen mode forgives the loss, never the ledger).
   */
  function clickPanel(x, y, panel) {
    if (state.screen !== SCREEN_PLAY || !state.level) return null;
    const hit = state.level.differences.find(
      (d) => !d.found && Math.hypot(d.x - x, d.y - y) <= d.r + RULES.hitSlack,
    );
    if (hit) {
      hit.found = true;
      state.remaining -= 1;
      state.combo += 1;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      state.curator.bestStreak = Math.max(state.curator.bestStreak, state.combo);
      state.curator.finds += 1;
      const points = RULES.findPoints + (state.combo - 1) * RULES.comboPoints;
      state.score += points;
      state.evidence.push(hit.evidence);
      state.fx.push({ kind: 'ring', x: hit.x, y: hit.y, r: hit.r, t: 0 });
      state.fx.push({ kind: 'points', x: hit.x, y: hit.y - hit.r - 8, panel, t: 0, text: `+${points}` });
      if (state.mode === 'rush') state.timeLeft += RULES.rushFindBonus;
      if (state.remaining === 0) {
        if (state.mode === 'rush') {
          state.rushScenes += 1;
          loadScene((state.sceneIndex + 1) % SCENES.length);
          say('streak', state.rushScenes);
          return 'find';
        }
        return finishWin();
      }
      say(state.remaining === 1 ? 'lastOne' : state.combo >= 3 ? 'streak' : 'find', state.curator.finds);
      return 'find';
    }
    // A miss: red cross where the accusation landed, penalties, streak broken.
    state.mistakes += 1;
    state.combo = 0;
    state.curator.misses += 1;
    state.score = Math.max(0, state.score - RULES.missScorePenalty);
    if (state.mode !== 'zen') state.timeLeft = Math.max(0, state.timeLeft - RULES.missTimePenalty);
    state.fx.push({ kind: 'cross', x, y, panel, t: 0 });
    say('miss', state.curator.misses);
    if (state.mode !== 'zen' && state.mistakes >= RULES.maxMistakes) return finishLose('mistakes');
    if (state.mode !== 'zen' && state.timeLeft <= 0) return finishLose('time');
    return 'miss';
  }

  /** Spend a hint: Wren's lantern pulses over one unfound difference for a few seconds. */
  function useHint() {
    if (state.screen !== SCREEN_PLAY || state.hintsLeft <= 0 || !state.level) return null;
    const open = state.level.differences.filter((d) => !d.found);
    if (open.length === 0) return null;
    const target = open[(state.curator.hints * 3 + state.sceneIndex) % open.length];
    state.hintsLeft -= 1;
    state.hintsUsed += 1;
    state.curator.hints += 1;
    state.score = Math.max(0, state.score - RULES.hintScorePenalty);
    state.hintFx = { x: target.x, y: target.y, r: target.r, t: 0 };
    say('hint', state.curator.hints);
    return 'hint';
  }

  /** Advance clocks and effects by dt seconds; returns an event name or null. */
  function step(dt) {
    if (state.frozen) return null;
    for (const effect of state.fx) effect.t += dt;
    state.fx = state.fx.filter((effect) => effect.t < 1.15);
    if (state.hintFx) {
      state.hintFx.t += dt;
      if (state.hintFx.t > 2.6) state.hintFx = null;
    }
    if (state.screen !== SCREEN_PLAY) return null;
    state.elapsed += dt;
    if (state.mode !== 'zen') {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        return finishLose('time');
      }
    }
    return null;
  }

  /** Next scene after a win (story/zen), wrapping to the gallery after scene twelve. */
  function nextScene() {
    if (state.sceneIndex >= SCENES.length - 1) {
      state.screen = SCREEN_TITLE;
      say('welcome', 0);
      return 'menu';
    }
    loadScene(state.sceneIndex + 1);
    state.screen = SCREEN_PLAY;
    say(state.mode === 'zen' ? 'zen' : 'welcome', state.sceneIndex);
    return 'start';
  }

  function replayScene() {
    if (state.mode === 'rush') return startRun('rush', state.sceneIndex);
    const keptScore = state.score;
    loadScene(state.sceneIndex);
    state.score = keptScore;
    state.screen = SCREEN_PLAY;
    say('welcome', state.sceneIndex);
    return 'start';
  }

  function toMenu() {
    state.screen = SCREEN_TITLE;
    state.zoom = false;
    say('welcome', 0);
    return 'menu';
  }

  function togglePause() {
    if (state.screen === SCREEN_PLAY) state.screen = SCREEN_PAUSED;
    else if (state.screen === SCREEN_PAUSED) state.screen = SCREEN_PLAY;
    else return null;
    return 'pause';
  }

  return { state, startRun, clickPanel, useHint, step, nextScene, replayScene, toMenu, togglePause, loadScene, finishWin, finishLose };
}
