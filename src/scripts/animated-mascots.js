/* Supplied GIFs play only in view; generated PNG posters preserve frame zero. */
(() => {
  const { createTimeline, utils } = window.anime;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const still = new URLSearchParams(location.search).has('still');
  const frame = document.querySelector('.footer-frame');
  const footer = frame.querySelector('.site-footer');
  const flower = frame.querySelector('.footer-crown');
  const word = frame.querySelector('.footer-contact-word-art');
  const signal = frame.querySelector('.footer-contact-signal');
  const reply = frame.querySelector('.footer-contact-reply');
  const mascots = [...document.querySelectorAll('[data-motion-toggle]')].map(button => ({
    button, image: button.querySelector('[data-motion-src]'), visible: false, paused: false,
    name: button.classList.contains('footer-seat') ? 'сидящей Ирис' : 'слушающей Ирис',
  }));
  let reaction;
  let replyTimer;
  const canMove = () => !preference.matches && !still && !document.hidden;
  const updateMascot = mascot => {
    const play = canMove() && mascot.visible && !mascot.paused;
    const source = play ? mascot.image.dataset.motionSrc : mascot.image.dataset.stillSrc;
    if (mascot.image.getAttribute('src') !== source) mascot.image.src = source;
    mascot.button.setAttribute('aria-pressed', String(mascot.paused));
    const verb = mascot.paused ? 'Включить' : 'Приостановить';
    mascot.button.setAttribute('aria-label', `${verb} анимацию ${mascot.name}`);
    mascot.button.title = `${verb} анимацию`;
    mascot.button.disabled = preference.matches || still;
  };
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      const mascot = mascots.find(item => item.button === entry.target);
      mascot.visible = entry.isIntersecting;
      updateMascot(mascot);
    });
  }, { threshold: .1 });
  mascots.forEach(mascot => {
    observer.observe(mascot.button);
    mascot.button.addEventListener('click', () => {
      mascot.paused = !mascot.paused;
      updateMascot(mascot);
    });
    updateMascot(mascot);
  });

  let cachedDepth = 110;
  let cachedNotchPct = 34;
  let cachedRadius = 42;
  let lastOutlineKey = '';
  const readMetrics = () => {
    const css = getComputedStyle(frame);
    cachedDepth = parseFloat(css.getPropertyValue('--notch-depth')) || 110;
    cachedNotchPct = parseFloat(css.getPropertyValue('--notch-width')) || 34;
    cachedRadius = parseFloat(css.getPropertyValue('--footer-radius')) || (innerWidth <= 700 ? 28 : 42);
  };
  // The left ledge stays level. The right shoulder grows out of the flat edge,
  // using exactly the same scroll progress as the original header.
  const outline = (force = false) => {
    const { width: w, height: h } = footer.getBoundingClientRect();
    if (!w || !h) return;
    const join = Math.max(0, Math.min(1, parseFloat(footer.style.getPropertyValue('--footer-join')) || 0));
    const mobile = innerWidth <= 700;
    const key = `${Math.round(w)}|${Math.round(h)}|${join.toFixed(4)}|${mobile ? 1 : 0}`;
    if (!force && key === lastOutlineKey) return;
    lastOutlineKey = key;
    const depth = cachedDepth;
    const notch = w * cachedNotchPct / 100;
    const radius = cachedRadius;
    const shoulderTop = depth * (1 - join);
    const r = Math.min(radius, (depth - shoulderTop) / 2);
    const path = `M0 ${depth + radius} Q0 ${depth} ${radius} ${depth} H${notch - r} Q${notch} ${depth} ${notch} ${depth - r} V${shoulderTop + r} Q${notch} ${shoulderTop} ${notch + r} ${shoulderTop} H${w - radius} Q${w} ${shoulderTop} ${w} ${shoulderTop + radius} V${h - radius} Q${w} ${h} ${w - radius} ${h} H${radius} Q0 ${h} 0 ${h - radius} Z`;
    footer.style.clipPath = `path('${path}')`;
    if (!footer.classList.contains('has-footer-notch')) footer.classList.add('has-footer-notch');
    const surface = join === 0 ? 'flat' : join > .999 ? 'joined' : 'forming';
    if (footer.dataset.surface !== surface) footer.dataset.surface = surface;
    // The transparent stem, not the image's canvas centre, sits on the bend.
    const flowerProgress = preference.matches || still ? 1 : join;
    const rootX = footer.offsetLeft + notch - (mobile ? 12 - 12 * flowerProgress : 64 - 24 * flowerProgress);
    const rootY = footer.offsetTop + depth + 10 - 8 * flowerProgress;
    flower.style.left = `${rootX}px`;
    flower.style.top = `${rootY}px`;
    flower.style.transform = `translate(-42%, -95%) rotate(${-28 + 14 * flowerProgress}deg)`;
  };
  readMetrics();
  addEventListener('resize', () => { readMetrics(); outline(true); });
  footer.addEventListener('iris:footer-dock', () => outline());
  new ResizeObserver(() => { readMetrics(); outline(true); }).observe(footer);
  outline(true);

  const resetContact = () => {
    reaction?.cancel(); reaction = null;
    clearTimeout(replyTimer);
    utils.set(word, { y: 0, rotate: 0 });
    utils.set(signal, { opacity: 0, scale: 1 });
    utils.set(reply, { opacity: 0, y: 0 });
    reply.textContent = '';
  };
  frame.querySelectorAll('[data-contact-trigger]').forEach(button => button.addEventListener('click', () => {
    resetContact();
    reply.textContent = 'На связи!';
    if (!canMove()) {
      utils.set(reply, { opacity: 1 });
      replyTimer = setTimeout(resetContact, 1700);
      return;
    }
    reaction = createTimeline({ onComplete: () => { reaction = null; reply.textContent = ''; } })
      .add(word, { y: [0, -10, 0], rotate: [0, -3, 0], duration: 680, ease: 'inOutSine' }, 0)
      .add(signal, { opacity: [0, 1, 0], scale: [.75, 1.2], duration: 880, ease: 'outCubic' }, 80)
      .add(reply, { opacity: [0, 1], y: [7, 0], duration: 220, ease: 'outCubic' }, 100)
      .add(reply, { opacity: 0, y: -4, duration: 250, ease: 'outQuad' }, 1500);
  }));
  const reset = () => { resetContact(); mascots.forEach(updateMascot); outline(); };
  preference.addEventListener('change', reset);
  document.addEventListener('visibilitychange', reset);
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) resetContact(); }).observe(footer);
})();
