const previousPlantAnchors = ['#plant-title', '#full-article', '#care-details', '#review-lead', '#friends-title'];

if (previousPlantAnchors.includes(location.hash)) {
  const plantPage = new URL('./oxalis.html', location.href);
  plantPage.hash = location.hash;
  location.replace(plantPage);
}

const feature = document.querySelector('.home-feature');
const track = feature.querySelector('.home-feature__track');
const cards = [...track.querySelectorAll('.feature-card')];
const controls = feature.querySelector('.home-feature__controls');
const status = feature.querySelector('#feature-status');
const friendsRail = document.querySelector('.home-friends__rail');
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
  const activeLink = activeCard.querySelector('.feature-card__link');
  track.style.setProperty('--feature-slide-position', slidePosition);
  activeCard.removeAttribute('aria-hidden');
  activeLink.inert = false;
  if (focusWasInCard) activeLink.focus({ preventScroll: true });

  for (const [index, card] of cards.entries()) {
    const position = (index - current + cards.length) % cards.length;
    card.dataset.position = positions[position];
    if (card !== activeCard) {
      card.setAttribute('aria-hidden', 'true');
      card.querySelector('.feature-card__link').inert = true;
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

friendsRail?.addEventListener('focusin', (event) => {
  if (event.target.matches(':focus-visible')) {
    event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
});

if (friendsRail) trackFriendHover(friendsRail);

function trackFriendHover(rail) {
  const hoverPreference = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  let pointer;
  let hovered;
  let frame = 0;

  function updateHover() {
    frame = 0;
    const hit = pointer && hoverPreference.matches
      ? document.elementFromPoint(pointer.x, pointer.y)?.closest('.home-card')
      : null;
    const next = hit?.parentElement === rail ? hit : null;
    if (hovered === next) return;

    hovered?.removeAttribute('data-rail-hover');
    next?.setAttribute('data-rail-hover', '');
    hovered = next;
  }

  function queueHover() {
    if (!frame && (hovered || (pointer && hoverPreference.matches))) frame = requestAnimationFrame(updateHover);
  }

  function rememberPointer(event) {
    if (event.pointerType === 'touch') return;
    if (!pointer) rail.dataset.trackHover = '';
    pointer = { x: event.clientX, y: event.clientY };
    if (hovered || rail.contains(event.target)) queueHover();
  }

  function clearPointer() {
    pointer = undefined;
    queueHover();
  }

  // Scrolling can move new cards under a stationary cursor without refreshing :hover.
  rail.addEventListener('scroll', queueHover, { passive: true });
  addEventListener('scroll', queueHover, { passive: true });
  addEventListener('pointermove', rememberPointer, { passive: true });
  rail.addEventListener('pointerover', rememberPointer);
  rail.addEventListener('wheel', (event) => {
    if (!event.ctrlKey && !event.metaKey) rememberPointer(event);
  }, { passive: true });
  document.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') clearPointer();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', clearPointer);
  addEventListener('blur', clearPointer);
  hoverPreference.addEventListener('change', queueHover);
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

  const card = event.target.closest('.feature-card');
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
