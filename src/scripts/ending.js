/* Local Anime.js v4 reactions, with no movement off screen or in reduced motion. */
(() => {
  const footer = document.querySelector('.site-footer');
  const { animate, utils } = window.anime;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  const still = new URLSearchParams(location.search).has('still');
  const wordmark = footer.querySelector('.footer-wordmark-link');
  const letters = [...footer.querySelectorAll('[data-footer-letter]')];
  const animations = new Map();
  const footerLinks = [...footer.querySelectorAll('.footer-link')];
  const linkFills = new Map();
  let visible = false;
  const allowed = () => !still && !preference.matches && !document.hidden && pointer.matches;
  const stop = element => { animations.get(element)?.cancel(); animations.delete(element); };
  const move = (element, values, duration = 420, ease = 'outCubic') => {
    stop(element);
    if (!allowed()) { utils.set(element, values); return; }
    const animation = animate(element, { ...values, duration, ease });
    animations.set(element, animation);
    animation.then(() => { if (animations.get(element) === animation) animations.delete(element); });
  };
  wordmark.addEventListener('pointermove', event => {
    if (!allowed() || !visible) return;
    const bounds = wordmark.getBoundingClientRect();
    const position = (event.clientX - bounds.left) / bounds.width;
    letters.forEach((letter, index) => {
      const proximity = Math.max(0, 1 - Math.abs(position - (index + .5) / letters.length) * 3);
      move(letter, { y: -3.3 * proximity, fill: proximity > .6 ? '#c0a2f5' : '#eee8f3' }, 270);
    });
  }, { passive: true });
  const settleLetters = () => letters.forEach(letter => move(letter, { y: 0, fill: '#eee8f3' }, 650));
  wordmark.addEventListener('pointerleave', settleLetters);
  footerLinks.forEach(link => {
    const arrow = link.querySelector('.footer-link-arrow');
    const fill = document.createElement('span');
    fill.className = 'footer-link-fill';
    fill.setAttribute('aria-hidden', 'true');
    fill.append(link.querySelector('.footer-link-copy').cloneNode(true), arrow.cloneNode(true));
    link.append(fill);
    linkFills.set(link, fill);
    const arrows = [...link.querySelectorAll('.footer-link-arrow')];
    const highlight = active => {
      move(link, { '--link-hover': active ? 1 : 0 }, active ? 220 : 360);
      // The bowed front reveals its own dark lettering as it passes, so text
      // stays legible on both sides of the moving edge. Reversal never resets it.
      move(fill, { '--link-fill': active ? 1 : 0 }, active ? 640 : 420, active ? 'outQuint' : 'inOutCubic');
      const offset = active && allowed() ? 2 : 0;
      arrows.forEach(element => move(element, { x: offset, y: -offset }, active ? 220 : 360));
    };
    link.addEventListener('pointerenter', () => { if (pointer.matches) highlight(true); });
    link.addEventListener('pointerleave', () => highlight(link.matches(':focus-visible')));
    link.addEventListener('focus', () => highlight(true));
    link.addEventListener('blur', () => highlight(false));
  });
  document.querySelectorAll('.team-person').forEach(card => {
    const image = card.querySelector('.team-portrait img');
    card.addEventListener('pointerenter', () => { if (allowed()) move(image, { scale: 1.045 }, 450); });
    card.addEventListener('pointerleave', () => move(image, { scale: 1 }, 550));
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) settleLetters();
  }, { threshold: .05 }).observe(footer);
  const reset = () => {
    animations.forEach(animation => animation.cancel());
    animations.clear();
    letters.forEach(letter => utils.set(letter, { y: 0, fill: '#eee8f3' }));
    footerLinks.forEach(link => {
      const active = !document.hidden && (link.matches(':focus-visible') || (pointer.matches && link.matches(':hover')));
      utils.set(link, { '--link-hover': active ? 1 : 0 });
      utils.set(linkFills.get(link), { '--link-fill': active ? 1 : 0 });
      utils.set(link.querySelectorAll('.footer-link-arrow'), { x: 0, y: 0 });
    });
    document.querySelectorAll('.team-portrait img').forEach(image => utils.set(image, { scale: 1 }));
  };
  preference.addEventListener('change', reset);
  pointer.addEventListener('change', reset);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
})();
