/* Local composition study. All motion uses the bundled Anime.js v4. */
(() => {
  const {animate, stagger} = window.anime;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const still = new URLSearchParams(location.search).has('still');
  const finePointer = matchMedia('(hover:hover) and (pointer:fine)');
  const running = new Set();
  const motion = (target, options) => {
    if (preference.matches || still) return null;
    const animation = animate(target, options);
    running.add(animation);
    animation.then(() => running.delete(animation));
    return animation;
  };
  const stopMotion = (animation, restore = false) => {
    if (!animation) return;
    if (restore) animation.revert();
    else animation.cancel();
    running.delete(animation);
  };
  let entrance = [];
  const intro = () => {
    entrance.forEach(a => stopMotion(a, true));
    entrance = [];
    if (preference.matches || still) return;
    const greetingAngle = document.querySelector('.greeting-art') ? -3 : document.body.dataset.direction === 'collage' ? -8 : document.body.dataset.direction === 'portal' ? -4 : -6;
    entrance.push(motion('.greeting', {opacity:[0,1],y:[42,0],scale:[.86,1],rotate:[-12,greetingAngle],duration:950,ease:'outExpo'}));
    entrance.push(motion('.name-line [data-intro]', {opacity:[0,1],y:[65,0],delay:stagger(160,{start:500}),duration:850,ease:'outExpo'}));
    entrance.push(motion('.hero-poster', {opacity:[0,1],y:[35,0],delay:850,duration:850,ease:'outExpo'}));
    entrance.push(motion('.flora-front', {opacity:[0,1],y:[18,0],scale:[.96,1],rotate:[12,16],delay:900,duration:1300,ease:'outCubic'}));
    entrance.push(motion('.hero-bottom', {opacity:[0,1],y:[15,0],delay:1000,duration:650,ease:'outCubic'}));
  };
  const variants = new Set(['volume','collage','portal']);
  const select = (variant, scroll = true) => {
    if (!variants.has(variant)) return;
    entrance.forEach(a => stopMotion(a, true));
    document.body.dataset.direction = variant;
    const currentParams = new URLSearchParams(location.search);
    if (currentParams.has('direction')) {
      const nextURL = new URL(location.href);
      nextURL.searchParams.set('direction', variant);
      history.replaceState(null, '', nextURL);
    }
    if (scroll) window.scrollTo(0, 0);
    intro();
  };
  const requested = new URLSearchParams(location.search).get('direction');
  select(variants.has(requested) ? requested : 'volume',false);

  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    motion(entry.target,{opacity:[0,1],y:[20,0],duration:850,ease:'outCubic'});
    observer.unobserve(entry.target);
  }),{threshold:.12});
  document.querySelectorAll('[data-reveal],.inside-heading>p,.poster-heading>p,.start-bottom,.screen-caption').forEach(el => observer.observe(el));

  // Drift lives on inner artwork layers, independent of entrance and hover.
  // Off-screen and background artwork pauses at its current position.
  const ambientSpecs = [
    ['.greeting-art',{y:[0,-3],rotate:[0,.2],duration:5200}],
    ['.poster-drift',{y:[0,-5],rotate:[0,.65],duration:4600}],
    ['.me-label',{y:[0,-2],rotate:[-7,-6.6],duration:5600}],
    ['.flora-back img',{y:[0,-3],rotate:[0,.35],duration:6500}],
    ['.flora-front img',{y:[0,-3],rotate:[0,-.5],duration:5900}],
    ['.voice-art:not(.has-voice-mascot) img',{y:[0,-3],rotate:[9,9.5],duration:5400}],
    ['.gallery-flora-left img',{y:[0,-3],rotate:[0,.5],duration:6200}],
    ['.gallery-flora-right img',{y:[0,-3],rotate:[0,-.5],duration:6700}],
    ['.start-flora',{y:[0,-3],rotate:[-30,-30.4],duration:6600}],
  ];
  const ambientItems = new Map();
  for(const [selector,options] of ambientSpecs) {
    document.querySelectorAll(selector).forEach(element=>ambientItems.set(element,{options,visible:false,animation:null}));
  }
  const syncAmbient = () => {
    for(const [element,state] of ambientItems) {
      if(preference.matches || still) {
        state.animation?.revert();
        state.animation=null;
      } else if(state.visible && !document.hidden) {
        if(!state.animation) state.animation=animate(element,{...state.options,loop:true,alternate:true,ease:'inOutSine',autoplay:false});
        state.animation.resume();
      } else state.animation?.pause();
    }
  };
  const ambientObserver = new IntersectionObserver(entries=>{
    entries.forEach(entry=>{const state=ambientItems.get(entry.target);if(state)state.visible=entry.isIntersecting;});
    syncAmbient();
  },{threshold:.04});
  ambientItems.forEach((_,element)=>ambientObserver.observe(element));
  document.addEventListener('visibilitychange',syncAmbient);
  preference.addEventListener('change',syncAmbient);

  // A large, feathered three-lobed mask reveals complete iris cutouts.
  // Pointer following and continuous shape changes both use Anime.js v4.
  const hero = document.querySelector('.hero');
  const etching = document.querySelector('.etching');
  const etchFeather = document.querySelector('#etch-feather');
  const maskShape = document.querySelector('.etch-mask-shape');
  const brush = {x:0,y:0,rx:284,ry:196,angle:0,phase:0};
  const brushSize = bounds => ({
    rx:Math.min(345,Math.max(230,bounds.width*.213)),
    ry:Math.min(253,Math.max(178,bounds.height*.267)),
  });
  let inkMove, inkFade, inkMorph, idle;
  let inkActive = false;
  let previousPointer;
  const paintMask = () => {
    const points = [];
    const turn = brush.angle * Math.PI / 180;
    for (let i=0; i<12; i++) {
      const theta = i * Math.PI / 6;
      const r = 1 + .18*Math.sin(3*theta+brush.phase) + .07*Math.cos(5*theta-brush.phase*.65);
      const x = Math.cos(theta)*brush.rx*r;
      const y = Math.sin(theta)*brush.ry*r;
      points.push({x:brush.x+x*Math.cos(turn)-y*Math.sin(turn),y:brush.y+x*Math.sin(turn)+y*Math.cos(turn)});
    }
    const point = i => points[(i+points.length)%points.length];
    const xy = p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    let d = `M${xy(point(0))}`;
    for (let i=0; i<points.length; i++) {
      const a=point(i-1), b=point(i), c=point(i+1), e=point(i+2);
      d+=`C${xy({x:b.x+(c.x-a.x)/6,y:b.y+(c.y-a.y)/6})} ${xy({x:c.x-(e.x-b.x)/6,y:c.y-(e.y-b.y)/6})} ${xy(c)}`;
    }
    maskShape.setAttribute('d',d+'Z');
    if (etchFeather) {
      const pad = 64;
      const rxBound = brush.rx * 1.45 + pad;
      const ryBound = brush.ry * 1.45 + pad;
      etchFeather.setAttribute('x', (brush.x - rxBound).toFixed(0));
      etchFeather.setAttribute('y', (brush.y - ryBound).toFixed(0));
      etchFeather.setAttribute('width', (rxBound * 2).toFixed(0));
      etchFeather.setAttribute('height', (ryBound * 2).toFixed(0));
    }
  };
  const hideInk = (immediate = false) => {
    clearTimeout(idle);
    stopMotion(inkMove);
    stopMotion(inkMorph);
    stopMotion(inkFade);
    inkMorph = null;
    inkActive = false;
    previousPointer = undefined;
    if(immediate || preference.matches || still) etching.style.opacity='0';
    else inkFade=motion(etching,{opacity:0,duration:1000,ease:'outCubic'});
  };
  const hoverSurface = document.querySelector('.hero-frame');
  hoverSurface.addEventListener('pointermove',event => {
    if(preference.matches || still || !finePointer.matches) return;
    const bounds=hero.getBoundingClientRect();
    const x=event.clientX-bounds.left, y=event.clientY-bounds.top;
    if(x<0 || y<0 || x>bounds.width || y>bounds.height) { hideInk(); return; }
    const dx=previousPointer ? x-previousPointer.x : 0;
    const dy=previousPointer ? y-previousPointer.y : 0;
    const speed=Math.min(Math.hypot(dx,dy),80);
    const entering = !inkActive;
    const size = brushSize(bounds);
    if(entering) {
      brush.x=x; brush.y=y;
      brush.rx=size.rx;
      brush.ry=size.ry;
      paintMask();
    }
    inkActive=true;
    previousPointer={x,y};
    stopMotion(inkMove);
    clearTimeout(idle);
    inkMove=motion(brush,{x,y,angle:Math.max(-28,Math.min(28,dx*.35+dy*.15)),rx:size.rx+speed*.3,ry:size.ry-speed*.1,duration:520,ease:'outCubic',onUpdate:paintMask});
    if(!inkMorph) inkMorph=motion(brush,{phase:brush.phase+Math.PI*2,duration:6800,loop:true,ease:'linear',onUpdate:paintMask});
    if(entering) {
      stopMotion(inkFade);
      inkFade=motion(etching,{opacity:1,duration:700,ease:'outCubic'});
    }
    idle=setTimeout(()=>hideInk(),1700);
  },{passive:true});
  hoverSurface.addEventListener('pointerleave',()=>hideInk());
  finePointer.addEventListener('change',()=>hideInk(true));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hideInk(true);});

  // Smooth, interruptible Anime.js v4 scrolling for all in-page anchors.
  let scrollAnimation;
  const cancelScroll = () => {
    if (!scrollAnimation) return;
    scrollAnimation.cancel();
    scrollAnimation = undefined;
    running.delete(scrollAnimation);
  };
  const navKeys = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);
  addEventListener('wheel', cancelScroll, { passive: true });
  addEventListener('touchstart', cancelScroll, { passive: true });
  addEventListener('pointerdown', event => {
    if (!event.target.closest('a[href^="#"]')) cancelScroll();
  }, { passive: true });
  addEventListener('keydown', event => {
    if (navKeys.has(event.key)) cancelScroll();
  });

  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', event => {
      const href = link.getAttribute('href');
      if (!href || href === '#') return;
      const targetEl = href === '#top' ? document.body : document.querySelector(href);
      if (!targetEl) return;
      event.preventDefault();
      if (event.detail > 0) link.blur();
      cancelScroll();
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const scrollPad = href === '#top' ? 0 : (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0);
      const rawTargetY = href === '#top' ? 0 : targetEl.getBoundingClientRect().top + window.scrollY - scrollPad;
      const targetY = Math.max(0, Math.min(maxScroll, rawTargetY));
      const startY = window.scrollY;
      if (location.hash !== href) history.replaceState(null, '', href);
      if (preference.matches || still || Math.abs(targetY - startY) < 2) {
        window.scrollTo(0, targetY);
        window.dispatchEvent(new Event('scroll'));
        return;
      }
      const proxy = { y: startY };
      const duration = Math.max(480, Math.min(880, Math.abs(targetY - startY) * 0.42));
      scrollAnimation = animate(proxy, {
        y: targetY,
        duration,
        ease: 'outQuart',
        onUpdate: () => window.scrollTo(0, proxy.y),
        onComplete: () => {
          scrollAnimation = undefined;
          window.dispatchEvent(new Event('scroll'));
        },
      });
    });
  });

  // Button and navigation reactions are owned by action-motion.js.
  document.querySelectorAll('.poster-wall figure img').forEach(art=>{
    let active;
    art.addEventListener('pointerenter',()=>{if(!finePointer.matches)return;stopMotion(active);active=motion(art,{scale:1.018,duration:450,ease:'outCubic'});});
    art.addEventListener('pointerleave',()=>{stopMotion(active);active=motion(art,{scale:1,duration:500,ease:'outCubic'});});
  });
  preference.addEventListener('change',()=>{
    cancelScroll();
    running.forEach(animation=>animation.revert());running.clear();
    entrance.forEach(animation=>animation?.revert());
    hideInk(true);
    document.querySelectorAll('[data-reveal], [data-intro]').forEach(el=>{el.style.opacity='';});
  });
  document.documentElement.dataset.ready='true';
})();

/* Silent retry for transient image load failures without changing visual state. */
(() => {
  const MAX_RETRIES = 3;
  const retryTimers = new WeakMap();
  const scheduleRetry = img => {
    if (!(img instanceof HTMLImageElement) || !img.isConnected) return;
    const raw = img.getAttribute('src');
    if (!raw || raw.startsWith('data:')) return;
    const attempt = Number(img.dataset.retryCount || 0) + 1;
    if (attempt > MAX_RETRIES) return;
    img.dataset.retryCount = String(attempt);
    const baseSrc = (img.hasAttribute('data-motion-src') ? raw : (img.dataset.origSrc || raw)).replace(/([?&])r=\d+$/, '');
    if (!img.hasAttribute('data-motion-src') && !img.dataset.origSrc) img.dataset.origSrc = baseSrc;
    clearTimeout(retryTimers.get(img));
    retryTimers.set(img, setTimeout(() => {
      if (!img.isConnected || (img.complete && img.naturalWidth > 0)) return;
      const sep = baseSrc.includes('?') ? '&' : '?';
      img.src = `${baseSrc}${sep}r=${attempt}`;
    }, 700 * attempt));
  };
  document.addEventListener('error', event => {
    if (event.target instanceof HTMLImageElement) scheduleRetry(event.target);
  }, true);
  const recoverBroken = () => {
    document.querySelectorAll('img').forEach(img => {
      if (img.loading !== 'lazy' && img.complete && img.naturalWidth === 0) scheduleRetry(img);
    });
  };
  addEventListener('online', recoverBroken);
  addEventListener('pageshow', recoverBroken);
})();
