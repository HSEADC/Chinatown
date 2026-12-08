/** Mount the decorative loop. Until it can actually play, the image is visible. */
export function mountThicketWall(wall) {
  const video = wall.querySelector('video');
  if (!video) return () => {};

  const doc = wall.ownerDocument;
  const win = doc.defaultView;
  const motion = win.matchMedia('(prefers-reduced-motion: reduce)');
  const connection = win.navigator.connection;
  const header = doc.querySelector('.S_SiteHeader');
  const sources = [
    { src: video.dataset.webm, type: 'video/webm; codecs="vp9"' },
    { src: video.dataset.mp4, type: 'video/mp4' },
  ].filter(({ src, type }) => src && video.canPlayType(type));

  let inView = false;
  let sourceIndex = 0;
  let loadedIndex = -1;
  let generation = 0;
  let playPending = false;
  let blocked = false;
  let failed = sources.length === 0;
  let suspended = false;
  let destroyed = false;

  // Set the property too: some mobile browsers only use the live muted value.
  video.muted = true;
  video.defaultMuted = true;

  const staticOnly = () => motion.matches || connection?.saveData === true;
  const canRun = () => !destroyed && !suspended && inView && !doc.hidden && !staticOnly() && !blocked && !failed;
  const setState = (state) => { wall.dataset.state = state; };

  function pause() {
    generation += 1;
    playPending = false;
    video.pause();
  }

  function releaseSource() {
    pause();
    if (video.hasAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
    loadedIndex = -1;
  }

  function nextSource() {
    releaseSource();
    sourceIndex += 1;
    failed = sourceIndex >= sources.length;
    setState(failed ? 'error' : 'poster');
    sync();
  }

  function play() {
    if (playPending || !video.paused) return;
    const attempt = ++generation;
    playPending = true;

    Promise.resolve().then(() => {
      if (attempt !== generation || !canRun()) return;
      return video.play();
    }).then(() => {
      if (attempt !== generation) return;
      playPending = false;
      if (!canRun()) { pause(); return; }
      if (!video.paused) setState('playing');
    }).catch((error) => {
      if (attempt !== generation) return;
      playPending = false;
      if (!canRun()) return;
      if (error.name === 'NotSupportedError') { nextSource(); return; }
      // AbortError follows pause/load. A denied autoplay must never hide the
      // poster or trigger speculative loading of the other format.
      if (error.name === 'AbortError') return;
      blocked = true;
      releaseSource();
      setState('blocked');
    });
  }

  function sync() {
    if (destroyed) return;
    if (staticOnly() || blocked || failed) {
      releaseSource();
      setState(blocked ? 'blocked' : failed ? 'error' : 'poster');
      return;
    }
    if (!canRun()) {
      pause();
      if (wall.dataset.state === 'playing') setState('paused');
      return;
    }
    if (loadedIndex !== sourceIndex) {
      loadedIndex = sourceIndex;
      setState('loading');
      video.preload = 'auto';
      // Only one src is ever assigned. MP4 is loaded only if WebM is unsupported
      // or fails, never as a second preloaded <source>.
      video.src = sources[sourceIndex].src;
      video.load();
    }
    play();
  }

  function onError() {
    if (loadedIndex >= 0 && video.error) nextSource();
  }

  function onPlaying() {
    if (canRun()) setState('playing');
    else pause();
  }

  function measureHeader() {
    if (header) doc.documentElement.style.setProperty('--header-height', `${header.getBoundingClientRect().height}px`);
  }

  function measureVisibility() {
    const rect = wall.getBoundingClientRect();
    inView = rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < win.innerHeight && rect.right > 0 && rect.left < win.innerWidth;
    sync();
  }

  function onPageHide() { suspended = true; pause(); }
  function onPageShow() { suspended = false; sync(); }

  const intersection = win.IntersectionObserver ? new win.IntersectionObserver((entries) => {
    inView = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio > 0);
    sync();
  }, { threshold: 0 }) : null;
  const resize = win.ResizeObserver && header ? new win.ResizeObserver(measureHeader) : null;

  video.addEventListener('error', onError);
  video.addEventListener('playing', onPlaying);
  doc.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  connection?.addEventListener('change', sync);
  win.addEventListener('pagehide', onPageHide);
  win.addEventListener('pageshow', onPageShow);
  win.addEventListener('resize', measureHeader);
  measureHeader();
  resize?.observe(header);

  if (intersection) intersection.observe(wall);
  else {
    win.addEventListener('scroll', measureVisibility, { passive: true });
    win.addEventListener('resize', measureVisibility);
    measureVisibility();
  }

  return () => {
    destroyed = true;
    releaseSource();
    setState('poster');
    intersection?.disconnect();
    resize?.disconnect();
    video.removeEventListener('error', onError);
    video.removeEventListener('playing', onPlaying);
    doc.removeEventListener('visibilitychange', sync);
    motion.removeEventListener('change', sync);
    connection?.removeEventListener('change', sync);
    win.removeEventListener('pagehide', onPageHide);
    win.removeEventListener('pageshow', onPageShow);
    win.removeEventListener('resize', measureHeader);
    win.removeEventListener('scroll', measureVisibility);
    win.removeEventListener('resize', measureVisibility);
  };
}
