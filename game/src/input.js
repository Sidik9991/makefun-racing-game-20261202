// Keyboard + mouse input. Keys are read as a held set every frame; clicks are
// queued with canvas coordinates so menus work with the mouse too.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'handbrake',
  ShiftLeft: 'nitro', ShiftRight: 'nitro',
  Enter: 'confirm', NumpadEnter: 'confirm',
  KeyP: 'pause', Escape: 'pause',
  KeyR: 'restart',
  KeyM: 'mute',
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const clicks = [];
  let mouse = { x: -1, y: -1 };

  function code(e) {
    return e.code || e.key;
  }
  window.addEventListener('keydown', (e) => {
    const name = KEYMAP[code(e)];
    if (name) {
      e.preventDefault();
      if (!held.has(name)) pressed.add(name);
      held.add(name);
    }
  });
  window.addEventListener('keyup', (e) => {
    const name = KEYMAP[code(e)];
    if (name) held.delete(name);
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    clicks.push({ x, y });
    mouse = { x, y };
  });
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  });

  return {
    /** Driving input for this frame: steer -1..1, throttle/brake 0..1. */
    drive() {
      return {
        steer: (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0),
        throttle: held.has('up') ? 1 : 0,
        brake: held.has('down') ? 1 : 0,
        handbrake: held.has('handbrake'),
        nitro: held.has('nitro'),
      };
    },
    takeActions() {
      let actions = 0;
      if (pressed.has('confirm')) actions |= ACTION_CONFIRM;
      if (pressed.has('pause')) actions |= ACTION_PAUSE;
      if (pressed.has('restart')) actions |= ACTION_RESTART;
      if (pressed.has('mute')) actions |= ACTION_MUTE;
      pressed.clear();
      return actions;
    },
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    mouse() {
      return mouse;
    },
    isHeld(name) {
      return held.has(name);
    },
  };
}
