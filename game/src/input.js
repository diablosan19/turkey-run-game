// Keyboard, mouse and touch input. Held keys give slide; one-shot presses
// (jump, start, pause, mute) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice.
// Pointer taps on the on-screen JUMP / SLIDE buttons do the same as the keys.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_JUMP = 4;
export const ACTION_MUTE = 8;

const JUMP_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);
const SLIDE_KEYS = new Set(['ArrowDown', 'KeyS']);
const CONFIRM_KEYS = new Set(['Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const MUTE_KEYS = new Set(['KeyM']);

/** On-screen buttons, in logical 1280x720 coordinates (the renderer draws them). */
export const BUTTONS = {
  jump: { x: 1120, y: 580, w: 130, h: 104 },
  slide: { x: 970, y: 580, w: 130, h: 104 },
};

function inside(button, x, y) {
  return x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h;
}

export function createInput(canvas) {
  let slide = false;
  let actions = 0;
  let slidePointer = null;

  /** Logical playfield coordinates of a pointer event on the canvas. */
  function logical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (JUMP_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_JUMP;
    } else if (SLIDE_KEYS.has(event.code)) {
      slide = true;
    } else if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (SLIDE_KEYS.has(event.code)) slide = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    slide = false;
    slidePointer = null;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const point = logical(event);
    if (inside(BUTTONS.slide, point.x, point.y)) {
      slidePointer = event.pointerId;
      slide = true;
    } else if (inside(BUTTONS.jump, point.x, point.y)) {
      actions |= ACTION_JUMP;
    } else {
      // Tap anywhere else: jump in play, confirm on menus.
      actions |= ACTION_JUMP | ACTION_CONFIRM;
    }
    event.preventDefault();
  });
  canvas.addEventListener('pointerup', (event) => {
    if (event.pointerId === slidePointer) {
      slidePointer = null;
      slide = false;
    }
  });
  canvas.addEventListener('pointercancel', (event) => {
    if (event.pointerId === slidePointer) {
      slidePointer = null;
      slide = false;
    }
  });

  return {
    /** Is the turkey sliding right now (held key or held SLIDE button)? */
    sliding() {
      return slide;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
