// Keyboard + mouse input. WASD / arrows move, Space (hold) charges a shot,
// X passes, click shoots toward the cursor, P pauses, R restarts, Enter/Space
// confirms on the title and end screens.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_PASS = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouse = { x: 640, y: 360, clicked: false, down: false };
  let spaceDown = false;
  let spacePressedAt = 0;

  function toGame(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 1280,
      y: ((clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === ' ' || event.key === 'Enter') actions |= ACTION_CONFIRM;
    if (event.key.toLowerCase() === 'p') actions |= ACTION_PAUSE;
    if (event.key.toLowerCase() === 'r') actions |= ACTION_RESTART;
    if (event.key.toLowerCase() === 'x') actions |= ACTION_PASS;
    if (event.key === ' ') {
      spaceDown = true;
      spacePressedAt = performance.now();
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
    if (event.key === ' ') spaceDown = false;
  });
  window.addEventListener('blur', () => {
    keys.clear();
    spaceDown = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const p = toGame(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toGame(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });

  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const n = Math.hypot(x, y);
      x /= n;
      y /= n;
    }
    return { x, y };
  }

  // 0..1 while Space is held, so the shot power bar can grow with the hold.
  function charge() {
    if (!spaceDown) return 0;
    return Math.min(1, (performance.now() - spacePressedAt) / 800);
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  function takeClick() {
    const clicked = mouse.clicked;
    mouse.clicked = false;
    return clicked ? { x: mouse.x, y: mouse.y } : null;
  }

  function sprinting() {
    return keys.has('shift');
  }

  return { direction, charge, takeActions, takeClick, sprinting, mouse: () => mouse };
}
