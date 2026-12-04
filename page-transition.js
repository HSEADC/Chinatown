import './page-transition.css';

const storageKey = 'cvetuli:page-transition';
const view = document.documentElement;
const clips = [
  '.articles-layout .story-card', '.articles-archive > h2', '.friends-gallery > li',
].join(', ');

function routeKey(url) {
  return url.origin + url.pathname.replace(/\/index\.html$/, '/');
}

function isOnScreen(rect, width, height) {
  return rect.right > 0 && rect.left < width && rect.bottom > 0 && rect.top < height;
}

function measurePieces(phase) {
  const width = view.clientWidth;
  const height = innerHeight;
  const groups = { header: [], up: [], right: [], down: [] };
  const outside = [];
  const shadow = 12;

  function collect(element, direction, bounds) {
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const visible = bounds?.(rect, style) || rect;
    if (!isOnScreen(visible, width, height)) {
      outside.push(element);
      return;
    }

    // Let departing banners reveal their full width through the stationary carousel viewport.
    const wholeBanner = phase === 'out' && element.classList.contains('feature-card');
    const clipRight = wholeBanner ? -shadow : rect.right - width;
    const clipLeft = wholeBanner ? -shadow : -rect.left;
    groups[direction].push({
      element, visible, wholeBanner, translate: style.translate,
      transform: style.transform === 'none' ? 'translate(0)' : style.transform,
      clip: [-rect.top, clipRight, rect.bottom - height, clipLeft].map((edge) => `${edge}px`).join(' '),
    });
  }

  const stage = document.querySelector('.review-stage');
  const main = document.querySelector('main');
  const home = main.matches('.home-layout');
  const reviewEntrance = phase === 'in' && stage;
  const lists = main.matches('.articles-layout, .friends-layout');
  const paper = document.createElement('div');
  paper.className = 'page-transition-paper';
  paper.setAttribute('aria-hidden', 'true');
  if (reviewEntrance) paper.classList.add('page-transition-paper--review');
  if (!stage || reviewEntrance) {
    document.body.prepend(paper);
    collect(paper, 'down');
  }

  collect(document.querySelector('.site-header'), 'header');
  collect(document.querySelector('.site-footer'), 'down');
  collect(document.querySelector('.skip-link:focus'), 'up');

  if (stage) {
    collect(document.querySelector('.review-heading'), 'up');
    collect(document.querySelector('.review-sheet'), 'right');
    collect(stage, 'down', (rect, style) => {
      const right = style.position === 'sticky' ? rect.right : width;
      stage.style.setProperty('--page-portrait-paper', `0 ${rect.right - right}px 0 ${rect.left}px`);
      return { top: rect.top, bottom: rect.bottom, left: 0, right };
    });
  } else if (home) {
    for (const card of main.querySelectorAll('.home-feature__track > .feature-card')) collect(card, 'right');
    for (const section of main.querySelectorAll('.home-feature__controls, :scope > section:not(.home-feature), :scope > .paper-clay')) {
      collect(section, 'down');
    }
  } else if (lists) {
    collect(main.querySelector(':scope > .paper-clay'), 'down');
    for (const card of main.querySelectorAll(clips)) collect(card, 'right');
  } else {
    collect(main, 'down');
  }

  for (const element of outside) element.dataset.pageOffscreen = '';
  for (const [group, pieces] of Object.entries(groups)) {
    if (!pieces.length) continue;
    const direction = group === 'header' ? 'up' : group;
    // All layers in a group travel far enough to clear the viewport.
    const edges = pieces.map(({ visible, wholeBanner }) => direction === 'up' ? Math.min(height, visible.bottom)
      : direction === 'right' ? width - (wholeBanner ? visible.left : Math.max(0, visible.left))
      : height - Math.max(0, visible.top));
    const distance = Math.ceil(Math.max(...edges) + shadow);
    const travel = direction === 'right' ? `${distance}px, 0` : `0, ${direction === 'up' ? -distance : distance}px`;
    for (const { element, clip, transform, translate } of pieces) {
      element.style.setProperty('--page-viewport-clip', clip);
      element.style.setProperty('--page-resting-transform', transform);
      element.style.setProperty('--page-travel', `translate(${travel})`);
      // Hover and scroll may have been moving an element when the link was activated.
      element.style.setProperty('--page-resting-translate', translate);
      delete element.dataset.cardArrival;
      element.dataset.pagePiece = direction;
    }
  }

  const pieces = Object.values(groups).flat().map(({ element }) => element);
  return {
    pieces,
    restore() {
      paper.remove();
      stage?.style.removeProperty('--page-portrait-paper');
      for (const element of outside) delete element.dataset.pageOffscreen;
      for (const element of pieces) {
        delete element.dataset.pagePiece;
        for (const property of ['--page-viewport-clip', '--page-resting-transform', '--page-resting-translate', '--page-travel']) {
          element.style.removeProperty(property);
        }
      }
    },
  };
}

function prefetchPage(destination) {
  // Prefetch only the chosen HTML, using the browser's navigation-prefetch cache.
  if (!HTMLScriptElement.supports?.('speculationrules') || navigator.connection?.saveData) return;
  const url = new URL(destination);
  url.hash = '';
  const hint = document.createElement('script');
  hint.type = 'speculationrules';
  hint.textContent = JSON.stringify({ prefetch: [{ urls: [url.href] }] });
  document.head.append(hint);
  return hint;
}

export function mountPageTransition(motion) {
  const routes = document.querySelector('meta[name="page-transition-routes"]');
  if (!routes) return;
  const targets = new Set(routes.content.split(' ').map((path) => routeKey(new URL(path, location.href))));
  const homeRoute = routeKey(new URL(document.querySelector('.site-name').href));
  const nav = window.navigation;
  let phase;
  let departingFocus;

  function clear({ keepMarker = false, focus = false } = {}) {
    const current = phase;
    const wasTransitioning = Boolean(view.dataset.pageTransition);
    phase = undefined;
    delete view.dataset.pageDestination;

    if (current) {
      current.events.abort();
      clearTimeout(current.timeout);
      current.layout?.restore();
      current.hint?.remove();
      document.body.inert = false;
      for (const animation of current.paused ?? []) animation.play();
      if (current.destination && !keepMarker) {
        try { sessionStorage.removeItem(storageKey); } catch { /* Storage is optional. */ }
      }
    }

    // The old document can still paint after pagehide. Keep it covered until a history restore.
    if (keepMarker) return;
    delete view.dataset.pageTransition;
    if (focus && current?.focus?.isConnected) current.focus.focus({ preventScroll: true });
    if (wasTransitioning) document.dispatchEvent(new Event('page-transition-end'));
  }

  function run(direction, options, done) {
    const events = new AbortController();
    const { signal } = events;
    const paused = document.querySelector('.home-feature__track')?.getAnimations().filter(
      (animation) => animation.playState === 'running',
    ) ?? [];
    for (const animation of paused) animation.pause();
    const layout = measurePieces(direction);
    phase = { ...options, direction, events, layout, paused, focus: document.activeElement };
    const current = phase;
    const animationName = direction === 'out' ? 'page-paper-away' : 'page-paper-back';
    let started = false;
    addEventListener('wheel', (event) => {
      if (event.cancelable) event.preventDefault();
    }, { passive: false, signal });

    function finish() {
      if (phase !== current || current.finished) return;
      current.finished = true;
      clearTimeout(current.timeout);
      performance.mark(`page-transition:${direction}-end`);
      done();
    }

    for (const element of layout.pieces) {
      element.addEventListener('animationstart', (event) => {
        if (started || event.target !== element || event.animationName !== animationName) return;
        started = true;
        performance.mark(`page-transition:${direction}-start`);
      }, { signal });
    }

    if (options.toHome) view.dataset.pageDestination = 'home';
    view.dataset.pageTransition = direction;
    document.body.inert = true;
    const animations = layout.pieces.flatMap((element) => element.getAnimations())
      .filter((animation) => animation.animationName === animationName);
    if (!animations.length) { finish(); return; }
    // Both sequences keep the transition active until the last moving layer finishes.
    const endTime = Math.max(...animations.map((animation) => animation.effect.getComputedTiming().endTime));
    current.timeout = setTimeout(finish, endTime + 100);
    Promise.allSettled(animations.map((animation) => animation.finished)).then(finish);
  }

  if (view.dataset.pageTransition === 'pending') {
    view.dataset.pageTransition = 'ready';
    requestAnimationFrame(() => {
      if (view.dataset.pageTransition !== 'ready') return;
      if (motion.matches || document.hidden) { clear(); return; }
      // The target may be in a disclosure opened by the destination's own script.
      if (location.hash) {
        const target = document.querySelector(':target');
        target?.scrollIntoView();
      }
      run('in', {}, () => clear({ focus: Boolean(location.hash) }));
    });
  }

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey
      || event.shiftKey || event.altKey || motion.matches || document.hidden) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.hasAttribute('download') || link.relList.contains('external')
      || (link.target && link.target.toLowerCase() !== '_self')) return;
    const destination = new URL(link.href);
    const here = new URL(location.href);
    const destinationRoute = routeKey(destination);
    if (!targets.has(destinationRoute) || destination.username || destination.password
      || (destinationRoute === routeKey(here) && destination.search === here.search)) return;
    if (phase) { event.preventDefault(); return; }

    let storage;
    try { storage = sessionStorage; } catch { return; }
    event.preventDefault();
    performance.mark('page-transition:click', { startTime: event.timeStamp });
    const hint = prefetchPage(destination);
    run('out', { destination: destination.href, hint, toHome: destinationRoute === homeRoute }, () => {
      view.dataset.pageTransition = 'wait';
      try {
        storage.setItem(storageKey, JSON.stringify({
          destination: destination.href,
          expires: Date.now() + 45000,
        }));
      } catch { /* Continue with a regular arrival if the marker cannot be stored. */ }
      phase.timeout = setTimeout(() => clear({ focus: true }), 20000);
      location.assign(destination.href);
    });
  });

  function interrupt() {
    if (view.dataset.pageTransition === 'wait') window.stop();
    clear({ focus: true });
  }

  addEventListener('keydown', (event) => {
    if (view.dataset.pageTransition === 'ready' && event.key === 'Tab') {
      clear();
    } else if (phase && event.key === 'Escape') {
      interrupt();
    } else if (phase?.direction === 'in' && event.key === 'Tab') {
      clear({ focus: true });
    } else if (phase?.direction === 'out' && event.key === 'Tab') {
      event.preventDefault();
    }
  }, { capture: true });
  motion.addEventListener('change', () => {
    if (!motion.matches) return;
    const destination = view.dataset.pageTransition === 'out' ? phase?.destination : undefined;
    clear({ focus: true });
    if (destination) location.assign(destination);
  });
  nav?.addEventListener('navigateerror', () => { if (phase) clear({ focus: true }); });
  nav?.addEventListener('navigate', (event) => {
    const current = phase;
    if (!current) return;
    if (event.destination.url !== current.destination) { clear(); return; }
    event.signal.addEventListener('abort', () => {
      if (phase === current) clear({ focus: true });
    }, { once: true, signal: current.events.signal });
  });
  addEventListener('pagehide', (event) => {
    const keepMarker = view.dataset.pageTransition === 'wait';
    departingFocus = event.persisted && keepMarker ? phase?.focus : undefined;
    clear({ keepMarker });
  });
  addEventListener('pageshow', (event) => {
    // Keep the browser's restored view in place. Restore focus lost to the outgoing inert layer.
    if (event.persisted && view.dataset.pageTransition === 'wait') clear();
    if (event.persisted && document.activeElement === document.body && departingFocus?.isConnected) {
      departingFocus.focus({ preventScroll: true });
    }
    departingFocus = undefined;
  });
}
