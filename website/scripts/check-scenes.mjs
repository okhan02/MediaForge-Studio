
import assert from 'node:assert/strict';

const observers = {};
function observe(name) {
  return class {
    constructor(callback) {
      observers[name] = this;
      this.callback = callback;
    }
    observe() {}
    disconnect() { this.disconnected = true; }
  };
}

const frames = new Map();
let nextFrame = 0;
const canvasContext = {
  paints: 0,
  pixels: 0,
  colors: new Set(),
  clearRect() {
    this.paints++;
    this.colors.clear();
  },
  fillRect(x, y, width, height) {
    assert.ok([x, y, width, height].every((value) => value % 4 === 0), 'scene art stays on the pixel grid');
    this.pixels++;
    this.colors.add(this.fillStyle);
  },
};
const toggle = new EventTarget();
const canvas = {
  getContext: () => canvasContext,
  parentElement: { querySelector: () => toggle },
  dataset: { mfScene: 'signal' },
  clientWidth: 900,
  clientHeight: 360,
};
const motion = Object.assign(new EventTarget(), { matches: false });
const document = Object.assign(new EventTarget(), {
  hidden: false,
  documentElement: {},
  querySelectorAll: () => [canvas],
});
const window = new EventTarget();
window.IntersectionObserver = observe('intersection');
window.ResizeObserver = observe('resize');
const storage = new Map();
let accent = '#9ddc79';
Object.assign(globalThis, {
  window,
  document,
  matchMedia: () => motion,
  IntersectionObserver: window.IntersectionObserver,
  ResizeObserver: window.ResizeObserver,
  MutationObserver: observe('theme'),
  getComputedStyle: () => ({ getPropertyValue: (name) => name === '--mf-accent' ? accent : '#c7d9bb' }),
  requestAnimationFrame: (callback) => { frames.set(++nextFrame, callback); return nextFrame; },
  cancelAnimationFrame: (id) => frames.delete(id),
  sessionStorage: { getItem: (key) => storage.get(key), setItem: (key, value) => storage.set(key, value) },
});

await import('../src/ui/ambientScene.ts');
assert.equal(frames.size, 0, 'starts static before entering the viewport');
assert.equal(canvas.width, 820, 'caps the drawing buffer dimensions');
assert.equal(toggle.textContent, 'Pause background');
assert.ok(canvasContext.pixels > 0, 'draws a static pixel scene before entering the viewport');

function intersect(isIntersecting) { observers.intersection.callback([{ isIntersecting }]); }
function hidden(value) {
  document.hidden = value;
  document.dispatchEvent(new Event('visibilitychange'));
}
function reduce(value) {
  motion.matches = value;
  motion.dispatchEvent(new Event('change'));
}
function render(time) {
  assert.equal(frames.size, 1, 'only one frame may be pending');
  const [id, callback] = frames.entries().next().value;
  frames.delete(id);
  callback(time);
}

intersect(true);
intersect(true);
const initialPaints = canvasContext.paints;
for (let frame = 0; frame < 480; frame++) render(frame * 17);
assert.equal(canvasContext.paints - initialPaints, 480, 'repaints past the old 4.5-second cutoff');
intersect(false);
assert.equal(frames.size, 0);
intersect(true);
hidden(true);
assert.equal(frames.size, 0);
hidden(false);
render(9000);

toggle.dispatchEvent(new Event('click'));
assert.equal(frames.size, 0);
assert.equal(toggle.textContent, 'Resume background');
assert.equal(storage.get('mf-pause-background'), 'true');
toggle.dispatchEvent(new Event('click'));
render(9016);

reduce(true);
assert.equal(toggle.hidden, true);
assert.equal(frames.size, 0);
reduce(false);
render(9033);

accent = '#2d6437';
const colorsPaints = canvasContext.paints;
observers.theme.callback();
assert.equal(canvasContext.paints, colorsPaints + 1);
assert.ok(canvasContext.colors.has(accent), 'uses the new theme color when repainting');

canvas.clientWidth = 360;
observers.resize.callback();
assert.equal(canvas.width, 360);
assert.equal(frames.size, 1);

window.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: true }));
assert.equal(frames.size, 0);
window.dispatchEvent(new Event('pageshow'));
render(9050);
window.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: false }));
assert.equal(frames.size, 0);
for (const observer of Object.values(observers)) assert.equal(observer.disconnected, true);

console.log('check:scenes PASS — verified continuous frames, pause and resume, reduced motion, theme and resize updates, and cleanup.');
