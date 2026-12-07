
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const palette = document.documentElement;
const pixelSize = 4;
const snap = (value: number) => Math.floor(value / pixelSize) * pixelSize;

function attachScene(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d');
  if (!context || !('IntersectionObserver' in window) || !('ResizeObserver' in window)) return;
  const toggle = canvas.parentElement?.querySelector<HTMLButtonElement>('[data-mf-scene-toggle]');
  const variant = canvas.dataset.mfScene;
  let visible = false;
  let paused = false;
  try { paused = sessionStorage.getItem('mf-pause-background') === 'true'; } catch {}
  let frame: number | undefined;
  let last: number | undefined;
  let elapsed = 0;
  let ink = '';
  let accent = '';

  function paint() {
    if (!context) return;
    const { width, height } = canvas;
    const time = elapsed / 1000;
    context.clearRect(0, 0, width, height);
    const pixel = (x: number, y: number, columns = 1, rows = 1) => {
      context.fillRect(snap(x), snap(y), columns * pixelSize, rows * pixelSize);
    };

    if (variant === 'signal' || variant === 'aurora') {
      const aurora = variant === 'aurora';
      const tracks = aurora ? 10 : 13;
      for (let row = 0; row < tracks; row++) {
        context.fillStyle = row % 4 === 0 ? accent : ink;
        context.globalAlpha = aurora ? .10 : .23;
        for (let x = 0; x < width; x += pixelSize * (aurora ? 3 : 1)) {
          const u = x / width;
          const center = aurora ? .16 + row * .046 : .14 + row * .05;
          const y = height * (center + u * .12 + Math.sin(u * 7 - time * .55 + row * .14) * u * .13);
          pixel(x, y, aurora ? 2 : 1);
        }
      }
    } else if (variant === 'matrix' || variant === 'particles') {
      const matrix = variant === 'matrix';
      const count = matrix ? 120 : 70;
      for (let point = 0; point < count; point++) {
        const column = point % 15;
        const x = matrix ? (column + .6) * width / 15 : (point * 997.21 + time * (4 + point % 8)) % width;
        const y = matrix ? ((Math.floor(point / 15) * 36 + time * (8 + column)) % (height + 36)) - 18 : (point * 811.53) % height;
        context.fillStyle = point % 6 === 0 ? accent : ink;
        context.globalAlpha = matrix ? .14 : .20;
        pixel(x, y, matrix ? 3 : 1, matrix ? 2 : 1);
      }
    } else {
      const pipeline = variant === 'pipeline';
      for (let row = 0; row < 10; row++) {
        const y = (row + .7) * height / 10;
        context.fillStyle = ink;
        context.globalAlpha = .14;
        const elbow = Math.round(width / 2 / pixelSize);
        pixel(0, y - 24, elbow);
        pixel(elbow * pixelSize, y - 24, 1, 6);
        pixel(elbow * pixelSize, y, Math.ceil(width / 2 / pixelSize));
        const pulse = (row * 48 + time * (pipeline ? 82 : 49)) % (width * .5);
        context.fillStyle = row % 3 === 0 ? accent : ink;
        context.globalAlpha = .46;
        pixel(width * .5 + pulse, y, pipeline ? 2 : 5);
        if (pipeline) {
          context.globalAlpha = .22;
          pixel(width * .64, y - pixelSize, 3, 3);
          pixel(width * .84, y - pixelSize, 3, 3);
        }
      }
    }
    context.globalAlpha = 1;
  }

  function tick(now: number) {
    if (last !== undefined) elapsed += Math.min(80, now - last);
    last = now;
    paint();
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    const shouldRun = visible && !paused && !document.hidden && !motionPreference.matches;
    if (shouldRun && frame === undefined) frame = requestAnimationFrame(tick);
    if (!shouldRun && frame !== undefined) {
      cancelAnimationFrame(frame);
      frame = undefined;
      last = undefined;
    }
    if (toggle) {
      toggle.hidden = motionPreference.matches;
      toggle.textContent = paused ? 'Resume background' : 'Pause background';
    }
  }

  function resize() {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    const scale = Math.min(1, 820 / clientWidth, 520 / clientHeight);
    canvas.width = Math.max(1, Math.round(clientWidth * scale));
    canvas.height = Math.max(1, Math.round(clientHeight * scale));
    paint();
  }

  function recolor() {
    const style = getComputedStyle(palette);
    ink = style.getPropertyValue('--mf-accent').trim();
    accent = style.getPropertyValue('--mf-secondary').trim();
    paint();
  }

  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  const sizes = new ResizeObserver(resize);
  const theme = new MutationObserver(recolor);
  observer.observe(canvas);
  sizes.observe(canvas);
  theme.observe(palette, { attributes: true, attributeFilter: ['data-theme'] });
  motionPreference.addEventListener('change', sync, { signal });
  document.addEventListener('visibilitychange', sync, { signal });
  toggle?.addEventListener('click', () => {
    paused = !paused;
    try { sessionStorage.setItem('mf-pause-background', String(paused)); } catch {}
    sync();
  }, { signal });
  window.addEventListener('pageshow', sync, { signal });
  window.addEventListener('pagehide', (event) => {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    last = undefined;
    if (event.persisted) return;
    observer.disconnect();
    sizes.disconnect();
    theme.disconnect();
    lifecycle.abort();
  }, { signal });
  recolor();
  resize();
  sync();
}

document.querySelectorAll<HTMLCanvasElement>('[data-mf-scene]').forEach(attachScene);
