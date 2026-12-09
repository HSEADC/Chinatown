const routeBlockers = [
  '.S_Featured', '.S_MaterialRail', '.catalog-form', '.O_MaterialCard', '.O_PickerEntry', '.friends-strip > li',
  '.W_HomeLayout .M_SectionHeading', '.review-marker', '.stage',
  'img', 'svg', 'video', 'canvas', 'iframe',
  'a', 'button', 'summary', 'input', 'select', 'textarea', 'label',
].join(', ');

export function paperRouteBlockers(surface) {
  return [...surface.querySelectorAll(routeBlockers)].filter((element) => !element.closest('.paper-clay, .passer-layer'));
}

export function paperRect(rect, { left, top }, inline = 0, block = inline) {
  return {
    x1: rect.left - left - inline, x2: rect.right - left + inline,
    y1: rect.top - top - block, y2: rect.bottom - top + block,
  };
}

export function measureRouteBlockers(elements, origin, block = 18) {
  // Keep the whole illustration, including its white margins, clear of the sprite.
  return elements.flatMap((element) => [...element.getClientRects()])
    .filter((rect) => rect.width && rect.height)
    .map((rect) => paperRect(rect, origin, 8, block));
}

export function overlaps(a, b) {
  return a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
}

export function nearestFreeTop(box, obstacles, from, to) {
  const height = box.y2 - box.y1;
  const across = obstacles.filter(({ x1, x2 }) => box.x1 < x2 && x1 < box.x2)
    .sort((a, b) => a.y1 - b.y1);
  let start = from;
  let nearest;

  function consider(end) {
    if (end - start < height) return;
    const top = Math.max(start, Math.min(end - height, box.y1));
    if (nearest === undefined || Math.abs(top - box.y1) < Math.abs(nearest - box.y1)) nearest = top;
  }

  for (const { y1, y2 } of across) {
    consider(Math.min(y1, to));
    start = Math.max(start, y2);
    if (start >= to) return nearest;
  }
  consider(to);
  return nearest;
}

export function paperTextLines(surface, origin) {
  const range = document.createRange();
  return [...surface.querySelectorAll('h1, h2, h3, h4, p, blockquote, figcaption')].flatMap((element) => {
    if (element.getBoundingClientRect().height <= 1) return [];
    range.selectNodeContents(element);
    return [...range.getClientRects()].filter((rect) => rect.width && rect.height)
      .map((rect) => paperRect(rect, origin));
  });
}

export function findOpenPaper(width, height, obstacles) {
  const edges = new Set([0, height]);
  for (const { y1, y2 } of obstacles) {
    if (y1 > 0 && y1 < height) edges.add(y1);
    if (y2 > 0 && y2 < height) edges.add(y2);
  }
  const rows = [...edges].sort((a, b) => a - b);
  const sortedObstacles = [...obstacles].sort((a, b) => a.x1 - b.x1);
  const open = [];

  for (let row = 1; row < rows.length; row++) {
    const y1 = rows[row - 1];
    const y2 = rows[row];
    let left = 0;
    for (const rect of sortedObstacles) {
      if (rect.y1 >= y2 || rect.y2 <= y1) continue;
      const right = Math.min(width, rect.x1);
      if (left < right) open.push({ x1: left, x2: right, y1, y2 });
      left = Math.max(left, rect.x2);
    }
    if (left < width) open.push({ x1: left, x2: width, y1, y2 });
  }

  return open;
}

export function paperCrossings({ width, height }, obstacles, text, { wanted, minimum, random, from = 0, to = height }) {
  const end = Math.min(height, to);
  let clearFrom = Math.max(0, from);
  if (clearFrom >= end) return [];
  const across = obstacles.filter(({ x1, x2 }) => x1 < width && x2 > 0).sort((a, b) => a.y1 - b.y1);
  const gaps = [];
  for (const { y1, y2 } of across) {
    if (y1 > clearFrom) gaps.push([clearFrom, Math.min(y1, end)]);
    clearFrom = Math.max(clearFrom, y2);
    if (clearFrom >= end) break;
  }
  if (clearFrom < end) gaps.push([clearFrom, end]);

  const crossings = new Map();
  for (const [first, last] of gaps) {
    const start = Math.ceil(first);
    const space = Math.floor(last) - start;
    const bands = Math.max(1, Math.floor(space / 260));
    for (let band = 0; band < bands; band++) {
      const top = start + Math.round(band * space / bands);
      const gap = start + Math.round((band + 1) * space / bands) - top;
      const size = Math.min(wanted, gap - 4);
      if (size < minimum) continue;
      const swayRoom = Math.min(17, (gap - size) / 4);
      const rise = Math.min(76, gap - size - 2 * swayRoom);
      const laneHeight = Math.ceil(size + rise + 2 * swayRoom);
      const lines = text.filter((line) => overlaps(line, { x1: 0, x2: width, y1: top, y2: top + gap }));
      const line = lines[Math.floor(lines.length * random())];
      const y = line
        ? Math.round(Math.max(top, Math.min(top + gap - laneHeight, (line.y1 + line.y2 - laneHeight) / 2)))
        : top + Math.floor((gap - laneHeight) * random());
      const slot = Math.floor((y + laneHeight / 2) / 240);
      const score = size * (.75 + random() / 2) + (line ? wanted : 0);
      if ((crossings.get(slot)?.score ?? 0) >= score) continue;
      crossings.set(slot, { score, lane: {
        x1: 0, x2: width, y1: y, y2: y + laneHeight, size, rise, swayRoom, crossesText: Boolean(line),
      } });
    }
  }
  return [...crossings.values()].map(({ lane }) => lane);
}
