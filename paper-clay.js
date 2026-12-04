import './paper-clay.css';
import { makePaperWalker } from './paper-walker.js';
import { makePaperPassers } from './paper-passers.js';
import { findOpenPaper, measureRouteBlockers, paperRect, paperRouteBlockers } from './paper-space.js';

const transfers = [
  ['coral', 131 / 224], ['sage', 101 / 224], ['lilac', 117 / 224],
  ['cobalt', 82 / 224], ['butter', 121 / 224], ['rose', 107 / 224], ['mint', 154 / 224],
];
const scraps = [
  ['scrap-coral', 190 / 244], ['scrap-lilac', 232 / 244], ['scrap-sage', 62 / 244],
];
const protectedSelectors = {
  home: '.home-feature__track, .home-feature__button, .home-friends, .home-editorial, .home-quote, .home-quote__open, .home-quote__close, .home-ink',
  articles: '.story-card, .articles-archive > h2',
  friends: '.friends-gallery > li',
  about: '.home-story__heading, .home-story__cover, .home-story__text',
  editorial: '.editorial-story__heading, .editorial-story__cover, .editorial-story__body > *, .editorial-story .review-back, .editorial-story > .review-friends',
  review: '.review-heading',
  portrait: '.review-portrait',
  sheet: '.review-facts li, .review-intro, .review-marker, .review-friends',
};

function randomFor(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

function shuffle(items, random) {
  const order = [...items];
  for (let index = order.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [order[index], order[other]] = [order[other], order[index]];
  }
  return order;
}

function markSizes(viewport) {
  const smallMax = Math.max(26, viewport * .032);
  const mediumMax = Math.max(52, viewport * .071);
  return {
    small: { min: Math.max(14, viewport * .014), preferred: Math.max(20, viewport * .02), max: smallMax },
    medium: { min: smallMax + 3, preferred: Math.max(36, viewport * .045), max: mediumMax },
    large: { min: mediumMax + 4, preferred: Math.max(62, viewport * .087), max: Math.max(73, viewport * .12) },
  };
}

function choosePosition(open, { from, to, size: originalSize, minSize, ratio, angle, clearance, spacing }, placed, random) {
  const radians = Math.abs(angle) * Math.PI / 180;
  const sine = Math.sin(radians);
  const cosine = Math.cos(radians);
  const sizes = new Set([originalSize, originalSize * .74, originalSize * .55, minSize].map((size) => Math.max(size, minSize)));
  for (const size of sizes) {
    // Fit the rotated silhouette and its clearance inside the open field.
    const horizontal = size * (cosine + ratio * sine) / 2 + clearance;
    const vertical = size * (sine + ratio * cosine) / 2 + clearance;
    const pockets = open.map(({ x1, x2, y1, y2 }) => ({
      left: x1 + horizontal,
      right: x2 - horizontal,
      top: Math.max(from, y1 + vertical),
      bottom: Math.min(to, y2 - vertical),
    })).filter(({ left, right, top, bottom }) => left < right && top < bottom);
    if (!pockets.length) continue;

    for (let attempt = 0; attempt < 6; attempt++) {
      const { left, right, top, bottom } = pockets[Math.floor(random() * pockets.length)];
      const x = left + random() * (right - left);
      const y = top + random() * (bottom - top);
      const tooClose = placed.some((mark) => {
        const dx = Math.abs(x - mark.x);
        const dy = Math.abs(y - mark.y);
        return Math.hypot(dx, dy) < spacing || (dx < horizontal + mark.horizontal && dy < vertical + mark.vertical);
      });
      if (!tooClose) return { x, y, size, horizontal, vertical };
    }
  }

  return null;
}

export function mountPaperClay(surface, motion) {
  const kind = surface.dataset.paperClay;
  if (kind === 'review') {
    const updateCrossings = mountLayer(surface, 'review', motion);
    mountLayer(surface.querySelector('.review-stage'), 'portrait', motion, updateCrossings);
    mountLayer(surface.querySelector('.review-sheet'), 'sheet', motion, updateCrossings);
    return;
  }
  mountLayer(surface, kind, motion);
}

function mountLayer(surface, kind, motion, afterLayout) {
  if (!surface || !protectedSelectors[kind]) return;

  const protectedElements = [...surface.querySelectorAll(protectedSelectors[kind])];
  const stickySpread = (kind === 'review' || kind === 'portrait') && matchMedia('(width >= 60rem) and (height > 33rem)');
  const masthead = kind === 'review' ? document.querySelector('.site-header') : null;
  const layer = document.createElement('div');
  const marks = document.createElement('div');
  layer.className = `paper-clay paper-clay--${kind}`;
  marks.setAttribute('aria-hidden', 'true');
  layer.append(marks);
  surface.append(layer);

  const seed = Math.floor(Math.random() * 0x100000000);
  const walker = kind === 'home' ? makePaperWalker(layer, motion) : null;
  const passers = kind === 'portrait' || kind === 'sheet' ? null : makePaperPassers(layer, motion);
  if (kind === 'review' && !passers) {
    layer.remove();
    return;
  }
  const routeBlockers = walker || passers ? paperRouteBlockers(surface) : [];
  const visibility = 'IntersectionObserver' in window ? new IntersectionObserver((entries, observer) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.dataset.clayVisible = '';
      observer.unobserve(target);
    }
  }, { rootMargin: '220px 0px' }) : null;
  let frame = 0;

  function layout() {
    frame = 0;
    const transition = document.documentElement.dataset.pageTransition;
    if (transition && transition !== 'pending') {
      document.addEventListener('page-transition-end', scheduleLayout, { once: true });
      return;
    }

    const bounds = layer.getBoundingClientRect();
    const { width, height } = bounds;
    if (!width || !height) return;

    const obstacles = protectedElements
      .map((element) => element.getBoundingClientRect())
      .filter((rect) => rect.width && rect.height)
      .map((rect) => paperRect(rect, bounds));
    const blockedRoutes = measureRouteBlockers(routeBlockers, bounds);
    if (kind === 'review') {
      const marks = [...surface.querySelectorAll('.paper-clay__mark')]
        .map((mark) => paperRect(mark.getBoundingClientRect(), bounds, 4));
      const topEdge = Math.max(0, masthead?.getBoundingClientRect().bottom ?? 0) + 4;
      const visibleWindow = stickySpread.matches ? { from: topEdge - bounds.top, to: innerHeight - 8 - bounds.top } : undefined;
      passers(bounds, [...blockedRoutes, ...obstacles, ...marks], randomFor(seed), visibleWindow);
      return;
    }
    if (kind === 'portrait' && stickySpread.matches && obstacles.length) {
      // Leave space under the fixed portrait for crossings from one edge of the spread to the other.
      obstacles.push({ x1: 0, x2: width, y1: obstacles[0].y2 + 12, y2: height });
    }
    const path = walker?.(bounds, blockedRoutes);
    if (path) blockedRoutes.push(path);
    const lanes = passers?.(bounds, blockedRoutes, randomFor(seed ^ 0x7d192ee1)) ?? [];
    if (path) obstacles.push(path);
    const open = findOpenPaper(width, height, [...obstacles, ...lanes]);

    const narrow = width < 700;
    const clearance = narrow ? 8 : kind === 'portrait' || kind === 'sheet' ? 13 : 18;
    const spacing = narrow ? 92 : 165;
    const start = Math.min(height * .09, 400);
    const bands = Math.min(narrow ? 6 : 9, Math.ceil((height - start) / (narrow ? 670 : 490)));
    const bandHeight = (height - start) / bands;
    const random = randomFor(seed);
    const sizesByGrade = markSizes(document.documentElement.clientWidth);
    const transferOrder = shuffle(transfers, random);
    const scrapOrder = shuffle(scraps, random);
    const fragment = document.createDocumentFragment();
    const placed = [];

    function addMark(band, [art, ratio], grade) {
      const from = start + band * bandHeight;
      const { min, preferred, max } = sizesByGrade[grade];
      const size = preferred + random() * (max - preferred);
      const angle = (random() - .5) * (grade === 'large' ? 36 : 55);
      const position = choosePosition(open, {
        from, to: from + bandHeight, size, minSize: min, ratio, angle, clearance, spacing,
      }, placed, random);
      if (!position) return false;

      const mark = document.createElement('span');
      mark.className = `paper-clay__mark paper-clay__mark--${art}`;
      mark.dataset.claySize = grade;
      mark.style.left = `${position.x}px`;
      mark.style.top = `${position.y}px`;
      mark.style.width = `${position.size}px`;
      mark.style.aspectRatio = `1 / ${ratio}`;
      mark.style.opacity = art.startsWith('scrap-') ? .94 : .46 + random() * .25;
      mark.style.rotate = `${angle}deg`;
      fragment.append(mark);
      placed.push(position);
      return true;
    }

    function addTransfer(band, grade) {
      for (const [index, art] of transferOrder.entries()) {
        if (!addMark(band, art, grade)) continue;
        // Reuse a print only after the remaining silhouettes have had a chance to fit.
        transferOrder.splice(index, 1);
        transferOrder.push(art);
        return true;
      }
      return false;
    }

    const shuffledBands = shuffle(Array.from({ length: bands }, (_, index) => index), random);
    const largeBands = new Set();
    const largeBudget = Math.min(narrow ? 2 : 4, Math.ceil(height / 1350));
    for (const band of shuffledBands) {
      if (largeBands.size === largeBudget) break;
      if (addTransfer(band, 'large')) largeBands.add(band);
    }

    let scrapsPlaced = 0;
    const scrapBudget = narrow || height < 2400 ? 1 : 2;
    for (const band of shuffledBands) {
      if (scrapsPlaced === scrapBudget) break;
      if (addMark(band, scrapOrder[scrapsPlaced], 'small')) scrapsPlaced++;
    }

    for (let band = 0; band < bands; band++) {
      if (largeBands.has(band)) continue;
      if (!addTransfer(band, 'medium')) addTransfer(band, 'small');
    }

    visibility?.disconnect();
    marks.replaceChildren(fragment);
    for (const mark of marks.children) {
      if (visibility) visibility.observe(mark);
      else mark.dataset.clayVisible = '';
    }
    afterLayout?.();
  }

  function scheduleLayout() {
    if (!frame) frame = requestAnimationFrame(layout);
  }

  scheduleLayout();
  if (kind === 'review') addEventListener('scroll', () => {
    if (stickySpread.matches) scheduleLayout();
  }, { passive: true });
  if (!('ResizeObserver' in window)) {
    addEventListener('resize', scheduleLayout, { passive: true });
  } else {
    const sizes = new ResizeObserver(scheduleLayout);
    sizes.observe(layer);
    for (const element of new Set([...protectedElements, ...routeBlockers])) sizes.observe(element);
  }
  return scheduleLayout;
}
