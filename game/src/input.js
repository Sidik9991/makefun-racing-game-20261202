// Keyboard and mouse input for Duskfall Grand Prix.
//
// One object owns the listeners. Held keys are read every frame through
// drive(); single presses (pause, mute, restart, menu choices) are edge
// triggered through pressed(), which consumes the press so the game only
// reacts once. Mouse clicks arrive through clicks() in canvas coordinates,
// already scaled to the renderer's 1280 by 800 view space.
//
// Drive keys: arrows or WASD to steer and throttle, Space to drift,
// either Shift for nitro. P pauses, M mutes, R restarts, T returns to the
// title screen, Enter starts a race, 1/2/3 pick a circuit on the title.
const GAME_KEYS = [
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight',
];

export function createInput(canvas) {
  const held = new Set();
  const justPressed = new Set();
  const clickQueue = [];

  function onKeyDown(ev) {
    if (GAME_KEYS.includes(ev.code) || ev.code === 'Enter') ev.preventDefault();
    if (!ev.repeat) justPressed.add(ev.code);
    held.add(ev.code);
  }

  function onKeyUp(ev) {
    held.delete(ev.code);
  }

  function onBlur() {
    held.clear();
  }

  function onPointerDown(ev) {
    const rect = canvas.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 1280;
    const y = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * 800;
    clickQueue.push({ x, y });
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);

  function down(...codes) {
    return codes.some((c) => held.has(c));
  }

  return {
    // The drive input the physics step expects: steer -1..1, throttle
    // and brake 0..1, handbrake while drifting, nitro while Shift is held.
    drive() {
      const steer = (down('ArrowLeft', 'KeyA') ? -1 : 0) + (down('ArrowRight', 'KeyD') ? 1 : 0);
      const forward = down('ArrowUp', 'KeyW');
      const back = down('ArrowDown', 'KeyS');
      return {
        steer,
        throttle: forward ? 1 : 0,
        brake: back ? 1 : 0,
        handbrake: down('Space'),
        nitro: down('ShiftLeft', 'ShiftRight'),
      };
    },
    // True once per physical press of the key, then consumed.
    pressed(code) {
      if (justPressed.has(code)) {
        justPressed.delete(code);
        return true;
      }
      return false;
    },
    held(code) {
      return held.has(code);
    },
    // Clicks since the last call, in 1280x800 view coordinates.
    clicks() {
      if (clickQueue.length === 0) return [];
      return clickQueue.splice(0, clickQueue.length);
    },
    // Forget any presses queued while a menu was up.
    clearPresses() {
      justPressed.clear();
      clickQueue.length = 0;
    },
  };
}
