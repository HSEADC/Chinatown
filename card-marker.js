import './card-marker.css';

const svgNamespace = 'http://www.w3.org/2000/svg';
const cardSelector = '[data-card-marker]';
// The cover exports include different amounts of white around the clay and its shadow.
// The coordinates are the subject's left, top, right and bottom within the image.
const artworkBounds = {
  'alarm-clock.webp': [.17, .07, .8, .93],
  'apartment.webp': [.07, .06, .9, .95],
  'brick.webp': [.06, .18, .95, .82],
  'frog.webp': [.08, .23, .91, .8],
  'key.webp': [.09, .1, .91, .93],
  'letter.webp': [.15, .07, .85, .93],
  'matchbox.webp': [.08, .27, .9, .75],
  'oxalis-768.webp': [.03, .01, .97, .99],
  'pocket-cloud.webp': [.08, .1, .9, .92],
  'sculpture.webp': [.09, .06, .9, .94],
  'seashell.webp': [.03, .09, .97, .93],
  'shadow.webp': [.38, .02, .97, .95],
  'sock.webp': [.05, .1, .94, .94],
  'sponge.webp': [.06, .26, .94, .79],
  'stone-v2.webp': [.13, .17, .87, .82],
  'tea.webp': [.03, .26, .97, .75],
  'teddy.webp': [.05, .15, .95, .88],
  'weekend.webp': [.12, .22, .87, .81],
};

function installBrushTexture() {
  const definitions = document.createElementNS(svgNamespace, 'svg');
  definitions.classList.add('card-marker-definitions');
  definitions.setAttribute('width', '0');
  definitions.setAttribute('height', '0');
  definitions.setAttribute('aria-hidden', 'true');
  definitions.setAttribute('focusable', 'false');
  definitions.innerHTML = `
    <defs>
      <filter id="card-marker-texture" x="-20%" y="-70%" width="140%" height="240%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".085 .29" numOctaves="2" seed="12" result="fibers"/>
        <feColorMatrix in="fibers" type="matrix"
          values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.08 0 0 0 .11" result="inkDensity"/>
        <feDisplacementMap in="SourceGraphic" in2="fibers" scale="1.7" xChannelSelector="R" yChannelSelector="G" result="inkEdge"/>
        <feComposite in="inkEdge" in2="inkDensity" operator="in"/>
      </filter>
    </defs>`;
  document.body.prepend(definitions);
}

function coverBounds(cover) {
  const rect = cover.getBoundingClientRect();
  const naturalWidth = cover.naturalWidth || Number(cover.getAttribute('width'));
  const naturalHeight = cover.naturalHeight || Number(cover.getAttribute('height'));
  const style = getComputedStyle(cover);
  const filename = new URL(cover.src).pathname.split('/').pop();
  const [left, top, right, bottom] = artworkBounds[filename] ?? [.07, .07, .93, .93];
  const scale = naturalWidth && naturalHeight
    ? Math[style.objectFit === 'cover' ? 'max' : 'min'](rect.width / naturalWidth, rect.height / naturalHeight)
    : 0;
  const width = scale ? naturalWidth * scale : rect.width;
  const height = scale ? naturalHeight * scale : rect.height;
  const x = rect.left + (style.objectPosition === '100% 50%' ? rect.width - width : (rect.width - width) / 2);
  const y = rect.top + (rect.height - height) / 2;
  const padX = Math.max(3, width * .022);
  const padY = Math.max(3, height * .022);

  return {
    left: Math.max(rect.left + 2, x + width * left - padX),
    top: Math.max(rect.top + 2, y + height * top - padY),
    right: Math.min(rect.right - 2, x + width * right + padX),
    bottom: Math.min(rect.bottom - 2, y + height * bottom + padY),
  };
}

function positionMarker({ overlay, stroke, cover, link }) {
  const origin = overlay.getBoundingClientRect();
  if (cover) {
    const bounds = coverBounds(cover);
    const width = bounds.right - bounds.left;
    const height = bounds.bottom - bounds.top;
    const point = (x, y) => `${bounds.left - origin.left + width * x} ${bounds.top - origin.top + height * y}`;

    // One clockwise pass, with a little overlap where the nib lifts.
    const shape = [
      `M ${point(.12, .16)}`,
      `C ${point(.28, -.02)} ${point(.74, -.06)} ${point(.9, .075)}`,
      `C ${point(1.05, .2)} ${point(1.035, .69)} ${point(.925, .88)}`,
      `C ${point(.81, 1.06)} ${point(.26, 1.055)} ${point(.105, .925)}`,
      `C ${point(-.035, .79)} ${point(-.04, .39)} ${point(.04, .255)}`,
      `C ${point(.075, .19)} ${point(.125, .13)} ${point(.205, .1)}`,
    ];
    stroke.setAttribute('d', shape.join(' '));
    stroke.setAttribute('stroke-width', Math.max(7, Math.min(15, Math.max(width, height) * .032)));
  } else {
    const text = document.createRange();
    text.selectNodeContents(link);
    const line = Array.from(text.getClientRects()).at(-1) ?? link.getBoundingClientRect();
    const left = line.left - origin.left - 1;
    const right = Math.min(line.right - origin.left + 2, left + 96);
    const y = line.bottom - origin.top + 3;
    stroke.setAttribute('d', `M ${left} ${y} Q ${(left + right) / 2} ${y + 3} ${right} ${y - 1}`);
    stroke.setAttribute('stroke-width', '5');
  }
}

export function mountCardMarkers(motion) {
  if (!document.querySelector(cardSelector) || !Element.prototype.animate) return;
  installBrushTexture();
  const marks = new Map();
  const root = document.documentElement;
  const contrast = matchMedia('(forced-colors: active)');
  let hovered;
  let focused;
  let pointer;
  let frame = 0;

  function removeMark(card, mark) {
    if (marks.get(card) !== mark) return;
    mark.fade?.cancel();
    mark.draw?.cancel();
    mark.resize?.disconnect();
    mark.cover?.removeEventListener('load', mark.position);
    mark.overlay.remove();
    marks.delete(card);
  }

  function startMark(card) {
    const current = marks.get(card);
    if (current) {
      if (current.fade) {
        const opacity = getComputedStyle(current.overlay).opacity;
        current.fade.cancel();
        current.fade = undefined;
        current.overlay.animate({ opacity: [opacity, 1] }, { duration: 100 });
        if (current.draw && current.draw.currentTime < current.draw.effect.getComputedTiming().endTime) {
          current.draw.play();
        }
      }
      return;
    }

    const overlay = document.createElementNS(svgNamespace, 'svg');
    const stroke = document.createElementNS(svgNamespace, 'path');
    const cover = card.querySelector('[data-marker-cover]');
    const link = card.matches('a') ? card : card.querySelector('[data-card-marker-link]') ?? card.querySelector('a[href]');
    overlay.classList.add('card-marker');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.setAttribute('focusable', 'false');
    stroke.setAttribute('pathLength', '1');
    stroke.setAttribute('filter', 'url(#card-marker-texture)');
    overlay.append(stroke);
    card.append(overlay);

    const mark = { overlay, stroke, cover, link };
    mark.position = () => positionMarker(mark);
    if ('ResizeObserver' in window) {
      mark.resize = new ResizeObserver(mark.position);
      mark.resize.observe(card);
      if (cover) mark.resize.observe(cover);
    }
    if (cover) {
      cover.addEventListener('load', mark.position);
    }
    mark.position();
    if (!motion.matches) {
      mark.draw = stroke.animate({ strokeDashoffset: [1, 0] }, {
        duration: cover ? 320 : 210,
        easing: 'cubic-bezier(.27, .05, .69, .96)',
        fill: 'both',
      });
    }
    marks.set(card, mark);
  }

  function fadeMark(card) {
    const mark = marks.get(card);
    if (!mark || mark.fade) return;
    if (motion.matches || contrast.matches) {
      removeMark(card, mark);
      return;
    }
    // Freeze the nib; fade the exact part of the mark which has been laid down.
    mark.draw?.pause();
    const fade = mark.overlay.animate({ opacity: [getComputedStyle(mark.overlay).opacity, 0] }, {
      duration: 220,
      easing: 'ease-out',
      fill: 'forwards',
    });
    mark.fade = fade;
    fade.onfinish = () => {
      if (mark.fade === fade) removeMark(card, mark);
    };
  }

  function activeCard(element) {
    if (root.dataset.pageTransition || contrast.matches) return;
    const card = element?.closest?.(cardSelector);
    if (card && !card.closest('[inert]')) return card;
  }

  function updateHover(element) {
    const next = activeCard(element);
    if (next === hovered) return;
    const previous = hovered;
    hovered = next;
    if (previous && previous !== focused) fadeMark(previous);
    if (next) startMark(next);
  }

  function updateFocus(link) {
    const next = link?.matches('a:focus-visible:is([data-card-marker], [data-card-marker-link])')
      ? activeCard(link) : undefined;
    const previous = focused;
    previous?.querySelector('[data-marker-focus]')?.removeAttribute('data-marker-focus');
    previous?.removeAttribute('data-marker-focus');
    focused = next;
    if (previous && previous !== hovered && previous !== next) fadeMark(previous);
    if (next) {
      startMark(next);
      link.dataset.markerFocus = '';
    }
  }

  function refreshHover() {
    if (!pointer || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (pointer) updateHover(document.elementFromPoint(pointer.x, pointer.y));
    });
  }

  function trackPointer(event) {
    if (event.pointerType === 'touch') return;
    pointer = { x: event.clientX, y: event.clientY };
    updateHover(event.type === 'pointerout' ? event.relatedTarget : event.target);
  }

  function clearPointer() {
    pointer = undefined;
    updateHover();
  }

  document.addEventListener('pointerover', trackPointer, { passive: true });
  document.addEventListener('pointerout', trackPointer, { passive: true });
  document.addEventListener('pointermove', trackPointer, { passive: true });
  document.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') clearPointer();
  }, { passive: true });
  root.addEventListener('pointerleave', clearPointer);
  addEventListener('blur', clearPointer);
  // A scrollable row can move another card under a stationary cursor.
  document.addEventListener('scroll', refreshHover, { capture: true, passive: true });
  document.addEventListener('transitionend', (event) => {
    if (event.propertyName === '--feature-slide-position') refreshHover();
  });
  document.addEventListener('focusin', (event) => updateFocus(event.target));
  document.addEventListener('focusout', () => updateFocus());
  document.addEventListener('page-transition-end', refreshHover);
  for (const preference of [motion, contrast]) {
    preference.addEventListener('change', () => {
      for (const [card, mark] of marks) removeMark(card, mark);
      hovered = undefined;
      updateFocus(document.activeElement);
      refreshHover();
    });
  }
}
