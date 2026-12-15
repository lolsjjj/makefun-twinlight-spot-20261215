// Boot and the one loop: clicks and keys are routed to the world, the world advances in
// fixed 1/60s steps, the renderer paints. This file also owns the seams between systems:
// world events become sounds, button rectangles become actions, progress is saved.
//
// ?seed=N fixes which differences hide where. ?shot=cover|market|zoom|win stages a
// screenshot scene instead of running the loop and sets window.__shotReady when painted.
// window.__twinlight exposes the world for automated playthrough checks.
import { BUTTONS, MODE_CARDS, PANEL, RESULT_BUTTONS, SAVE_KEY, STEP } from './config.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_HINT, ACTION_MUTE, ACTION_PAUSE, ACTION_ZOOM, createInput, inside } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { SCREEN_LOSE, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, createWorld } from './world.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 100000);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed * 1009 + 17);
const renderer = createRenderer(canvas);
const audio = createAudio();
world.state.muted = false;
world.state.bestScore = 0;

function loadSave() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(SAVE_KEY) || 'null');
    if (saved && Array.isArray(saved.stars)) {
      world.state.stars = saved.stars.slice(0, 12).concat(world.state.stars).slice(0, 12);
      world.state.bestScore = saved.bestScore || 0;
    }
  } catch {
    // Storage can be off (private windows): progress then lasts this visit only.
  }
}

function saveProgress() {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify({
      stars: world.state.stars,
      bestScore: world.state.bestScore,
    }));
  } catch {
    // As above: a failed save never interrupts the hunt.
  }
}

function announce(message) {
  status.textContent = message;
}

/** One place where world events become sound, announcements and saved progress. */
function react(event) {
  if (!event) return;
  const state = world.state;
  if (event === 'find') {
    audio.find(state.combo);
    announce(`Found. ${state.remaining} differences left.`);
  } else if (event === 'miss') {
    audio.miss();
    announce(`Not there. Mistake ${state.mistakes} of 3.`);
  } else if (event === 'hint') {
    audio.hint();
    announce('Hint: look where the lantern pulses.');
  } else if (event === 'win') {
    audio.win();
    if (state.score > state.bestScore) state.bestScore = state.score;
    saveProgress();
    announce(`Scene cleared with ${state.lastStars} stars. Score ${state.score}.`);
  } else if (event === 'lose') {
    audio.lose();
    if (state.score > state.bestScore) state.bestScore = state.score;
    saveProgress();
    announce('Gallery closed. Press Enter to try again.');
  } else if (event === 'start') {
    audio.click();
    announce(`${state.remaining} differences hide in this scene.`);
  }
}

function handleClick(point) {
  audio.unlock();
  const state = world.state;
  if (state.screen === SCREEN_TITLE) {
    for (const card of MODE_CARDS) {
      if (inside(point, card)) {
        react(world.startRun(card.mode, 0));
        return;
      }
    }
    for (let i = 0; i < 12; i += 1) {
      const cell = { x: 73 + i * 95, y: 502, width: 88, height: 66 };
      if (inside(point, cell)) {
        react(world.startRun('story', i));
        return;
      }
    }
    return;
  }
  if (state.screen === SCREEN_WIN || state.screen === SCREEN_LOSE) {
    if (inside(point, RESULT_BUTTONS.next)) {
      react(state.screen === SCREEN_WIN ? world.nextScene() : world.replayScene());
    } else if (inside(point, RESULT_BUTTONS.replay)) react(world.replayScene());
    else if (inside(point, RESULT_BUTTONS.menu)) react(world.toMenu());
    return;
  }
  // Play and pause share the HUD buttons.
  if (inside(point, BUTTONS.hint)) { react(world.useHint()); return; }
  if (inside(point, BUTTONS.zoom)) { state.zoom = !state.zoom; audio.click(); return; }
  if (inside(point, BUTTONS.pause)) { react(world.togglePause()); return; }
  if (inside(point, BUTTONS.sound)) {
    state.muted = audio.toggleMute();
    return;
  }
  if (state.screen !== SCREEN_PLAY) return;
  const panels = [
    { name: 'left', x: PANEL.leftX },
    { name: 'right', x: PANEL.rightX },
  ];
  for (const panel of panels) {
    if (point.x >= panel.x && point.x <= panel.x + PANEL.width
      && point.y >= PANEL.top && point.y <= PANEL.top + PANEL.height) {
      react(world.clickPanel(point.x - panel.x, point.y - PANEL.top, panel.name));
      return;
    }
  }
}

function handleAction(action) {
  audio.unlock();
  const state = world.state;
  if (action === ACTION_HINT) react(world.useHint());
  else if (action === ACTION_ZOOM) state.zoom = !state.zoom;
  else if (action === ACTION_PAUSE) react(world.togglePause());
  else if (action === ACTION_MUTE) state.muted = audio.toggleMute();
  else if (action === ACTION_CONFIRM) {
    if (state.screen === SCREEN_TITLE) react(world.startRun('story', 0));
    else if (state.screen === SCREEN_WIN) react(world.nextScene());
    else if (state.screen === SCREEN_LOSE) react(world.replayScene());
    else if (state.screen === SCREEN_PAUSED) react(world.togglePause());
  } else if (action.startsWith('mode-') && state.screen === SCREEN_TITLE) {
    react(world.startRun(action.slice(5), 0));
  }
}

function runShot(name) {
  stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  loadSave();
  const input = createInput(canvas, renderer.toStage, (point) => {
    world.state.mouse = point;
  });
  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    for (const action of input.takeActions()) handleAction(action);
    for (const point of input.takeClicks()) handleClick(point);
    while (accumulator >= STEP) {
      react(world.step(STEP));
      accumulator -= STEP;
    }
    renderer.draw(world.state);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.state.screen === SCREEN_PLAY) world.togglePause();
  });
  announce('Twinlight Atelier. Choose a mode: Story, Timed Rush, or Zen.');
  requestAnimationFrame(frame);
}

window.__twinlight = { world, handleClick, handleAction };

if (shot) runShot(shot);
else runGame();
