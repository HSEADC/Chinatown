const encounterChance = 0.25;
const readingDelay = 1600;
const firstScreenDelay = 10000;
const visitCooldown = 3 * 60 * 1000;
const cooldownKey = 'cvetuli:last-passer';
const preview = new URLSearchParams(location.search).get('passer') === 'preview';

if (document.querySelector('.articles-layout')) {
  function openLinkedStory() {
    const story = document.getElementById(location.hash.slice(1));
    if (story instanceof HTMLDetailsElement) story.open = true;
  }

  openLinkedStory();
  window.addEventListener('hashchange', openLinkedStory);
}

function recentlyMetPasser() {
  try {
    const time = Number(sessionStorage.getItem(cooldownKey));
    return Date.now() - time < visitCooldown;
  } catch {
    return false;
  }
}

function rememberEncounter() {
  try {
    sessionStorage.setItem(cooldownKey, String(Date.now()));
  } catch {
    // Let the encounter work when storage is disabled.
  }
}

function revealPasser() {
  const surface = document.querySelector('.page-shell') || document.body;
  const layer = document.createElement('div');
  const anchor = document.createElement('span');
  const scene = document.createElement('div');
  const width = document.documentElement.clientWidth;
  const travelsLeft = preview || Math.random() < 0.5;
  const horizontal = width < 640
    ? (travelsLeft ? 67 : 4)
    : (preview ? 44 : 25 + Math.random() * 43);
  const vertical = (preview ? 0.38 : 0.30 + Math.random() * 0.23) * window.innerHeight;
  layer.className = 'passer-layer';
  layer.style.setProperty('--passer-top', `${Math.round(vertical - surface.getBoundingClientRect().top)}px`);
  anchor.className = 'passer-layer__anchor';
  anchor.setAttribute('aria-hidden', 'true');
  scene.className = 'passer';
  scene.dataset.direction = travelsLeft ? 'left' : 'right';
  scene.style.setProperty('--passer-left', `${horizontal}%`);
  scene.innerHTML = `
    <div class="passer__body">
      <button class="passer__trigger" type="button" aria-label="Лёша" aria-expanded="false" aria-controls="passer-message">
        <span class="passer__pose" aria-hidden="true">
          <img src="./assets/passersby/lesha.webp" width="640" height="160" alt="" decoding="async">
        </span>
        <span class="passer__name" aria-hidden="true" hidden>Лёша</span>
      </button>
      <div class="passer__message" id="passer-message" hidden>
        <p>Я Лёша. Меня принесли с прогулки, а потом связали шарф.</p>
        <a href="./stories/stone.html">Познакомиться с Лёшей <span aria-hidden="true">↗</span></a>
        <button class="passer__close" type="button" aria-label="Закрыть реплику">×</button>
      </div>
    </div>`;
  layer.append(anchor, scene);
  if (surface === document.body) surface.classList.add('passer-page');
  surface.append(layer);

  const trigger = scene.querySelector('.passer__trigger');
  const message = scene.querySelector('.passer__message');
  const close = scene.querySelector('.passer__close');
  const art = scene.querySelector('.passer__pose');
  const image = art.querySelector('img');
  image.decode().then(() => {
    scene.dataset.artReady = 'true';
  }).catch(() => {
    art.hidden = true;
    scene.querySelector('.passer__name').hidden = false;
    scene.dataset.artError = 'true';
  });

  function positionMessage() {
    if (message.hidden) return;

    const stone = trigger.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    const centered = stone.left + (stone.width - message.offsetWidth) / 2;
    const left = Math.max(12, Math.min(centered, viewportWidth - message.offsetWidth - 12));
    message.style.setProperty('--passer-message-offset', `${left - stone.left}px`);
    const roomBelow = window.innerHeight - stone.bottom;
    message.dataset.side = roomBelow < message.offsetHeight + 12 && stone.top > roomBelow ? 'above' : 'below';
  }

  function setMessageOpen(open) {
    trigger.setAttribute('aria-expanded', String(open));
    message.hidden = !open;
    if (open) positionMessage();
    else trigger.focus({ preventScroll: true });
  }

  trigger.addEventListener('click', () => setMessageOpen(message.hidden));
  close.addEventListener('click', () => setMessageOpen(false));
  scene.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;

    event.preventDefault();
    if (message.hidden) releasePasser();
    else setMessageOpen(false);
  });
  window.addEventListener('resize', positionMessage);

  let visible = false;
  function syncMotion() {
    const active = visible && !document.hidden;
    scene.dataset.inView = String(active);
    scene.inert = !active && !scene.contains(document.activeElement);
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncMotion();
  });
  observer.observe(anchor);
  document.addEventListener('visibilitychange', syncMotion);
  scene.addEventListener('focusout', () => queueMicrotask(syncMotion));

  function releasePasser() {
    observer.disconnect();
    window.removeEventListener('resize', positionMessage);
    document.removeEventListener('visibilitychange', syncMotion);
    layer.remove();
    if (surface === document.body) surface.classList.remove('passer-page');
  }

  scene.addEventListener('animationend', (event) => {
    if (event.target === scene) releasePasser();
  });
}

function watchReading() {
  let timer;

  function waitForPause() {
    clearTimeout(timer);
    if (document.hidden) return;
    const delay = preview || window.scrollY >= 64 ? readingDelay : firstScreenDelay;

    timer = setTimeout(() => {
      if (document.hidden) return;

      window.removeEventListener('scroll', waitForPause);
      document.removeEventListener('visibilitychange', waitForPause);
      if (!preview && recentlyMetPasser()) return;
      if (!preview) rememberEncounter();
      revealPasser();
    }, delay);
  }

  window.addEventListener('scroll', waitForPause, { passive: true });
  document.addEventListener('visibilitychange', waitForPause);
  waitForPause();
}

if ('IntersectionObserver' in window && (preview || (Math.random() < encounterChance && !recentlyMetPasser()))) {
  watchReading();
}
