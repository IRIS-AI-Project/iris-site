/* Two actual posters trade places through Anime.js v4, keeping their full artwork. */
(() => {
  const stack = document.querySelector('.poster-stack');
  const cards = [...stack.querySelectorAll('.poster-card')];
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const still = new URLSearchParams(location.search).has('still');
  const frontPose = {x: '0%', y: '0%', rotate: 6, scale: 1};
  const backPose = {x: '-6%', y: '4%', rotate: -8, scale: .94};
  let front = cards.find(card => card.dataset.position === 'front');
  let visible = false;
  let ready = false;
  let timer;
  let sequence;
  const allowed = () => ready && visible && !document.hidden && !still;
  const setPose = (card, pose) => {
    card.style.transform = `translateX(${pose.x}) translateY(${pose.y}) rotate(${pose.rotate}deg) scale(${pose.scale})`;
  };
  const settle = () => {
    cards.forEach(card => {
      const isFront = card === front;
      card.dataset.position = isFront ? 'front' : 'back';
      card.style.zIndex = isFront ? '2' : '1';
      setPose(card, isFront ? frontPose : backPose);
    });
    stack.dataset.front = front.dataset.poster;
  };
  const schedule = () => {
    clearTimeout(timer);
    if (allowed() && !sequence) timer = setTimeout(() => exchange(), 6200);
  };
  const exchange = (manual = false) => {
    if (!ready || document.hidden || sequence || (!manual && !allowed())) return;
    clearTimeout(timer);
    const outgoing = front;
    const incoming = cards.find(card => card !== front);
    if (preference.matches || still) {
      front = incoming;
      settle();
      schedule();
      return;
    }
    stack.dataset.swapping = 'true';
    sequence = window.anime.createTimeline({
      autoplay: false,
      onComplete: () => {
        front = incoming;
        sequence = null;
        settle();
        delete stack.dataset.swapping;
        schedule();
      },
    });
    sequence
      .add(outgoing, {x: '-58%', y: '-8%', rotate: -15, scale: 1.02, duration: 220, ease: 'outQuart'}, 0)
      .add(incoming, {x: '3%', y: '-2%', rotate: 8, scale: 1.02, duration: 240, ease: 'outQuart'}, 40)
      .call(() => { outgoing.style.zIndex = '1'; incoming.style.zIndex = '2'; }, 210)
      .add(incoming, {...frontPose, duration: 280, ease: 'outExpo'}, 220)
      .add(outgoing, {...backPose, duration: 310, ease: 'outExpo'}, 220);
    sequence.resume();
  };
  const sync = () => {
    clearTimeout(timer);
    if (preference.matches || still) {
      sequence?.cancel();
      sequence = null;
      delete stack.dataset.swapping;
      settle();
      schedule();
    } else if (sequence) {
      if (allowed()) sequence.resume();
      else sequence.pause();
    } else schedule();
  };
  stack.addEventListener('click', () => exchange(true));
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, {threshold: .4}).observe(stack);
  document.addEventListener('visibilitychange', sync);
  preference.addEventListener('change', sync);
  addEventListener('pagehide', () => { clearTimeout(timer); sequence?.pause(); });
  addEventListener('pageshow', sync);
  settle();
  sync();
  const frontImg = front.querySelector('img');
  const backImg = cards.find(card => card !== front)?.querySelector('img');
  const warmBack = () => {
    if (!backImg) return Promise.resolve();
    backImg.loading = 'eager';
    return backImg.decode().catch(() => {});
  };
  frontImg.decode().catch(() => {}).then(warmBack).then(() => { ready = true; sync(); });
})();
