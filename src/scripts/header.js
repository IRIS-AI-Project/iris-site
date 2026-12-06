/* One header, two reversible transitions; neither changes the page flow. */
(() => {
  const header = document.querySelector('.header');
  const applyDownloadConfig = () => {
    const config = window.IRIS_SITE_CONFIG || {};
    const rawUrl = typeof config.downloadUrl === 'string' ? config.downloadUrl.trim() : '';
    if (!rawUrl) return;
    let parsedUrl;
    try {
      parsedUrl = new URL(rawUrl, location.href);
    } catch {
      return;
    }
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') return;
    const button = header.querySelector('.header-download');
    if (!button) return;
    const releaseLabel = typeof config.releaseLabel === 'string' ? config.releaseLabel.trim() : '';
    const link = document.createElement('a');
    link.className = 'header-download is-ready';
    link.href = parsedUrl.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', `Скачать Iris для Windows${releaseLabel ? ` ${releaseLabel}` : ''}`);
    link.title = releaseLabel ? `Скачать Iris ${releaseLabel} для Windows` : 'Скачать установщик Iris для Windows';
    const icon = button.querySelector(':scope > svg');
    const label = button.querySelector('.download-label');
    if (icon) link.append(icon);
    if (label) link.append(label);
    if (releaseLabel) {
      const version = document.createElement('span');
      version.className = 'download-version';
      version.textContent = releaseLabel;
      link.append(version);
    }
    button.replaceWith(link);
  };
  applyDownloadConfig();
  const footer = document.querySelector('.site-footer');
  const socket = footer?.querySelector('.footer-nav-socket');
  const links = [...header.querySelectorAll('nav a')];
  const navTargets = links
    .map(link => {
      const href = link.getAttribute('href');
      const target = href && href.startsWith('#') ? document.querySelector(href) : null;
      return target ? { link, target } : null;
    })
    .filter(Boolean);
  const secondary = [...header.querySelectorAll('.brand, .header-actions')];
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const still = new URLSearchParams(location.search).has('still');
  const state = {progress: 0};
  const docking = {progress: 0};
  // Scrubbing ties the entire journey to the actual distance from the footer.
  const dockMotion = window.anime.animate(docking, {
    progress: [0, 1], duration: 1000, ease: 'inOutSine', autoplay: false,
  });
  let compact = false;
  let animation;
  let scheduled = false;
  let lastProgress = -1;
  let lastDockProgress = -1;
  let cachedHeaderRadius = 0;
  let cachedFooterRadius = 42;
  let activeNavLink = undefined;
  const updateActiveNav = () => {
    const scrollPad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 110;
    const probeOffset = Math.max(scrollPad + 40, Math.min(innerHeight * 0.34, 280));
    const atBottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 48;
    let nextActive = null;
    if (atBottom || header.dataset.footerState === 'attached') {
      nextActive = navTargets[navTargets.length - 1]?.link || null;
    } else {
      for (const { link, target } of navTargets) {
        if (target.getBoundingClientRect().top <= probeOffset) nextActive = link;
      }
    }
    if (nextActive === activeNavLink) return;
    activeNavLink = nextActive;
    links.forEach(link => {
      if (link === nextActive) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    header.dispatchEvent(new CustomEvent('iris:nav-active', { detail: { activeLink: nextActive } }));
  };
  const measureRadii = () => {
    const wasDocking = header.getAttribute('data-footer-docking');
    if (wasDocking) header.removeAttribute('data-footer-docking');
    cachedHeaderRadius = parseFloat(getComputedStyle(header).borderTopRightRadius) || 0;
    if (footer?.parentElement) {
      cachedFooterRadius = parseFloat(getComputedStyle(footer.parentElement).getPropertyValue('--footer-radius')) || 42;
    }
    if (wasDocking) header.setAttribute('data-footer-docking', wasDocking);
  };
  const mix = (a, b, progress) => a + (b - a) * progress;
  const shareDockProgress = progress => {
    if (!footer) return;
    if (Math.abs(progress - lastDockProgress) <= 0.0005) return;
    lastDockProgress = progress;
    footer.style.setProperty('--footer-join', progress);
    footer.dispatchEvent(new CustomEvent('iris:footer-dock', { detail: { progress } }));
  };
  const clearDock = () => {
    header.removeAttribute('data-footer-docking');
    secondary.forEach(element => { element.inert = false; });
    if (header.dataset.footerState !== 'floating') header.dataset.footerState = 'floating';
    header.style.setProperty('--dock-blend', '0');
    header.style.setProperty('--dock-progress', '0');
    header.style.removeProperty('--dock-left');
    header.style.removeProperty('--dock-top');
    header.style.removeProperty('--dock-width');
    header.style.removeProperty('--dock-height');
    header.style.removeProperty('--dock-radius');
    header.style.removeProperty('--dock-actions-opacity');
    links.forEach(link => {
      link.style.removeProperty('--dock-link-left');
      link.style.removeProperty('--dock-link-top');
      link.style.removeProperty('--dock-link-width');
      link.style.removeProperty('--dock-link-height');
    });
    dockMotion.seek(0);
    shareDockProgress(0);
  };
  const paint = () => {
    const progressFixed = Number(state.progress.toFixed(5));
    if (progressFixed !== lastProgress) {
      lastProgress = progressFixed;
      header.style.setProperty('--header-progress', progressFixed);
    }
    if (!socket) {
      updateActiveNav();
      return;
    }
    const wasDocked = header.hasAttribute('data-footer-docking');
    if (wasDocked) {
      header.removeAttribute('data-footer-docking');
      secondary.forEach(element => { element.inert = false; });
    }
    const bounds = footer.getBoundingClientRect();
    const base = header.getBoundingClientRect();
    const lockAt = Math.max(base.bottom + 60, innerHeight - bounds.height + 32);
    const raw = Math.max(0, Math.min(1, (lockAt + 240 - bounds.top) / 240));
    if (!raw) {
      clearDock();
      updateActiveNav();
      return;
    }
    dockMotion.seek(raw * 1000);
    // Reduced motion keeps the same attachment point, with no spatial journey.
    const progress = preference.matches || still ? Number(raw >= 1) : docking.progress;
    if (!progress) {
      clearDock();
      updateActiveNav();
      return;
    }
    if (!wasDocked) {
      cachedHeaderRadius = parseFloat(getComputedStyle(header).borderTopRightRadius) || cachedHeaderRadius;
    }
    const target = socket.getBoundingClientRect();
    const navigationOnly = innerWidth <= 1100;
    const linkBounds = navigationOnly ? links.map(link => link.getBoundingClientRect()) : [];
    const values = {
      '--dock-progress': progress,
      '--dock-blend': Math.max(0, Math.min(1, (progress - .7) / .3)),
      '--dock-left': `${mix(base.left, target.left, progress)}px`,
      '--dock-top': `${mix(base.top, target.top, progress)}px`,
      '--dock-width': `${mix(base.width, target.width, progress)}px`,
      '--dock-height': `${mix(base.height, target.height, progress)}px`,
      '--dock-radius': `${mix(cachedHeaderRadius, cachedFooterRadius, progress)}px`,
      '--dock-actions-opacity': Math.max(0, 1 - progress * 3),
    };
    Object.entries(values).forEach(([key, value]) => header.style.setProperty(key, value));
    if (navigationOnly) {
      const stacked = innerWidth <= 700;
      links.forEach((link, index) => {
        const rect = linkBounds[index];
        const width = stacked ? target.width : target.width / links.length;
        const height = stacked ? target.height / links.length : target.height;
        const layout = {
          '--dock-link-left': mix(rect.left - base.left, stacked ? 0 : width * index, progress),
          '--dock-link-top': mix(rect.top - base.top, stacked ? height * index : 0, progress),
          '--dock-link-width': mix(rect.width, width, progress),
          '--dock-link-height': mix(rect.height, height, progress),
        };
        Object.entries(layout).forEach(([key, value]) => link.style.setProperty(key, `${value}px`));
      });
      secondary.forEach(element => { element.inert = progress > .05; });
    }
    header.dataset.footerDocking = navigationOnly ? 'navigation' : 'full';
    header.dataset.footerState = progress > .999 ? 'attached' : 'approaching';
    shareDockProgress(progress);
    updateActiveNav();
  };
  const sync = (immediate = false) => {
    const next = compact ? scrollY > 24 : scrollY > 80;
    if (next === compact && !immediate) { paint(); return; }
    compact = next;
    header.dataset.state = compact ? 'compact' : 'expanded';
    animation?.cancel();
    const progress = compact ? 1 : 0;
    if (immediate || preference.matches || still) {
      state.progress = progress;
      paint();
    } else {
      animation = window.anime.animate(state, {progress, duration: 650, ease: 'outCubic', onUpdate: paint});
    }
  };
  addEventListener('scroll', () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; sync(); });
  }, {passive: true});
  preference.addEventListener('change', () => sync(true));
  addEventListener('pageshow', () => { measureRadii(); sync(true); });
  addEventListener('resize', () => { measureRadii(); sync(true); });
  if (footer) new ResizeObserver(() => { measureRadii(); paint(); }).observe(footer);
  document.fonts.ready.then(() => { measureRadii(); sync(true); });
  measureRadii();
  sync(true);

  const github = header.querySelector('.header-github');
  const stars = github.querySelector('[data-github-stars]');
  const cacheKey = 'iris-landing-github-stars-v1';
  const validCount = count => Number.isSafeInteger(count) && count >= 0;
  const plural = new Intl.PluralRules('ru');
  const showStars = count => {
    stars.textContent = new Intl.NumberFormat('ru-RU').format(count);
    const word = {one: 'звезда', few: 'звезды', many: 'звёзд', other: 'звезды'}[plural.select(count)];
    github.setAttribute('aria-label', `Открыть проект на GitHub — ${count} ${word}`);
    github.title = `Уже ${count} ${word} на GitHub (букву K мы зачеркнули только временно)`;
  };
  let checkedAt = 0;
  let loading = false;
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey));
    if (cached && validCount(cached.count) && Date.now() - cached.at < 300000) showStars(cached.count);
  } catch { /* Storage is optional; the public API remains the source. */ }
  const refreshStars = async () => {
    if (loading || document.hidden || Date.now() - checkedAt < 300000) return;
    loading = true;
    checkedAt = Date.now();
    try {
      const response = await fetch('https://api.github.com/repos/IRIS-AI-Project/IRIS', {
        headers: {Accept: 'application/vnd.github+json'},
        credentials: 'omit',
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) throw new Error('GitHub is unavailable');
      const repository = await response.json();
      if (!validCount(repository.stargazers_count)) throw new Error('Invalid star count');
      showStars(repository.stargazers_count);
      try { localStorage.setItem(cacheKey, JSON.stringify({count: repository.stargazers_count, at: Date.now()})); } catch { /* Storage may be blocked. */ }
    } catch {
      if (stars.textContent === '—') github.title = 'Открыть проект на GitHub · число звёзд временно недоступно';
      else github.title = 'Открыть проект на GitHub · последнее полученное число звёзд';
    } finally {
      loading = false;
    }
  };
  refreshStars();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshStars(); });
  const refreshTimer = setInterval(refreshStars, 300000);
  addEventListener('pagehide', () => clearInterval(refreshTimer), {once: true});
})();
