
import { animate, inView } from 'motion';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
const root = document.documentElement;
const spring = { type: 'spring', stiffness: 360, damping: 26 } as const;
const themeButtons = document.querySelectorAll<HTMLButtonElement>('[data-mf-theme-toggle]');
let savedTheme: string | null = null;
try { savedTheme = localStorage.getItem('mf-theme') ?? localStorage.getItem('starlight-theme'); } catch {}
let manualTheme = savedTheme === 'dark' || savedTheme === 'light';

function refreshThemeControls() {
  const dark = root.dataset.theme === 'dark';
  themeButtons.forEach((button) => {
    const action = dark ? 'Switch to light mode' : 'Switch to dark mode';
    button.setAttribute('aria-label', action);
    button.setAttribute('aria-pressed', String(!dark));
    button.title = action;
  });
  const homeHeader = document.querySelector<HTMLElement>('.mf-header-home');
  const background = homeHeader
    ? getComputedStyle(homeHeader).backgroundColor
    : getComputedStyle(root).getPropertyValue('--mf-bg-app').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
}

systemTheme.addEventListener('change', (event) => {
  if (manualTheme) return;
  root.dataset.theme = event.matches ? 'dark' : 'light';
  refreshThemeControls();
});

themeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    manualTheme = true;
    root.dataset.theme = theme;
    try { localStorage.setItem('mf-theme', theme); } catch {}
    refreshThemeControls();
    if (!reduced.matches) {
      const icon = button.querySelector(theme === 'dark' ? '.mf-theme-icon-moon' : '.mf-theme-icon-sun');
      if (icon) animate(icon, { scale: [.58, 1], rotate: [-55, 0], opacity: [.4, 1] }, spring);
    }
  });
});
refreshThemeControls();

const menus = [...document.querySelectorAll<HTMLDetailsElement>('[data-mf-menu]')];
const closeMenu = new Map<HTMLDetailsElement, (instant?: boolean) => void>();
menus.forEach((menu) => {
  const summary = menu.querySelector('summary');
  const flyout = menu.querySelector<HTMLElement>('.mf-nav-flyout');
  if (!summary || !flyout) return;
  let animation: ReturnType<typeof animate> | undefined;
  let closing = false;
  const close = (instant = false) => {
    if (!menu.open || (closing && !instant)) return;
    animation?.stop();
    const finish = () => {
      menu.open = false;
      flyout.inert = false;
      flyout.style.removeProperty('opacity');
      flyout.style.removeProperty('transform');
      summary.removeAttribute('aria-expanded');
      closing = false;
    };
    if (instant || reduced.matches) {
      finish();
      return;
    }
    closing = true;
    flyout.inert = true;
    summary.setAttribute('aria-expanded', 'false');
    animation = animate(flyout, { opacity: 0, y: -5 }, { duration: .16, ease: 'easeIn', onComplete: finish });
  };
  closeMenu.set(menu, close);
  summary.addEventListener('click', (event) => {
    event.preventDefault();
    if (menu.open && !closing) {
      close();
      return;
    }
    menus.forEach((other) => { if (other !== menu) closeMenu.get(other)?.(true); });
    animation?.stop();
    const reopening = closing;
    closing = false;
    menu.open = true;
    flyout.inert = false;
    summary.removeAttribute('aria-expanded');
    if (reduced.matches) {
      flyout.style.removeProperty('opacity');
      flyout.style.removeProperty('transform');
      return;
    }
    animation = animate(flyout, { opacity: reopening ? 1 : [0, 1], y: reopening ? 0 : [-7, 0] }, {
      duration: .23, ease: [0.2, 0.75, 0.25, 1],
    });
  });
  menu.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !menu.open) return;
    event.preventDefault();
    summary.focus();
    close();
  });
  menu.addEventListener('focusout', (event) => {
    if (event.relatedTarget instanceof Node && !menu.contains(event.relatedTarget)) close();
  });
});
document.addEventListener('click', (event) => {
  if (!(event.target instanceof Node)) return;
  const target = event.target;
  menus.forEach((menu) => { if (!menu.contains(target)) closeMenu.get(menu)?.(); });
});

const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
document.querySelectorAll<HTMLElement>('[data-mf-depth]').forEach((surface) => {
  let frame: number | undefined;
  const reset = () => {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    delete surface.dataset.depthActive;
  };
  surface.addEventListener('pointermove', (event) => {
    if (!finePointer.matches || reduced.matches || event.pointerType === 'touch') return;
    if (frame !== undefined) cancelAnimationFrame(frame);
    const { clientX, clientY } = event;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      const box = surface.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (clientX - box.left) / box.width));
      const y = Math.max(0, Math.min(1, (clientY - box.top) / box.height));
      surface.style.setProperty('--mf-pointer-x', `${x * 100}%`);
      surface.style.setProperty('--mf-pointer-y', `${y * 100}%`);
      surface.style.setProperty('--mf-tilt-x', `${(0.5 - y) * 6}deg`);
      surface.style.setProperty('--mf-tilt-y', `${(x - 0.5) * 8}deg`);
      surface.dataset.depthActive = '';
    });
  });
  surface.addEventListener('pointerleave', reset);
  surface.addEventListener('pointercancel', reset);
  reduced.addEventListener('change', reset);
  finePointer.addEventListener('change', reset);
});
document.querySelectorAll<HTMLDetailsElement>('[data-mf-disclosure]').forEach((details) => {
  details.addEventListener('toggle', () => {
    const body = details.querySelector<HTMLElement>('.mf-disclosure-content');
    if (details.open && body && !reduced.matches) {
      animate(body, { opacity: [.55, 1], y: [-8, 0], clipPath: ['inset(0 0 16% 0)', 'inset(0)'] }, { duration: .3 });
    }
  });
});
inView('.mf-page-header h1, .mf-doc-title h1', (heading) => {
  if (!reduced.matches) animate(heading, { y: [15, 0], opacity: [.55, 1] }, { duration: .48, ease: 'easeOut' });
});
inView('[data-mf-reveal], .mf-body main article.mf-card:not([data-motion-feature])', (element) => {
  if (!reduced.matches) animate(element, { y: [18, 0], opacity: [.58, 1] }, { duration: .46, ease: 'easeOut' });
});
document.querySelectorAll<HTMLElement>('.mf-nav-end .mf-btn, .mf-hero-actions .mf-btn').forEach((button) => {
  button.addEventListener('pointerenter', () => {
    if (!reduced.matches) animate(button, { y: -2 }, spring);
  });
  button.addEventListener('pointerleave', () => {
    if (!reduced.matches) animate(button, { y: 0 }, { duration: .16 });
  });
});

document.querySelectorAll<HTMLElement>('[data-mf-tabs]').forEach((group) => {
  const tabList = group.querySelector<HTMLElement>('[role="tablist"]');
  const tabs = [...group.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const panels = [...group.querySelectorAll<HTMLElement>('[data-mf-tab-panel]')];
  if (!tabList || !tabs.length || tabs.length !== panels.length) return;
  const select = (index: number, animated = true) => {
    tabs.forEach((tab, i) => {
      const active = i === index;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panels[i].hidden = !active;
      if (!active) panels[i].querySelector('video')?.pause();
    });
    if (animated && !reduced.matches) animate(panels[index], { opacity: [.5, 1], y: [12, 0] }, spring);
  };
  tabs.forEach((tab, index) => {
    panels[index].setAttribute('role', 'tabpanel');
    panels[index].setAttribute('aria-labelledby', tab.id);
    panels[index].tabIndex = 0;
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', (event) => {
      const target = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      }[event.key];
      if (target === undefined) return;
      event.preventDefault();
      select(target);
      tabs[target].focus();
    });
  });
  select(0, false);
  tabList.hidden = false;
});
