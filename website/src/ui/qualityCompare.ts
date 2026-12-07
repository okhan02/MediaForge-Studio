
document.querySelectorAll<HTMLElement>('[data-quality-compare]').forEach((compare) => {
  const stage = compare.querySelector<HTMLElement>('[data-compare-stage]');
  const controls = compare.querySelector<HTMLElement>('[data-compare-controls]');
  const split = controls?.querySelector<HTMLInputElement>('input[type=range]');
  const value = controls?.querySelector<HTMLOutputElement>('[data-compare-value]');
  const zoom = controls?.querySelector<HTMLButtonElement>('[data-compare-zoom]');
  const presets = controls?.querySelectorAll<HTMLButtonElement>('[data-compare-set]');
  if (!stage || !controls || !split || !value || !zoom || !presets) return;

  const update = () => {
    const percent = split.valueAsNumber;
    stage.style.setProperty('--split', `${percent}%`);
    stage.dataset.splitMode = percent === 0 ? 'encoded' : percent === 100 ? 'source' : 'split';
    value.value = `${percent}%`;
    split.setAttribute('aria-valuetext', `${percent}% source, ${100 - percent}% compressed`);
    presets.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.compareSet === split.value)));
  };
  const moveTo = (event: PointerEvent) => {
    const { left, width } = stage.getBoundingClientRect();
    if (width <= 0) return;
    split.valueAsNumber = Math.round(Math.max(0, Math.min(100, (event.clientX - left) / width * 100)));
    update();
  };

  let drag: { id: number; startX: number; startY: number; moved: boolean } | undefined;
  stage.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, moved: false };
    stage.setPointerCapture(event.pointerId);
    if (event.pointerType === 'mouse') moveTo(event);
  });
  stage.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const x = Math.abs(event.clientX - drag.startX);
    const y = Math.abs(event.clientY - drag.startY);
    if (event.pointerType === 'mouse' || drag.moved || (x > 4 && x > y)) {
      drag.moved = true;
      moveTo(event);
    }
  });
  stage.addEventListener('pointerup', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    moveTo(event);
    drag = undefined;
  });
  stage.addEventListener('lostpointercapture', (event) => {
    if (drag?.id === event.pointerId) drag = undefined;
  });
  split.addEventListener('input', update);
  presets.forEach((button) => button.addEventListener('click', () => {
    split.value = button.dataset.compareSet ?? '50';
    update();
  }));
  zoom.addEventListener('click', () => {
    const zoomed = zoom.getAttribute('aria-pressed') !== 'true';
    zoom.setAttribute('aria-pressed', String(zoomed));
    stage.dataset.zoomed = String(zoomed);
  });
  controls.hidden = false;
  stage.dataset.compareInteractive = '';
  update();
});
