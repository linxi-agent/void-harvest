// Keyboard + mouse state, tracked in logical game coordinates so aiming is
// independent of how the canvas is scaled on screen.
export class Input {
  constructor(canvas, view) {
    this.canvas = canvas;
    this.view = view; // { w, h } logical size
    this.keys = new Set();
    this.mouse = { x: view.w / 2, y: view.h / 2, down: false, seen: false };
    this.pressed = new Set(); // one-shot keys, cleared each frame by consume()
    this.clicked = false;

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) this.pressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; });

    const toLogical = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) / r.width * view.w,
        y: (e.clientY - r.top) / r.height * view.h,
      };
    };
    canvas.addEventListener('mousemove', (e) => { const p = toLogical(e); this.mouse.x = p.x; this.mouse.y = p.y; this.mouse.seen = true; });
    canvas.addEventListener('mousedown', (e) => { const p = toLogical(e); this.mouse.x = p.x; this.mouse.y = p.y; this.mouse.down = true; this.clicked = true; });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    canvas.addEventListener('touchstart', (e) => { const t = e.touches[0]; if (t) { const p = toLogical(t); this.mouse.x = p.x; this.mouse.y = p.y; this.mouse.down = true; this.clicked = true; } e.preventDefault(); }, { passive: false });
    canvas.addEventListener('touchmove', (e) => { const t = e.touches[0]; if (t) { const p = toLogical(t); this.mouse.x = p.x; this.mouse.y = p.y; } e.preventDefault(); }, { passive: false });
    canvas.addEventListener('touchend', () => { this.mouse.down = false; });
  }

  axis() {
    let x = 0, y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) { const inv = Math.SQRT1_2; x *= inv; y *= inv; }
    return { x, y };
  }

  firing() { return this.mouse.down || this.keys.has(' '); }
  dashing() { return this.keys.has('shift') || this.pressed.has('shift'); }
  takePressed(key) { const hit = this.pressed.has(key); if (hit) this.pressed.delete(key); return hit; }
  takeClick() { const hit = this.clicked; this.clicked = false; return hit; }
  endFrame() { this.pressed.clear(); this.clicked = false; }
}
