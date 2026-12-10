import './card-marker.css';

const svgNamespace = 'http://www.w3.org/2000/svg';
const headerControlSelector = '.S_SiteHeader :is(.A_SiteName, .A_SearchLink, .A_NavigationLink)';
const selectedHeaderControlSelector = `${headerControlSelector}:is([aria-current]:not([aria-current="false"]), [aria-expanded="true"])`;
const controlSelector = `[data-control-marker], ${headerControlSelector}`;
const buttonSelector = ':is(a[href], button, a[href] > .text-button):is(.A_TextButton, .text-button, .A_IconButton, .A_ArrowButton, .A_HeaderSearchClear)';
const cardSelector = `[data-card-marker], ${controlSelector}, ${buttonSelector}`;
const outlineSelector = `${selectedHeaderControlSelector}, ${buttonSelector}, label[data-control-marker]:has(input:checked)`;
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
      <filter id="card-marker-texture" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse"
        x="-4%" y="-4%" width="108%" height="108%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".24" numOctaves="2" seed="12" result="grain"/>
        <feColorMatrix in="grain" type="matrix"
          values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .26 0 0 0 .73" result="inkDensity"/>
        <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.3" xChannelSelector="R" yChannelSelector="G" result="inkEdge"/>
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
  const nib = Math.max(7, Math.min(13, Math.max(width, height) * .029));
  const inset = nib / 2 + 7;
  const pad = Math.max(8, nib * .9);

  return {
    // The full nib stays in the illustration's grid cell, clear of the adjacent type.
    left: Math.max(rect.left + inset, x + width * left - pad),
    top: Math.max(rect.top + inset, y + height * top - pad),
    right: Math.min(rect.right - inset, x + width * right + pad),
    bottom: Math.min(rect.bottom - inset, y + height * bottom + pad),
    nib,
  };
}

function textFragments(title) {
  const text = document.createRange();
  const nodes = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  const fragments = [];
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    if (!node.data.trim()) continue;
    text.selectNode(node);
    for (const rect of text.getClientRects()) {
      if (rect.width && rect.height) fragments.push(rect);
    }
  }
  return fragments;
}

function markerShape({ overlay, cover, title, outline, headerControl }) {
  const origin = overlay.getBoundingClientRect();
  if (cover) {
    const bounds = coverBounds(cover);
    const width = bounds.right - bounds.left;
    const height = bounds.bottom - bounds.top;
    const point = (x, y) => `${bounds.left - origin.left + width * x} ${bounds.top - origin.top + height * y}`;

    // One clockwise pass, with a little overlap where the nib lifts.
    const shape = [
      `M ${point(.13, .15)}`,
      `C ${point(.29, .018)} ${point(.72, 0)} ${point(.89, .09)}`,
      `C ${point(1, .16)} ${point(1, .7)} ${point(.92, .86)}`,
      `C ${point(.84, 1)} ${point(.26, 1)} ${point(.11, .91)}`,
      `C ${point(0, .83)} ${point(0, .43)} ${point(.045, .28)}`,
      `C ${point(.075, .21)} ${point(.13, .144)} ${point(.215, .105)}`,
    ];
    return { paths: [shape.join(' ')], width: bounds.nib };
  } else if (outline) {
    const text = headerControl ? textFragments(title) : [];
    const bounds = text.length ? text : [title.getBoundingClientRect()];
    const left = Math.min(...bounds.map((rect) => rect.left)) - 7;
    const top = Math.min(...bounds.map((rect) => rect.top)) - 4;
    const width = Math.max(...bounds.map((rect) => rect.right)) + 7 - left;
    const height = Math.max(...bounds.map((rect) => rect.bottom)) + 4 - top;
    const point = (x, y) => `${left - origin.left + width * x} ${top - origin.top + height * y}`;
    const shape = [
      `M ${point(.1, .2)}`,
      `C ${point(.27, -.04)} ${point(.67, .01)} ${point(.92, .13)}`,
      `C ${point(1.02, .2)} ${point(1.01, .66)} ${point(.95, .83)}`,
      `C ${point(.76, 1.08)} ${point(.34, .93)} ${point(.12, .91)}`,
      `C ${point(-.035, .83)} ${point(-.01, .42)} ${point(.072, .24)}`,
      `Q ${point(.105, .17)} ${point(.145, .15)}`,
    ];
    return { paths: [shape.join(' ')], width: 2.5 };
  } else {
    const fontSize = Number.parseFloat(getComputedStyle(title).fontSize);
    const lines = [];
    for (const rect of textFragments(title)) {
      const line = lines.at(-1);
      if (line && Math.abs(line.bottom - rect.bottom) < fontSize / 2) {
        line.left = Math.min(line.left, rect.left);
        line.right = Math.max(line.right, rect.right);
        line.bottom = Math.max(line.bottom, rect.bottom);
      } else {
        lines.push({ left: rect.left, right: rect.right, bottom: rect.bottom });
      }
    }
    const rise = Math.max(1.15, Math.min(3.2, fontSize * .065));
    const shape = lines.map((line, index) => {
      const left = line.left - origin.left - 2;
      const right = line.right - origin.left + 2;
      const y = line.bottom - origin.top + 1.5;
      const direction = index % 2 ? -1 : 1;
      const point = (x, offset) => `${left + (right - left) * x} ${y + offset * rise * direction}`;
      return [
        `M ${point(0, .6)}`,
        `C ${point(.12, -1.35)} ${point(.3, -.65)} ${point(.47, .28)}`,
        `S ${point(.72, 1.2)} ${point(.83, -.25)}`,
        `Q ${point(.92, -1.1)} ${point(1, -.55)}`,
      ].join(' ');
    });
    return { paths: shape, width: Math.max(2, Math.min(5, fontSize * .13)) };
  }
}

export function mountCardMarkers(motion) {
  if (!document.querySelector(`${cardSelector}, #header-search-template`) || !Element.prototype.animate) return;
  installBrushTexture();
  const marks = new Map();
  const root = document.documentElement;
  const contrast = matchMedia('(forced-colors: active)');
  root.dataset.cardMarkers = '';
  let hovered;
  let focused;
  let pointer;
  let frame = 0;

  function removeMark(card, mark) {
    if (marks.get(card) !== mark) return;
    mark.fade?.cancel();
    for (const stroke of mark.strokes) stroke.draw?.cancel();
    mark.resize?.disconnect();
    mark.cover?.removeEventListener('load', mark.position);
    mark.overlay.remove();
    marks.delete(card);
  }

  function startMark(card) {
    const headerControl = card.matches(headerControlSelector);
    const outline = card.matches(outlineSelector);
    let current = marks.get(card);
    if (current && (current.outline !== outline || !current.overlay.isConnected)) {
      removeMark(card, current);
      current = undefined;
    }
    if (current) {
      if (current.fade) {
        const opacity = getComputedStyle(current.overlay).opacity;
        current.fade.cancel();
        current.fade = undefined;
        current.overlay.animate({ opacity: [opacity, 1] }, { duration: 100 });
        for (const { draw } of current.strokes) {
          if (draw && draw.currentTime < draw.effect.getComputedTiming().endTime) draw.play();
        }
      }
      return;
    }

    const overlay = document.createElementNS(svgNamespace, 'svg');
    const cover = card.querySelector('[data-marker-cover]');
    const link = card.matches('a') ? card : card.querySelector('[data-card-marker-link]') ?? card.querySelector('a[href]');
    const title = card.querySelector('[data-marker-title]') ?? link ?? card;
    overlay.classList.add('card-marker');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.setAttribute('focusable', 'false');
    card.append(overlay);

    const mark = { overlay, cover, title, outline, headerControl, strokes: [] };
    mark.position = () => {
      const { paths, width } = markerShape(mark);
      if (paths.length !== mark.strokes.length) {
        const time = mark.strokes[0]?.draw?.currentTime ?? 0;
        const duration = cover || outline ? 320
          : paths.length > 1 ? Math.max(85, Math.min(140, 320 / paths.length)) : 210;
        for (const stroke of mark.strokes) stroke.draw?.cancel();
        overlay.replaceChildren();
        mark.strokes = paths.map((path, index) => {
          const element = document.createElementNS(svgNamespace, 'path');
          element.setAttribute('pathLength', '1');
          element.setAttribute('filter', 'url(#card-marker-texture)');
          element.setAttribute('d', path);
          element.setAttribute('stroke-width', width);
          overlay.append(element);
          const draw = motion.matches ? undefined : element.animate([
            { strokeDashoffset: 1, opacity: 0 },
            { strokeDashoffset: 1, opacity: 1, offset: .06 },
            { strokeDashoffset: 0, opacity: 1 },
          ], {
            duration,
            delay: index * (duration + 12),
            easing: 'cubic-bezier(.27, .05, .69, .96)',
            fill: 'both',
          });
          if (draw) {
            draw.currentTime = time;
            if (mark.fade) draw.pause();
          }
          return { element, draw };
        });
      } else {
        for (const [index, path] of paths.entries()) {
          const { element } = mark.strokes[index];
          element.setAttribute('d', path);
          element.setAttribute('stroke-width', width);
        }
      }
    };
    if ('ResizeObserver' in window) {
      mark.resize = new ResizeObserver(mark.position);
      mark.resize.observe(card);
      if (cover) mark.resize.observe(cover);
    }
    if (cover) {
      cover.addEventListener('load', mark.position);
    }
    mark.position();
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
    for (const { draw } of mark.strokes) draw?.pause();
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
    if (card && !card.matches(':disabled') && !card.closest('[inert]')) return card;
  }

  function staysMarked(card) {
    return card.matches(`${selectedHeaderControlSelector}, [data-marker-active], [data-control-marker]:is([aria-expanded="true"], :has(input:checked))`);
  }

  function syncControls(controls = document.querySelectorAll(selectedHeaderControlSelector)) {
    for (const control of controls) {
      if (contrast.matches || !control.getClientRects().length) {
        const mark = marks.get(control);
        if (mark) removeMark(control, mark);
      } else if (control === hovered || control === focused || staysMarked(control)) {
        startMark(control);
      } else fadeMark(control);
    }
  }

  function updateHover(element) {
    const next = activeCard(element);
    if (next === hovered) {
      if (next && !marks.get(next)?.overlay.isConnected) startMark(next);
      return;
    }
    const previous = hovered;
    hovered = next;
    if (previous && previous !== focused && !staysMarked(previous)) fadeMark(previous);
    if (next) startMark(next);
  }

  function updateFocus(link) {
    const next = link?.matches(':focus-visible') && (
      link.matches('a:is([data-card-marker], [data-card-marker-link])') || link.closest(controlSelector)
    )
      ? activeCard(link) : undefined;
    const previous = focused;
    focused = next;
    if (previous && previous !== hovered && previous !== next && !staysMarked(previous)) fadeMark(previous);
    if (next) startMark(next);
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
  document.addEventListener('click', refreshHover);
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
      syncControls(document.querySelectorAll(`${controlSelector}, [data-marker-active]`));
      refreshHover();
    });
  }
  return syncControls;
}
