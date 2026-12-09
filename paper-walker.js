const strideRatio = 38 / 160;

export function makePaperWalker(layer, motion) {
  const art = document.querySelector('#paper-walker-art');
  const paper = layer.parentElement;
  const frog = paper.querySelector('#frog-quote');
  const rail = frog?.closest('.S_MaterialRail');
  const evening = paper.querySelector('.S_HomeEvening');
  const requested = new URLSearchParams(location.search).get('passer');
  const frogPreview = requested === 'caterpillar' && location.hash === '#frog-quote';
  const footer = paper.parentElement.querySelector('.S_SiteFooter');
  if (!art || !('IntersectionObserver' in window) || (requested && requested !== 'caterpillar')
    || (frogPreview ? !rail || !evening : !footer)) return null;

  const track = document.createElement('div');
  const stride = document.createElement('div');
  const sprite = document.createElement('div');
  track.className = 'paper-walker';
  track.setAttribute('aria-hidden', 'true');
  stride.className = 'paper-walker__stride';
  sprite.className = 'paper-walker__sprite';
  stride.append(sprite);
  track.append(stride);
  if (frogPreview) layer.append(track);
  else {
    track.classList.add('paper-walker--footer');
    footer.append(track);
  }
  const trigger = frogPreview ? frog : track;

  const inView = new Set();
  let completed = false;
  let ready = false;
  let failed = false;

  function sync() {
    const active = inView.has(trigger) && inView.has(track) && !completed && !failed && !document.hidden && !motion.matches
      && !document.documentElement.dataset.pageTransition;
    const wasActive = track.dataset.inView === 'true';
    track.dataset.inView = String(active);

    if (active && !sprite.firstElementChild) {
      const image = document.importNode(art.content.querySelector('img'), true);
      sprite.append(image);
      image.decode().then(() => { ready = true; }, () => { failed = true; }).then(sync);
    }
    if (active && ready) track.dataset.walking = '';
    if (active !== wasActive) layer.dispatchEvent(new Event('paper-caterpillar-change'));
  }

  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting, intersectionRatio } of entries) {
      if (isIntersecting && intersectionRatio >= .35) inView.add(target);
      else inView.delete(target);
      if (target === trigger && !isIntersecting) completed = false;
    }
    sync();
  }, { threshold: [0, .35] });
  if (frogPreview) observer.observe(frog);
  observer.observe(track);

  track.addEventListener('animationend', (event) => {
    if (event.animationName !== 'paper-walker-crossing') return;
    completed = true;
    delete track.dataset.walking;
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('page-transition-end', sync);
  motion.addEventListener('change', sync);

  function setStride(size, width) {
    const step = size * strideRatio;
    track.style.setProperty('--paper-walker-stride', `${step}px`);
    track.style.setProperty('--paper-walker-strides', Math.ceil((width + size) / step));
  }

  if (!frogPreview) {
    const measure = () => {
      const { width, height } = track.getBoundingClientRect();
      if (height) setStride(height * 2, width);
    };
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(track);
    else addEventListener('resize', measure, { passive: true });
    measure();
    return null;
  }

  return function place({ top, width }) {
    const start = rail.getBoundingClientRect().bottom - top + 4;
    const end = evening.getBoundingClientRect().top - top - 4;
    const size = Math.max(0, Math.min(112, (end - start) * 2));
    const y1 = (start + end - size / 2) / 2;

    track.hidden = size < 24;
    if (track.hidden) return;
    track.style.top = `${y1}px`;
    track.style.setProperty('--paper-walker-size', `${size}px`);
    setStride(size, width);
    return { x1: 0, x2: width, y1, y2: y1 + size / 2 };
  };
}
