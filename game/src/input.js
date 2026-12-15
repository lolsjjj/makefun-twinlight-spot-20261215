// Keyboard and pointer input. Clicks are reported in stage coordinates (the renderer
// owns the window-to-stage transform); one-shot key presses are queued as action names
// and taken once by the loop, so a press between frames is never lost or counted twice.

export const ACTION_HINT = 'hint';
export const ACTION_ZOOM = 'zoom';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_CONFIRM = 'confirm';
export const ACTION_MENU = 'menu';

const KEY_ACTIONS = {
  KeyH: ACTION_HINT,
  KeyZ: ACTION_ZOOM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  Digit1: 'mode-story',
  Digit2: 'mode-rush',
  Digit3: 'mode-zen',
};

export function createInput(canvas, toStage, onMove) {
  const actions = [];
  const clicks = [];

  window.addEventListener('keydown', (event) => {
    const action = KEY_ACTIONS[event.code];
    if (!action) return;
    if (!event.repeat) actions.push(action);
    event.preventDefault();
  });

  canvas.addEventListener('pointermove', (event) => {
    onMove(toStage(event.clientX, event.clientY));
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toStage(event.clientX, event.clientY);
    onMove(point);
    clicks.push(point);
  });

  return {
    /** Queued one-shot key actions since the last call. */
    takeActions() {
      return actions.splice(0, actions.length);
    },
    /** Queued clicks in stage coordinates since the last call. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}

/** True when stage point (x, y) falls inside a {x, y, width, height} rectangle. */
export function inside(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.width
    && point.y >= rect.y && point.y <= rect.y + rect.height;
}
