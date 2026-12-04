const visitKey = 'cvetuli:caterpillar-walked';
const strideRatio = 38 / 160;

function alreadyWalked() {
  try {
    return sessionStorage.getItem(visitKey) === '1';
  } catch {
    return false;
  }
}

function rememberWalk() {
  try {
    sessionStorage.setItem(visitKey, '1');
  } catch {
    // The animation can still play when storage is disabled.
  }
}

export function makePaperWalker(layer, motion) {
  const art = document.querySelector('#paper-walker-art');
  const quote = layer.parentElement.querySelector('.home-quote');
  const requested = new URLSearchParams(location.search).get('passer');
  const preview = requested === 'caterpillar';
  if (!art || !quote || !('IntersectionObserver' in window) || motion.matches
    || (requested && !preview)
    || (!preview && (alreadyWalked() || navigator.connection?.saveData || Math.random() >= .4))) return null;

  const illustrations = [...layer.parentElement.querySelectorAll('.home-feature__track, .home-friends, .home-editorial__cover')];
  let track;
  let visible = false;
  let used = false;
  let timer;
  let loading = false;

  function release() {
    clearTimeout(timer);
    observer.disconnect();
    track?.remove();
    track = undefined;
    document.removeEventListener('visibilitychange', sync);
    motion.removeEventListener('change', stopForReducedMotion);
    layer.removeEventListener('paper-passer-idle', sync);
    layer.dispatchEvent(new Event('paper-passer-idle'));
  }

  function stopForReducedMotion() {
    if (!motion.matches) return;
    used = true;
    release();
  }

  async function start() {
    timer = undefined;
    if (!track || !visible || document.hidden || motion.matches || used || loading
      || layer.querySelector('.paper-passer')) return;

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
    if (!visible || document.hidden || motion.matches || layer.querySelector('.paper-passer')) return;
    used = true;
    track.dataset.walking = '';
    if (!preview) rememberWalk();
  }

  function sync() {
    if (!track) return;
    const active = visible && !document.hidden && !motion.matches && !layer.querySelector('.paper-passer');
    const wasActive = track.dataset.inView === 'true';
    track.dataset.inView = String(active);
    if (!active) {
      clearTimeout(timer);
      timer = undefined;
    } else if (!used && !timer && !loading) {
      timer = setTimeout(start, preview ? 250 : 850);
    }
    if (wasActive && !active) layer.dispatchEvent(new Event('paper-passer-idle'));
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .65;
    sync();
  }, {
    threshold: .65,
    rootMargin: preview ? '0px' : `-${Math.round(innerHeight * .17)}px 0px`,
  });

  document.addEventListener('visibilitychange', sync);
  layer.addEventListener('paper-passer-idle', sync);
  motion.addEventListener('change', stopForReducedMotion);

  return function place({ top, width, height }) {
    if (used) {
      if (track) release();
      return;
    }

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
      track?.remove();
      observer.disconnect();
      track = undefined;
      visible = false;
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
