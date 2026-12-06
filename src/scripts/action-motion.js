/* Local Anime.js v4, interrupted from its current pose; no decorative timers. */
(() => {
  const { animate } = window.anime;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  const still = new URLSearchParams(location.search).has('still');
  const items = [];
  const canAnimate = () => !preference.matches && !still && !document.hidden;
  const canMove = () => canAnimate() && pointer.matches;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const windowIcon = (element, contents) => {
    const icon = document.createElement('span');
    icon.className = 'action-icon';
    icon.setAttribute('aria-hidden', 'true');
    const window = document.createElement('span');
    window.className = 'action-icon-window';
    const glyph = document.createElement('span');
    glyph.className = 'action-glyph';
    contents.forEach(node => glyph.append(node));
    const echo = glyph.cloneNode(true);
    echo.classList.add('action-glyph-echo');
    window.append(glyph, echo);
    icon.append(window);
    element.append(icon);
    return icon;
  };
  const petalPath = item => {
    const p = clamp(item.state.open, 0, 1);
    if (p < .0001) return 'inset(0 100% 0 0)';
    if (p > .9999) return 'inset(0)';
    const { width, height } = item.size;
    const cx = item.origin.x + item.state.x * 2;
    const cy = item.origin.y + item.state.y;
    const points = Array.from({ length: 18 }, (_, index) => {
      const angle = index * Math.PI / 9;
      const lobe = 1 + .13 * Math.sin(3 * angle + p * .7);
      return { x: cx + Math.cos(angle) * width * 1.8 * p * lobe, y: cy + Math.sin(angle) * height * 3.3 * p * lobe };
    });
    const at = index => points[(index + points.length) % points.length];
    const xy = point => `${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
    let path = `M${xy(points[0])}`;
    points.forEach((point, index) => {
      const a = at(index - 1), b = point, c = at(index + 1), d = at(index + 2);
      path += `C${xy({ x: b.x + (c.x - a.x) / 6, y: b.y + (c.y - a.y) / 6 })} ${xy({ x: c.x - (d.x - b.x) / 6, y: c.y - (d.y - b.y) / 6 })} ${xy(c)}`;
    });
    return `path('${path}Z')`;
  };
  const paint = item => {
    const { element, state } = item;
    element.style.setProperty('--action-hover', state.hover);
    element.style.setProperty('--action-flight', state.flight);
    element.style.setProperty('--action-press', state.press);
    element.style.setProperty('--action-pull-x', state.x);
    element.style.setProperty('--action-pull-y', state.y);
    if (item.kind === 'text') element.style.setProperty('--nav-line', state.hover);
    if (item.ink) item.ink.style.clipPath = petalPath(item);
  };
  const stop = (item, channel) => { item.animations.get(channel)?.cancel(); item.animations.delete(channel); };
  const run = (item, channel, values, duration, ease = 'outCubic', { allowTouch = false } = {}) => {
    stop(item, channel);
    if (!(allowTouch ? canAnimate() : canMove())) { Object.assign(item.state, values); paint(item); return; }
    const motion = animate(item.state, { ...values, duration, ease, onUpdate: () => paint(item) });
    item.animations.set(channel, motion);
    motion.then(() => { if (item.animations.get(channel) === motion) item.animations.delete(channel); });
  };
  const measure = item => {
    const rect = item.element.getBoundingClientRect();
    const previous = item.size;
    item.size = { width: rect.width, height: rect.height };
    if (!item.origin || !previous?.width || !previous?.height) item.origin = { x: rect.width * .86, y: rect.height * .5 };
    else item.origin = { x: item.origin.x * rect.width / previous.width, y: item.origin.y * rect.height / previous.height };
  };
  const highlight = item => {
    const active = item.over || item.focused || item.current;
    const duration = item.ink ? (active ? 520 : 360) : item.kind === 'text' ? (active ? 320 : 260) : (active ? 230 : 360);
    run(item, 'surface', { hover: active ? 1 : 0, open: active ? 1 : 0 }, duration, active && item.ink ? 'outQuart' : 'outCubic', { allowTouch: item.kind === 'text' });
    run(item, 'flight', { flight: active && canMove() ? 1 : 0 }, active ? 420 : 380, 'outQuart');
    if (!active) run(item, 'pointer', { x: 0, y: 0 }, 480);
  };
  const register = (element, kind, { ink = false } = {}) => {
    if (element.hasAttribute('data-action-motion')) return;
    element.dataset.actionMotion = kind;
    element.classList.add(`action-${kind}`);
    const current = element.getAttribute('aria-current') === 'location';
    const item = { element, kind, state: { hover: current ? 1 : 0, open: current ? 1 : 0, flight: 0, press: 0, x: 0, y: 0 }, animations: new Map(), over: false, focused: false, current, moveRaf: 0, nextX: 0, nextY: 0 };
    measure(item);
    if (ink) {
      item.ink = document.createElement('span');
      item.ink.className = 'action-ink';
      item.ink.setAttribute('aria-hidden', 'true');
      [...element.childNodes].forEach(child => item.ink.append(child.cloneNode(true)));
      element.append(item.ink);
    }
    element.addEventListener('pointerenter', event => {
      if (!pointer.matches || event.pointerType === 'touch') return;
      item.over = true;
      if (!item.size?.width) measure(item);
      if (item.ink && item.state.open < .01) {
        const rect = element.getBoundingClientRect();
        // The opening starts near the entry point, inside the original hit area.
        item.origin = { x: clamp(event.clientX - rect.left, rect.width * .3, rect.width * .92), y: clamp(event.clientY - rect.top, rect.height * .25, rect.height * .75) };
      }
      highlight(item);
    });
    element.addEventListener('pointerleave', () => { item.over = false; highlight(item); });
    element.addEventListener('pointermove', event => {
      if (!item.over || !canMove() || !item.ink) return;
      const bounds = element.getBoundingClientRect();
      item.nextX = ((event.clientX - bounds.left) / bounds.width - .5) * 4;
      item.nextY = ((event.clientY - bounds.top) / bounds.height - .5) * 3;
      if (item.moveRaf) return;
      item.moveRaf = requestAnimationFrame(() => {
        item.moveRaf = 0;
        if (!item.over || !canMove()) return;
        stop(item, 'pointer');
        item.state.x = item.nextX;
        item.state.y = item.nextY;
        paint(item);
      });
    }, { passive: true });
    element.addEventListener('focus', () => { measure(item); item.focused = element.matches(':focus-visible'); highlight(item); });
    element.addEventListener('blur', () => { item.focused = false; highlight(item); });
    element.addEventListener('pointerdown', () => { if (!element.disabled) run(item, 'press', { press: canMove() ? 1 : 0 }, 100); });
    const release = () => { if (item.state.press) run(item, 'press', { press: 0 }, 300, 'outBack'); };
    element.addEventListener('pointerup', release);
    element.addEventListener('pointercancel', release);
    element.addEventListener('lostpointercapture', release);
    items.push(item);
    paint(item);
    return item;
  };
  document.querySelectorAll('.button').forEach(element => {
    [...element.childNodes].filter(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim()).forEach(node => {
      const label = document.createElement('span'); label.className = 'action-label'; label.textContent = node.textContent.trim(); node.replaceWith(label);
    });
    const oldIcon = element.querySelector(':scope > span[aria-hidden]');
    if (oldIcon) { const icon = windowIcon(element, [...oldIcon.childNodes]); oldIcon.replaceWith(icon); }
    register(element, 'primary', { ink: true });
  });
  document.querySelectorAll('.header-download').forEach(element => {
    const svg = element.querySelector(':scope > svg');
    if (svg) { const marker = document.createComment('download icon'); svg.before(marker); const icon = windowIcon(element, [svg]); marker.replaceWith(icon); }
    element.style.setProperty('--flight-x', 0); element.style.setProperty('--flight-y', 23);
    register(element, 'primary', { ink: true });
  });
  document.querySelectorAll('.header-github').forEach(element => register(element, 'github'));
  document.querySelectorAll('.header nav a, .team-org, .footer-bottom a').forEach(element => {
    const svg = element.querySelector(':scope > svg');
    if (svg) { const icon = document.createElement('span'); icon.className = 'action-text-icon'; svg.replaceWith(icon); icon.append(svg); }
    register(element, 'text');
  });
  document.querySelectorAll('.gallery-turn').forEach(element => {
    const svg = element.querySelector(':scope > svg');
    if (svg) windowIcon(element, [svg]);
    element.style.setProperty('--flight-x', element.dataset.galleryStep === '-1' || element.dataset.lightboxStep === '-1' ? -90 : 90);
    element.style.setProperty('--flight-y', 0);
    register(element, 'turn', { ink: true });
  });
  document.querySelectorAll('.close-dialog').forEach(element => register(element, 'close'));
  document.querySelectorAll('.scroll-cue').forEach(element => {
    windowIcon(element, [...element.childNodes]);
    element.style.setProperty('--flight-x', 0); element.style.setProperty('--flight-y', 36);
    register(element, 'scroll');
  });
  document.querySelectorAll('.header .brand').forEach(element => register(element, 'brand'));
  document.querySelectorAll('.gallery-card').forEach(element => register(element, 'card'));
  document.querySelectorAll('.team-person').forEach(element => register(element, 'person'));
  document.querySelectorAll('.poster-stack').forEach(element => register(element, 'poster'));
  document.querySelectorAll('[data-motion-toggle]').forEach(element => register(element, 'mascot'));
  document.querySelectorAll('.footer-contact-word').forEach(element => register(element, 'contact'));
  const reset = () => items.forEach(item => {
    item.animations.forEach(motion => motion.cancel()); item.animations.clear();
    item.over = !document.hidden && pointer.matches && item.element.matches(':hover');
    item.focused = !document.hidden && item.element.matches(':focus-visible');
    item.current = item.element.getAttribute('aria-current') === 'location';
    const active = item.over || item.focused || item.current;
    Object.assign(item.state, { hover: active ? 1 : 0, open: active ? 1 : 0, flight: 0, press: 0, x: 0, y: 0 });
    measure(item); paint(item);
  });
  document.querySelector('.header')?.addEventListener('iris:nav-active', event => {
    const activeLink = event.detail?.activeLink || null;
    items.forEach(item => {
      if (!item.element.closest('.header nav')) return;
      item.current = item.element === activeLink;
      highlight(item);
    });
  });
  preference.addEventListener('change', reset);
  pointer.addEventListener('change', reset);
  const releaseAll = () => items.forEach(item => { if (item.state.press) run(item, 'press', { press: 0 }, 300, 'outBack'); });
  addEventListener('pointerup', releaseAll);
  addEventListener('pointercancel', releaseAll);
  document.addEventListener('visibilitychange', reset);
  addEventListener('pagehide', reset);
  addEventListener('pageshow', reset);
  document.querySelector('.screen-lightbox')?.addEventListener('close', () => {
    items.filter(item => item.element.closest('.screen-lightbox')).forEach(item => {
      item.animations.forEach(motion => motion.cancel()); item.animations.clear();
      item.over = false; item.focused = false;
      Object.assign(item.state, { hover: 0, open: 0, flight: 0, press: 0, x: 0, y: 0 });
      paint(item);
    });
  });
  addEventListener('resize', () => items.forEach(item => { measure(item); paint(item); }));
  document.fonts.ready.then(() => items.forEach(item => { measure(item); paint(item); }));
})();
