/* No automatic paging: use the arrows, click a neighbour, or swipe the desk. */
(() => {
  const gallery = document.querySelector('.screen-gallery');
  if (!gallery || !window.anime) return;
  const { animate, utils } = window.anime;
  const cards = [...gallery.querySelectorAll('.gallery-card')];
  const stage = gallery.querySelector('.gallery-stage');
  const dialog = document.querySelector('.screen-lightbox');
  const deck = dialog.querySelector('.lightbox-deck');
  const expandedCards = cards.map(card => {
    const expanded = document.createElement('article');
    expanded.className = 'lightbox-card';
    expanded.hidden = true;
    expanded.setAttribute('role', 'group');
    expanded.setAttribute('aria-roledescription', 'слайд');
    expanded.setAttribute('aria-label', card.dataset.title);
    const image = card.querySelector('img').cloneNode();
    image.draggable = false;
    const caption = document.createElement('div');
    caption.className = 'lightbox-card-foot';
    caption.textContent = card.dataset.title;
    expanded.append(image, caption);
    deck.insertBefore(expanded, deck.querySelector('.lightbox-actions'));
    return expanded;
  });
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const still = new URLSearchParams(location.search).has('still');
  const count = cards.length;
  const animations = new Map();
  let selected = 0;
  let opener;
  let oldOverflow;
  let gesture;
  let suppressClick = false;
  let suppressionTimer;
  let expandedGesture;
  let expandedSuppressClick = false;
  let expandedSuppressionTimer;
  const wrap = index => (index % count + count) % count;
  const offset = index => {
    const difference = wrap(index - selected);
    return difference > count / 2 ? difference - count : difference;
  };
  const pose = distance => {
    const depth = Math.abs(distance);
    return {
      x: `${Math.sign(distance) * (depth === 1 ? 41 : depth >= 2 ? 68 : 0)}%`,
      y: depth === 0 ? 0 : depth === 1 ? 35 : 75,
      rotate: distance === 0 ? -2 : distance === -1 ? -10 : distance === 1 ? 9 : Math.sign(distance) * 17,
      scale: depth === 0 ? 1 : depth === 1 ? .8 : .64,
      opacity: 1,
    };
  };
  const stop = element => {
    animations.get(element)?.cancel();
    animations.delete(element);
  };
  const move = (element, properties, immediate) => {
    stop(element);
    if (immediate || preference.matches || still || document.hidden) {
      utils.set(element, properties);
      return;
    }
    const animation = animate(element, { ...properties, duration: 680, ease: 'outQuart' });
    animations.set(element, animation);
    animation.then(() => { if (animations.get(element) === animation) animations.delete(element); });
  };
  const expandedPose = distance => ({
    x: `${distance * 82}%`, y: Math.abs(distance) * 18,
    rotate: distance * 7, scale: distance === 0 ? 1 : .88,
    opacity: distance === 0 ? 1 : .8,
  });
  const updateDialog = (immediate = false) => {
    expandedCards.forEach((card, index) => {
      const distance = offset(index);
      const wasHidden = card.hidden;
      card.dataset.offset = distance;
      card.setAttribute('aria-hidden', String(distance !== 0));
      card.style.zIndex = distance === 0 ? '3' : '1';
      if (Math.abs(distance) > 1) {
        stop(card);
        card.hidden = true;
        return;
      }
      card.hidden = false;
      card.querySelector('img').loading = 'eager';
      if (wasHidden && !immediate) utils.set(card, { ...expandedPose(distance), x: `${distance * 103}%`, opacity: 0 });
      move(card, expandedPose(distance), immediate);
    });
    dialog.querySelector('[data-lightbox-title]').textContent = cards[selected].dataset.title;
  };
  const render = (immediate = false, announce = false) => {
    cards.forEach((card, index) => {
      const distance = offset(index);
      const visible = Math.abs(distance) <= 2;
      const wasHidden = card.hidden;
      card.dataset.offset = distance;
      card.setAttribute('aria-hidden', String(distance !== 0));
      card.tabIndex = distance === 0 ? 0 : -1;
      card.setAttribute('aria-label', `${distance === 0 ? 'Рассмотреть' : 'Показать'} экран «${card.dataset.title}»`);
      card.style.zIndex = String(5 - Math.abs(distance) * 2);
      if (!visible) {
        stop(card);
        card.hidden = true;
        return;
      }
      card.hidden = false;
      if (wasHidden && !immediate) utils.set(card, { ...pose(distance), x: `${Math.sign(distance) * 83}%`, opacity: 0 });
      move(card, pose(distance), immediate || dialog.open);
    });
    stage.setAttribute('aria-label', cards[selected].dataset.title);
    gallery.dataset.selected = String(selected);
    if (announce) gallery.querySelector('[data-gallery-status]').textContent = `${cards[selected].dataset.title}. ${cards[selected].dataset.description}`;
    if (dialog.open) updateDialog(immediate);
  };
  const select = (index, { immediate = false } = {}) => {
    selected = wrap(index);
    render(immediate, true);
  };
  gallery.querySelectorAll('[data-gallery-step]').forEach(button => button.addEventListener('click', () => select(selected + Number(button.dataset.galleryStep))));
  gallery.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    let next;
    if (event.key === 'ArrowRight') next = selected + 1;
    if (event.key === 'ArrowLeft') next = selected - 1;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = count - 1;
    if (next === undefined) return;
    event.preventDefault();
    select(next);
    // The active card changes during arrow navigation; keep keyboard focus on it.
    if (event.target.classList.contains('gallery-card')) cards[selected].focus({ preventScroll: true });
  });
  const open = card => {
    opener = card;
    expandedCards.forEach(stop);
    oldOverflow = document.body.style.overflow;
    dialog.showModal();
    updateDialog(true);
    document.body.style.overflow = 'hidden';
    dialog.querySelector('.close-dialog').focus({ preventScroll: true });
  };
  cards.forEach((card, index) => {
    card.addEventListener('dragstart', event => event.preventDefault());
    card.addEventListener('click', event => {
      event.preventDefault();
      if (suppressClick) return;
      if (index !== selected) select(index);
      else open(card);
    });
  });
  // Lock only a deliberate horizontal gesture. Vertical scrolling and pinch zoom stay native.
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) {
      if (gesture?.horizontal) render(true);
      gesture = null;
      return;
    }
    clearTimeout(suppressionTimer);
    suppressClick = false;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false };
  });
  stage.addEventListener('pointermove', event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.horizontal) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { gesture = null; return; }
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      gesture.horizontal = true;
      stage.setPointerCapture(event.pointerId);
    }
    event.preventDefault();
    suppressClick = true;
    if (preference.matches || still) return;
    const distance = Math.max(-55, Math.min(55, dx * .2));
    const card = cards[selected];
    const cardWidth = card.offsetWidth || 1;
    stop(card);
    utils.set(card, { x: `${(distance / cardWidth) * 100}%`, rotate: -2 + distance * .035 });
  });
  const endGesture = (event, cancelled = false) => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const current = gesture;
    gesture = null;
    if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId);
    if (!current.horizontal) return;
    const dx = event.clientX - current.x;
    if (!cancelled && Math.abs(dx) > 42) select(selected + (dx < 0 ? 1 : -1));
    else render();
    suppressionTimer = setTimeout(() => { suppressClick = false; }, 150);
  };
  stage.addEventListener('pointerup', event => endGesture(event));
  stage.addEventListener('pointercancel', event => endGesture(event, true));
  // Touch starts with implicit capture on the link. Its bubbled release is
  // expected when the stage takes over, and must not cancel the new gesture.
  stage.addEventListener('lostpointercapture', event => {
    if (event.target === stage) endGesture(event, true);
  });
  dialog.querySelector('.close-dialog').addEventListener('click', () => dialog.close());
  dialog.querySelectorAll('[data-lightbox-step]').forEach(button => button.addEventListener('click', () => select(selected + Number(button.dataset.lightboxStep))));
  expandedCards.forEach((card, index) => {
    card.addEventListener('dragstart', event => event.preventDefault());
    card.addEventListener('click', () => {
      if (!expandedSuppressClick && index !== selected) select(index);
    });
  });
  // The enlarged deck uses the same horizontal gesture as the landing cards.
  deck.addEventListener('pointerdown', event => {
    if (event.target.closest('button')) return;
    if (!event.isPrimary || event.button !== 0) {
      if (expandedGesture?.horizontal) updateDialog(true);
      expandedGesture = null;
      return;
    }
    clearTimeout(expandedSuppressionTimer);
    expandedSuppressClick = false;
    expandedGesture = { id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false };
  });
  deck.addEventListener('pointermove', event => {
    if (!expandedGesture || expandedGesture.id !== event.pointerId) return;
    const dx = event.clientX - expandedGesture.x;
    const dy = event.clientY - expandedGesture.y;
    if (!expandedGesture.horizontal) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { expandedGesture = null; return; }
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      expandedGesture.horizontal = true;
      deck.setPointerCapture(event.pointerId);
    }
    event.preventDefault();
    expandedSuppressClick = true;
    if (preference.matches || still) return;
    const deckWidth = deck.clientWidth || 1;
    const displacement = Math.max(-deckWidth * .28, Math.min(deckWidth * .28, dx * .55));
    const shiftPct = (displacement / deckWidth) * 100;
    expandedCards.forEach((card, index) => {
      if (card.hidden) return;
      stop(card);
      utils.set(card, { x: `${offset(index) * 82 + shiftPct}%` });
    });
  });
  const endExpandedGesture = (event, cancelled = false) => {
    if (!expandedGesture || expandedGesture.id !== event.pointerId) return;
    const current = expandedGesture;
    expandedGesture = null;
    if (deck.hasPointerCapture(event.pointerId)) deck.releasePointerCapture(event.pointerId);
    if (!current.horizontal) return;
    const dx = event.clientX - current.x;
    if (!cancelled && Math.abs(dx) > 42) select(selected + (dx < 0 ? 1 : -1));
    else updateDialog();
    expandedSuppressionTimer = setTimeout(() => { expandedSuppressClick = false; }, 150);
  };
  deck.addEventListener('pointerup', event => endExpandedGesture(event));
  deck.addEventListener('pointercancel', event => endExpandedGesture(event, true));
  deck.addEventListener('lostpointercapture', event => {
    if (event.target === deck) endExpandedGesture(event, true);
  });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Tab') {
      const buttons = [...dialog.querySelectorAll('button')];
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      select(selected + (event.key === 'ArrowRight' ? 1 : -1));
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      select(event.key === 'Home' ? 0 : count - 1);
    }
  });
  let wheelCooldownAt = 0;
  dialog.addEventListener('wheel', event => {
    event.preventDefault();
    const delta = Math.abs(event.deltaX) >= Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (Math.abs(delta) < 20) return;
    const now = performance.now();
    if (now - wheelCooldownAt < 320) return;
    wheelCooldownAt = now;
    select(selected + (delta > 0 ? 1 : -1));
  }, { passive: false });
  let backdropDown = false;
  dialog.addEventListener('pointerdown', event => { backdropDown = event.target === dialog; });
  dialog.addEventListener('click', event => { if (backdropDown && event.target === dialog) dialog.close(); backdropDown = false; });
  dialog.addEventListener('close', () => {
    expandedCards.forEach(stop);
    expandedGesture = null;
    clearTimeout(expandedSuppressionTimer);
    expandedSuppressClick = false;
    document.body.style.overflow = oldOverflow ?? '';
    // Paging in the dialog may have hidden the original opener.
    (opener && !opener.hidden && opener.tabIndex === 0 ? opener : cards[selected]).focus({ preventScroll: true });
  });
  preference.addEventListener('change', () => render(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) render(true); });
  gallery.dataset.enhanced = 'true';
  render(true);
  // Without the thumbnail strip, hidden slides no longer share loaded images.
  // Warm the small local set when the gallery approaches the viewport.
  const preload = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    cards.forEach(card => { card.querySelector('img').loading = 'eager'; });
    preload.disconnect();
  }, { rootMargin: '300px' });
  preload.observe(gallery);
})();
