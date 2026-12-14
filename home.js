import { mountDecorativeLoop } from './thicket-wall.js';
import { updateHomeEdition } from './home-edition.js';

const previousPlantAnchors = ['#plant-title', '#full-article', '#care-details', '#review-lead', '#friends-title'];

if (previousPlantAnchors.includes(location.hash)) {
  const plantPage = new URL('./oxalis.html', location.href);
  plantPage.hash = location.hash;
  location.replace(plantPage);
}

const signupForm = document.querySelector('.C_SignupForm');
const signupEmail = signupForm.elements.namedItem('email');
const signupButton = signupForm.querySelector('button[type="submit"]');
const signupStatus = signupForm.querySelector('[role="status"]');

signupForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (signupButton.hasAttribute('aria-disabled')) return;

  const body = new FormData(signupForm);
  signupButton.setAttribute('aria-disabled', 'true');
  signupEmail.readOnly = true;
  signupStatus.textContent = 'Отправляем…';

  try {
    const response = await fetch(signupForm.action, {
      method: signupForm.method,
      headers: { Accept: 'application/json' },
      body,
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`Formspree returned ${response.status}`);

    signupForm.reset();
    signupStatus.textContent = 'Спасибо! Адрес сохранили.';
  } catch {
    signupStatus.textContent = 'Не удалось сохранить адрес. Попробуй ещё раз.';
  } finally {
    signupEmail.readOnly = false;
    signupButton.removeAttribute('aria-disabled');
  }
});

const feature = document.querySelector('.S_Featured');
const track = feature.querySelector('.W_FeatureTrack');
updateHomeEdition(track);
const cards = [...track.querySelectorAll('.O_FeatureBanner')];
const controls = feature.querySelector('.C_FeatureControls');
const status = feature.querySelector('#feature-status');
const positions = ['current', 'next', 'previous'];
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const rotationDelay = 8000;
let slidePosition = 0;
let touchStart;
let swiped = false;
let wheelDistance = 0;
let lastWheelTime = -Infinity;
let lastWheelDelta = 0;
let lastWheelStep = -Infinity;
let wheelHandled = false;
let wheelDecelerating = false;
let rotationTimer;
let rotationEnabled = !motionPreference.matches
  && !(matchMedia('(hover: hover)').matches && feature.matches(':hover'));
let trackInView = false;

for (const [index, card] of cards.entries()) card.style.setProperty('--feature-slide-index', index);
track.dataset.sliding = '';

function canRotate() {
  return rotationEnabled && !motionPreference.matches && trackInView && !document.hidden
    && !document.documentElement.dataset.pageTransition
    && !touchStart && !track.contains(document.activeElement);
}

function scheduleRotation() {
  clearTimeout(rotationTimer);
  if (!canRotate()) return;

  rotationTimer = setTimeout(() => {
    if (canRotate()) stepBy(1, { announce: false });
  }, rotationDelay);
}

function stopRotation() {
  rotationEnabled = false;
  clearTimeout(rotationTimer);
}

function stepBy(step, { announce = true } = {}) {
  if (announce) stopRotation();
  const focusWasInCard = track.contains(document.activeElement);

  slidePosition += step;
  const current = ((slidePosition % cards.length) + cards.length) % cards.length;
  const activeCard = cards[current];
  const activeLink = activeCard.querySelector('.O_FeatureBanner__link');
  track.style.setProperty('--feature-slide-position', slidePosition);
  activeCard.removeAttribute('aria-hidden');
  activeLink.inert = false;
  if (focusWasInCard) activeLink.focus({ preventScroll: true });

  for (const [index, card] of cards.entries()) {
    const position = (index - current + cards.length) % cards.length;
    card.dataset.position = positions[position];
    if (card !== activeCard) {
      card.setAttribute('aria-hidden', 'true');
      card.querySelector('.O_FeatureBanner__link').inert = true;
    }
  }

  status.textContent = announce ? activeCard.querySelector('h2').textContent : '';
  scheduleRotation();
}

motionPreference.addEventListener('change', () => {
  if (motionPreference.matches) stopRotation();
});

if ('IntersectionObserver' in window) {
  const rotationVisibility = new IntersectionObserver(([entry]) => {
    trackInView = entry.intersectionRatio >= 0.25;
    scheduleRotation();
  }, { threshold: 0.25 });
  rotationVisibility.observe(track);
}

feature.addEventListener('pointerenter', (event) => {
  if (event.pointerType !== 'touch') stopRotation();
});
feature.addEventListener('focusin', stopRotation);
document.addEventListener('visibilitychange', scheduleRotation);
document.addEventListener('page-transition-end', scheduleRotation);

controls.hidden = false;
for (const button of controls.querySelectorAll('[data-step]')) {
  button.addEventListener('click', () => stepBy(Number(button.dataset.step)));
}

feature.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  stepBy(event.key === 'ArrowRight' ? 1 : -1);
});

feature.addEventListener('pointerdown', () => { swiped = false; });

feature.addEventListener('click', (event) => {
  if (event.defaultPrevented) return;
  if (swiped && event.detail > 0) {
    event.preventDefault();
    return;
  }

  const card = event.target.closest('.O_FeatureBanner');
  if (!card) return;
  if (card.dataset.position !== 'current') {
    event.preventDefault();
    stepBy(card.dataset.position === 'next' ? 1 : -1);
    return;
  }

  // A second click while the incoming link is still clipped shouldn't open it yet.
  if (event.detail > 0) {
    const banner = card.getBoundingClientRect();
    const bounds = feature.getBoundingClientRect();
    if (banner.left < bounds.left - 1 || banner.right > bounds.right + 1) event.preventDefault();
  }
});

feature.addEventListener('wheel', (event) => {
  if (event.ctrlKey || event.metaKey || Math.abs(event.deltaX) <= 1.4 * Math.abs(event.deltaY)) return;
  if (event.cancelable) event.preventDefault();

  const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
    : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? track.clientWidth : 1;
  const delta = event.deltaX * unit;
  const amount = Math.abs(delta);
  const previousAmount = Math.abs(lastWheelDelta);
  const time = event.timeStamp;
  // Wheel events have no gesture ID. A new burst can start while momentum is still arriving.
  const changedDirection = delta * lastWheelDelta < 0 && amount >= 8;
  const newBurst = wheelHandled && wheelDecelerating && time - lastWheelStep >= 140
    && amount >= Math.max(12, previousAmount * 1.75);
  if (time - lastWheelTime >= 130 || changedDirection || newBurst) {
    wheelDistance = 0;
    wheelHandled = false;
    wheelDecelerating = false;
  }
  if (wheelHandled && amount < previousAmount * 0.8) wheelDecelerating = true;
  lastWheelTime = time;
  lastWheelDelta = delta;

  if (wheelHandled) return;
  wheelDistance += delta;
  if (Math.abs(wheelDistance) < 48) return;

  wheelHandled = true;
  lastWheelStep = time;
  stepBy(wheelDistance > 0 ? 1 : -1);
}, { passive: false });

track.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'touch' && event.isPrimary) {
    touchStart = { x: event.clientX, y: event.clientY };
    scheduleRotation();
  }
});

track.addEventListener('pointercancel', () => {
  touchStart = undefined;
  scheduleRotation();
});
track.addEventListener('pointerup', (event) => {
  if (!touchStart || !event.isPrimary) return;
  const dx = event.clientX - touchStart.x;
  const dy = event.clientY - touchStart.y;
  touchStart = undefined;
  swiped = Math.abs(dx) >= 55 && Math.abs(dx) > 1.5 * Math.abs(dy);
  if (swiped) stepBy(dx < 0 ? 1 : -1);
  else scheduleRotation();
});

const pickerArt = document.querySelector('.O_PickerEntry__art');
const pickerVideo = pickerArt.querySelector('video');
const compactPicker = matchMedia('(width < 40rem)').matches;

mountDecorativeLoop(pickerArt, {
  preloadAhead: innerHeight,
  afterImage: feature.querySelector('img[fetchpriority="high"]'),
  formats: [
    { src: compactPicker ? pickerVideo.dataset.mobileWebm : pickerVideo.dataset.webm, type: 'video/webm; codecs="vp9"' },
    { src: compactPicker ? pickerVideo.dataset.mobileMp4 : pickerVideo.dataset.mp4, type: 'video/mp4' },
  ],
});
