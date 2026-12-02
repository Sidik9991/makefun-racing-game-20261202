// Keyboard + mouse input. One object owns every listener, so main.js
// never touches DOM events directly: it asks "what is the driver doing
// right now" once per tick, and "was this key just tapped" for menu
// actions. Held keys are a live snapshot; taps are queued and consumed
// on read, so a quick press is never lost between frames.

const DRIVE_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space',
  'ShiftLeft', 'ShiftRight',
]);

// Tap keys the game reacts to once per press (pause, mute, menus).
const TAP_KEYS = new Set([
  'KeyP', 'KeyM', 'KeyR', 'KeyT', 'Enter',
  'Digit1', 'Digit2', 'Digit3',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
]);

export function createInput(canvas) {
  const held = new Set();
  const tapped = [];
  let clickQueue = [];

  function onKeyDown(event) {
    if (DRIVE_KEYS.has(event.code) || TAP_KEYS.has(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    held.add(event.code);
    if (TAP_KEYS.has(event.code)) tapped.push(event.code);
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onBlur() {
    held.clear();
  }

  // Clicks are reported in the renderer's 1280x800 view space, however
  // big the canvas is on screen, so menu hit-testing never needs the
  // element size.
  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 800;
    clickQueue.push({ x, y });
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);

  // Current driving intent, shaped exactly like the object stepCar
  // expects: steer -1..1, throttle/brake 0..1, handbrake and nitro flags.
  function drive() {
    const left = held.has('ArrowLeft') || held.has('KeyA');
    const right = held.has('ArrowRight') || held.has('KeyD');
    return {
      steer: (right ? 1 : 0) - (left ? 1 : 0),
      throttle: held.has('ArrowUp') || held.has('KeyW') ? 1 : 0,
      brake: held.has('ArrowDown') || held.has('KeyS') ? 1 : 0,
      handbrake: held.has('Space'),
      nitro: held.has('ShiftLeft') || held.has('ShiftRight'),
    };
  }

  // True once, the first time it is asked after the press.
  function pressed(code) {
    const at = tapped.indexOf(code);
    if (at === -1) return false;
    tapped.splice(at, 1);
    return true;
  }

  // Oldest unhandled click, or null. Menu code drains this each frame.
  function click() {
    return clickQueue.shift() ?? null;
  }

  function hasClick() {
    return clickQueue.length > 0;
  }

  return { drive, pressed, click, hasClick };
}
