/* One poster per turn. Anime.js v4 owns the strip; timers only schedule turns. */
(() => {
  const carousel = document.querySelector('.art-carousel');
  if (!carousel || !window.anime) return;
  const { animate, utils } = window.anime;
  const viewport = carousel.querySelector('.art-viewport');
  const track = carousel.querySelector('.art-track');
  const originals = [...track.children];
  const count = originals.length;
  if (count < 2) return;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const still = new URLSearchParams(location.search).has('still');
  const status = carousel.querySelector('[data-art-status]');
  const clone = slide => {
    const copy = slide.cloneNode(true);
    copy.dataset.clone = '';
    copy.setAttribute('aria-hidden', 'true');
    return copy;
  };
  track.prepend(...originals.map(clone));
  track.append(...originals.map(clone));
  const slides = [...track.children];
  let index = count;
  let timer;
  let animation;
  let moving = false;
  let pending = 0;
  let visible = false;
  let nearViewport = false;
  let paused = false;
  let gesture;
  let generation = 0;
  const selected = () => ((index % count) + count) % count;
  const center = () => viewport.clientWidth / 2 - slides[index].offsetLeft - slides[index].offsetWidth / 2;
  const clearTimer = () => { clearTimeout(timer); timer = undefined; };
  const canPlay = () => visible && !document.hidden && !preference.matches && !still && !paused && !gesture && !moving;
  const schedule = () => {
    clearTimer();
    if (canPlay()) timer = setTimeout(() => step(1), 2000);
  };
  const controls = () => {
    const stopped = paused || preference.matches || still;
    carousel.dataset.autoplay = stopped ? 'paused' : 'playing';
  };
  const record = () => {
    carousel.dataset.selected = String(selected());
    originals.forEach((slide, position) => slide.setAttribute('aria-hidden', String(position !== selected())));
  };
  const normalize = () => {
    index = count + selected();
    utils.set(track, { x: center() });
    record();
  };
  const warm = () => {
    if (!nearViewport) return;
    for (let offset = -2; offset <= 2; offset++) {
      const image = slides[index + offset]?.querySelector('img');
      if (image) image.loading = 'eager';
    }
  };
  const settled = () => {
    animation = undefined;
    moving = false;
    track.style.willChange = '';
    normalize();
    warm();
    if (pending) { const direction = pending; pending = 0; step(direction, true); }
    else schedule();
  };
  const travel = () => {
    moving = true;
    const token = ++generation;
    if (preference.matches || still) { settled(); return; }
    track.style.willChange = 'transform';
    animation = animate(track, { x: center(), duration: 850, ease: 'inOutCubic', onComplete: () => { if (token === generation) settled(); } });
  };
  const step = (direction, manual = false) => {
    clearTimer();
    if (moving) { if (manual) pending = direction; return; }
    index += direction;
    warm();
    record();
    if (manual) status.textContent = `Постер ${selected() + 1} из ${count}. ${originals[selected()].querySelector('img').alt}`;
    travel();
  };
  const realign = () => {
    ++generation;
    animation?.cancel();
    animation = undefined;
    moving = false;
    pending = 0;
    gesture = undefined;
    carousel.removeAttribute('data-dragging');
    track.style.willChange = '';
    normalize();
    warm();
    controls();
    schedule();
  };
  carousel.querySelectorAll('[data-art-step]').forEach(button => button.addEventListener('click', () => step(Number(button.dataset.artStep), true)));
  viewport.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); step(event.key === 'ArrowRight' ? 1 : -1, true); }
    if (event.key === ' ') { event.preventDefault(); paused = !paused; controls(); schedule(); }
  });
  viewport.addEventListener('dragstart', event => event.preventDefault());
  viewport.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    const interrupted = moving;
    const origin = new DOMMatrix(getComputedStyle(track).transform).m41;
    ++generation;
    animation?.cancel();
    animation = undefined;
    moving = false;
    pending = 0;
    track.style.willChange = '';
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dragging: false, interrupted, origin };
    viewport.setPointerCapture(event.pointerId);
    schedule();
  });
  viewport.addEventListener('pointermove', event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
    if (!gesture.dragging && Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { release(event, true); return; }
    if (!gesture.dragging && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      gesture.dragging = true;
      viewport.setPointerCapture(event.pointerId);
      carousel.dataset.dragging = '';
    }
    if (!gesture.dragging) return;
    if (event.cancelable) event.preventDefault();
    gesture.dx = dx;
    if (!preference.matches && !still) utils.set(track, { x: gesture.origin + dx });
  });
  const release = (event, cancelled = false) => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const { dx, dragging, id, interrupted } = gesture;
    gesture = undefined;
    carousel.removeAttribute('data-dragging');
    if (viewport.hasPointerCapture(id)) viewport.releasePointerCapture(id);
    if (!cancelled && dragging && Math.abs(dx) > Math.min(80, viewport.clientWidth * .16)) step(dx < 0 ? 1 : -1, true);
    else if (dragging || interrupted) travel();
    else schedule();
  };
  viewport.addEventListener('pointerup', event => release(event));
  viewport.addEventListener('pointercancel', event => release(event, true));
  viewport.addEventListener('lostpointercapture', event => { if (event.target === viewport) release(event, true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) realign(); else schedule(); });
  preference.addEventListener('change', realign);
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (!visible && moving) realign(); else schedule(); }, { threshold: .15 });
  observer.observe(carousel);
  new ResizeObserver(realign).observe(viewport);
  const warmObserver = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    nearViewport = true;
    warm();
    warmObserver.disconnect();
  }, { rootMargin: '650px 0px' });
  warmObserver.observe(carousel);
  carousel.dataset.enhanced = 'true';
  realign();
})();
