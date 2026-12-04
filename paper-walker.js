const strideRatio = 38 / 160;

export function makePaperWalker(layer, motion) {
  const art = document.querySelector('#paper-walker-art');
  const quote = layer.parentElement.querySelector('.home-quote');
  const requested = new URLSearchParams(location.search).get('passer');
  const preview = requested === 'caterpillar';
  if (!art || !quote || !('IntersectionObserver' in window) || motion.matches
    || (requested && !preview) || (!preview && navigator.connection?.saveData)) return null;

  const illustrations = [...layer.parentElement.querySelectorAll('.home-feature__track, .home-friends, .home-editorial__cover')];
  let track;
  let visible = false;
  let used = false;
  let timer;
  let loading = false;

  function removeTrack() {
    clearTimeout(timer);
    timer = undefined;
    observer.disconnect();
    track?.remove();
    track = undefined;
    visible = false;
    layer.dispatchEvent(new Event('paper-caterpillar-change'));
  }

  function release() {
    removeTrack();
    document.removeEventListener('visibilitychange', sync);
    motion.removeEventListener('change', stopForReducedMotion);
  }

  function stopForReducedMotion() {
    if (!motion.matches) return;
    used = true;
    release();
  }

  async function start() {
    timer = undefined;
    if (!track || !visible || document.hidden || motion.matches || used || loading) return;

    loading = true;
    const activeTrack = track;
    const sprite = activeTrack.querySelector('.paper-walker__sprite');
    let image = sprite.querySelector('img');
    if (!image) {
      image = art.content.querySelector('img').cloneNode();
      sprite.append(image);
    }

    const ready = await image.decode().then(() => true, () => false);
    loading = false;
    if (track !== activeTrack) {
      sync();
      return;
    }
    if (!ready) {
      used = true;
      release();
      return;
    }
    if (!visible || document.hidden || motion.matches) return;
    used = true;
    track.dataset.walking = '';
  }

  function sync() {
    if (!track) return;
    const active = visible && !document.hidden && !motion.matches;
    const wasActive = track.dataset.inView === 'true';
    track.dataset.inView = String(active);
    if (!active) {
      clearTimeout(timer);
      timer = undefined;
    } else if (!used && !timer && !loading) {
      timer = setTimeout(start, preview ? 250 : 850);
    }
    if (wasActive !== active) layer.dispatchEvent(new Event('paper-caterpillar-change'));
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .65;
    sync();
  }, {
    threshold: .65,
    rootMargin: preview ? '0px' : `-${Math.round(innerHeight * .17)}px 0px`,
  });

  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', stopForReducedMotion);

  return function place({ top, width, height }) {
    if (used && !track) return;

    // The quote occupies its own row, so the walker can cross the type and reach both edges.
    const text = quote.getBoundingClientRect();
    const size = Math.min(width * (width < 700 ? .56 : .31), 446, (text.height - 24) * 2);
    const y1 = text.top - top + (text.height - size / 2) / 2;
    const y2 = y1 + size / 2;
    const crossesArt = illustrations.some((image) => {
      const box = image.getBoundingClientRect();
      return box.bottom - top > y1 - 12 && box.top - top < y2 + 12;
    });
    if (size < 120 || y1 < 0 || y2 > height || crossesArt) {
      if (track) removeTrack();
      return;
    }

    if (!track) {
      track = document.createElement('div');
      track.className = 'paper-walker';
      track.setAttribute('aria-hidden', 'true');
      const stride = document.createElement('div');
      stride.className = 'paper-walker__stride';
      const sprite = document.createElement('div');
      sprite.className = 'paper-walker__sprite';
      stride.append(sprite);
      track.append(stride);
      track.addEventListener('animationend', (event) => {
        if (event.animationName === 'paper-walker-crossing') release();
      });
      layer.append(track);
      observer.observe(track);
    }

    const stride = size * strideRatio;
    const strides = Math.ceil((width + size) / stride);
    track.style.left = '0';
    track.style.top = `${y1}px`;
    track.style.width = `${width}px`;
    track.style.setProperty('--paper-walker-size', `${size}px`);
    track.style.setProperty('--paper-walker-stride', `${stride}px`);
    track.style.setProperty('--paper-walker-strides', strides);
    return { x1: 0, x2: width, y1, y2 };
  };
}
