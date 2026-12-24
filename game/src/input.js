// input.js — keyboard and mouse: WASD/arrows to walk, Shift to sprint,
// E to interact, M for the atlas map, mouse to aim and set waypoints.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 640, mouseY: 300, mouseDown: false,
    interactPressed: false, mapPressed: false, startPressed: false,
    waypointClick: null, // {x, y} in screen pixels, consumed by main
    anyKeyPressed: false,
  };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      if (key === 'e') input.interactPressed = true;
      if (key === 'm' || key === 'tab') { input.mapPressed = true; event.preventDefault(); }
      if (key === 'enter' || key === ' ') input.startPressed = true;
      input.anyKeyPressed = true;
    }
    input.keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (event) => {
    input.mouseDown = true;
    input.startPressed = true;
    input.anyKeyPressed = true;
    const rect = canvas.getBoundingClientRect();
    input.waypointClick = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });

  return input;
}

// Normalised walk direction from the held keys.
export function readMoveVector(input) {
  let x = 0, y = 0;
  if (input.keys.has('a') || input.keys.has('arrowleft')) x -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) x += 1;
  if (input.keys.has('w') || input.keys.has('arrowup')) y -= 1;
  if (input.keys.has('s') || input.keys.has('arrowdown')) y += 1;
  const len = Math.hypot(x, y);
  if (len > 0) { x /= len; y /= len; }
  return { x, y };
}

export function readCartControls(input) {
  let throttle = 0, steer = 0;
  if (input.keys.has('w') || input.keys.has('arrowup')) throttle += 1;
  if (input.keys.has('s') || input.keys.has('arrowdown')) throttle -= 1;
  if (input.keys.has('a') || input.keys.has('arrowleft')) steer -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) steer += 1;
  return { throttle, steer };
}

export function isSprinting(input) {
  return input.keys.has('shift');
}

// Clear the one-frame button presses after the game has read them.
export function consumePresses(input) {
  input.interactPressed = false;
  input.mapPressed = false;
  input.startPressed = false;
  input.anyKeyPressed = false;
  input.waypointClick = null;
}
