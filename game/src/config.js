// Twinlight Atelier: every tuning number, layout rectangle and colour in one place.
// The playfield is a fixed 1280x720 logical stage; the renderer scales it to the window,
// so no rule or hit-test below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** The two picture panels. Scene coordinates run 0..592 by 0..444 inside each panel. */
export const PANEL = { width: 592, height: 444, top: 76, leftX: 24, rightX: 664 };

/** HUD buttons along the top bar (also the click targets input.js tests against). */
export const BUTTONS = {
  hint: { x: 876, y: 12, width: 96, height: 42, label: 'Hint (H)' },
  zoom: { x: 982, y: 12, width: 96, height: 42, label: 'Zoom (Z)' },
  pause: { x: 1088, y: 12, width: 80, height: 42, label: 'Pause' },
  sound: { x: 1178, y: 12, width: 78, height: 42, label: 'Sound' },
};

/** Title-screen mode cards. */
export const MODE_CARDS = [
  { mode: 'story', x: 150, y: 300, width: 300, height: 150, title: '1 · STORY', lines: ['12 scenes in order', '84 differences to find', 'Beat the clock, earn stars'] },
  { mode: 'rush', x: 490, y: 300, width: 300, height: 150, title: '2 · TIMED RUSH', lines: ['60 seconds, scene after scene', 'Every find buys +2 seconds', 'How far can you get?'] },
  { mode: 'zen', x: 830, y: 300, width: 300, height: 150, title: '3 · ZEN', lines: ['No timer, no losing', 'Five hints, gentle curator', 'Just the hunt'] },
];

/** Win / lose overlay buttons. */
export const RESULT_BUTTONS = {
  next: { x: 440, y: 512, width: 180, height: 52, label: 'Next scene' },
  replay: { x: 640, y: 512, width: 160, height: 52, label: 'Replay' },
  menu: { x: 820, y: 512, width: 160, height: 52, label: 'Menu' },
};

/** Differences hidden per story scene: 5+5+6+6+7+7+7+8+8+8+8+9 = 84 in all. */
export const DIFF_COUNTS = [5, 5, 6, 6, 7, 7, 7, 8, 8, 8, 8, 9];

/** Seconds on the story clock per scene; the hunt tightens as the scenes grow busier. */
export const SCENE_SECONDS = [150, 145, 140, 135, 130, 125, 120, 115, 110, 105, 100, 95];

export const RULES = {
  maxMistakes: 3,          // wrong clicks that end a story / rush run
  missTimePenalty: 5,      // seconds a wrong click burns
  missScorePenalty: 50,
  hintScorePenalty: 30,
  findPoints: 100,
  comboPoints: 25,         // extra per streak step
  rushSeconds: 60,
  rushFindBonus: 2,        // seconds a rush find buys back
  storyHints: 3,
  zenHints: 5,
  hitSlack: 14,            // forgiving pixels around a difference's own radius
};

export const PALETTE = {
  backdrop: '#171126',
  ink: '#241a3d',
  panel: '#2b1f4d',
  panelEdge: '#f2c94c',
  cream: '#fdf6e3',
  muted: '#b9aede',
  gold: '#f2c94c',
  coral: '#ff6b5e',
  mint: '#5ee0b8',
  sky: '#7fd4ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const DISPLAY_FONT = 'Georgia, "Times New Roman", serif';

/** Where progress (stars per scene, best score) is kept between visits, this browser only. */
export const SAVE_KEY = 'twinlight-atelier.save';
