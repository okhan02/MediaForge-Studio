import { animate, inView, scroll, stagger } from 'motion';
import { buildDemoCommand } from './commandPreviewSim';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const hero = document.querySelector<HTMLElement>('.mf-home-hero');
if (hero && !reducedMotion.matches) {
  animate('[data-hero-line]', { opacity: [.45, 1], y: [12, 0] }, {
    duration: .4, delay: stagger(.09), ease: 'easeOut',
  });
}
const pulsePipeline = () => {
  if (reducedMotion.matches) return;
  animate('.mf-pipeline-wire', { strokeDashoffset: [0, -27], opacity: [.5, 1, .65] }, {
    duration: .85, delay: stagger(.15), ease: 'linear', repeat: 1,
  });
};

const pipeline = document.querySelector('.mf-pipeline');
if (pipeline) {
  inView(pipeline, pulsePipeline);
  pipeline.querySelectorAll('[data-stage]').forEach((button) => button.addEventListener('click', pulsePipeline));
}

inView('[data-motion-feature]', (feature) => {
  if (reducedMotion.matches) return;
  animate(feature, { y: [28, 0], opacity: [.35, 1] }, { duration: .6, ease: 'easeOut' });
  const waveform = feature.querySelector('.mf-bento-inspect path');
  if (waveform) animate(waveform, { pathLength: [0, 1] }, { duration: 1.2 });
  const faders = feature.querySelectorAll('.mf-art-faders i');
  if (faders.length) animate(faders, { scaleX: [.2, 1] }, { duration: .55, delay: stagger(.12) });
});

const workbench = document.querySelector<HTMLElement>('[data-signal-workbench]');
const panel = workbench?.querySelector<HTMLElement>('[data-signal-phase]');
const sample = panel?.dataset.sample;
const operation = workbench?.querySelector<HTMLSelectElement>('[data-signal-operation]');
const command = workbench?.querySelector<HTMLElement>('[data-signal-command]');
const run = workbench?.querySelector<HTMLButtonElement>('[data-signal-run]');
const progress = workbench?.querySelector<HTMLProgressElement>('[data-signal-progress]');
const percent = workbench?.querySelector<HTMLOutputElement>('[data-signal-percent]');
const status = workbench?.querySelector<HTMLElement>('[data-signal-status]');
const playhead = workbench?.querySelector<HTMLElement>('.mf-signal-playhead');

if (workbench && panel && sample && operation && command && run && progress && percent && status && playhead) {
  const chapters = [...workbench.querySelectorAll<HTMLElement>('[data-signal-chapter]')];
  const compact = matchMedia('(max-width: 760px), (max-height: 680px)');
  let stopScroll: (() => void) | undefined;
  const bindScroll = () => {
    stopScroll?.();
    stopScroll = scroll((position) => {
      const index = Math.min(chapters.length - 1, Math.floor(position * chapters.length));
      panel.dataset.signalPhase = chapters[index].dataset.signalChapter;
      playhead.style.left = reducedMotion.matches ? '0%' : `${position * 100}%`;
    }, { target: compact.matches ? panel : workbench, offset: ['start 75%', 'end 65%'] });
  };
  bindScroll();
  compact.addEventListener('change', bindScroll);

  inView(panel, () => {
    if (reducedMotion.matches) return;
    animate('.mf-signal-wave i', { scaleY: [.65, 1.25, 1] }, { duration: .8, delay: stagger(.025) });
  });

  const updateProgress = (value: number) => {
    const rounded = Math.round(value);
    progress.value = rounded;
    percent.value = `${rounded}%`;
  };

  operation.addEventListener('change', () => {
    const result = buildDemoCommand({
      operation: operation.value === 'extract-audio' ? 'extract-audio' : 'convert-h264',
      inputFile: sample,
      shellSyntax: 'powershell',
      overwrite: false,
    });
    command.textContent = result.command;
    updateProgress(0);
    status.textContent = 'Ready to simulate.';
    if (!reducedMotion.matches) animate(command, { opacity: [.45, 1], y: [5, 0] }, { duration: .3 });
  });

  const finish = () => {
    updateProgress(100);
    run.removeAttribute('aria-disabled');
    operation.disabled = false;
    status.textContent = 'Simulation complete. No file was written.';
  };

  run.disabled = false;
  operation.disabled = false;
  run.addEventListener('click', () => {
    if (run.getAttribute('aria-disabled') === 'true') return;
    updateProgress(0);
    if (reducedMotion.matches) {
      finish();
      return;
    }
    run.setAttribute('aria-disabled', 'true');
    operation.disabled = true;
    status.textContent = 'Simulating encoding…';
    animate(0, 100, { duration: 3.2, ease: 'easeInOut', onUpdate: updateProgress, onComplete: finish });
  });
}
