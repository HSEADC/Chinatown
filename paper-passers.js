const characters = {
  beetle: { label: 'жука-пуговицу', cycle: 320, speed: 210, sway: 3, rhythm: [.09, .43, .52, .87] },
  moth: { label: 'мотылька', cycle: 270, speed: 175, sway: 14 },
  dumpling: { label: 'пельмешек', cycle: 680, speed: 125, sway: 2, rhythm: [0, .28, .36, .81] },
  cork: { label: 'пробку-бочонок', cycle: 420, speed: 190, sway: 4, rhythm: [0, .2, .47, .77] },
  boat: { label: 'кораблик', cycle: 950, speed: 135, sway: 8 },
};

const pressFrames = [[4, 75], [5, 340], [6, 90], [7, 85]];
const blockers = [
  '.home-feature', '.home-friends', '.story-card', '.friends-gallery > li',
  'img', 'svg', '.home-ink', '.review-marker', '.article-tag',
  'a', 'button', 'summary', 'input', 'select', 'textarea',
].join(', ');

function openLanes(paper, { left, top, width, height }, reserved, findOpenPaper, random) {
  const buffer = 8;
  const swayRoom = 17;
  const areas = [...paper.querySelectorAll(blockers)]
    .filter((element) => !element.closest('.paper-clay'))
    .map((element) => element.getBoundingClientRect())
    .filter((rect) => rect.width && rect.height)
    .map((rect) => ({
      x1: rect.left - left - buffer, x2: rect.right - left + buffer,
      y1: rect.top - top - buffer, y2: rect.bottom - top + buffer,
    }));
  if (reserved) areas.push(reserved);
  const wanted = Math.round(Math.min(170, Math.max(108, width * .13)));
  const minimum = width < 600 ? 46 : 62;
  const lanes = new Map();
  const pockets = findOpenPaper(width, height, areas);
  for (const { x1, x2, y1, y2 } of pockets) {
    const start = Math.ceil(y1);
    const gap = Math.floor(y2) - start;
    const size = Math.floor(Math.min(wanted, (x2 - x1) / 2.65, gap - 2 * swayRoom - 16));
    if (size < minimum) continue;

    const rise = Math.min(76, gap - size - 2 * swayRoom);
    const laneHeight = size + rise + 2 * swayRoom;
    const y = start + Math.floor((gap - laneHeight) * random());
    const band = Math.floor((y + laneHeight / 2) / 280);
    const score = size * (.75 + random() / 2) + (x2 - x1) / 28;
    if ((lanes.get(band)?.score ?? 0) >= score) continue;
    lanes.set(band, { score, lane: { x1, x2, y1: y, y2: y + laneHeight, size, rise } });
  }
  if (lanes.size) return [...lanes.values()].map(({ lane }) => lane);

  // Tall, narrow margins also work when the page is filled by stacked cards.
  return pockets.flatMap(({ x1, x2, y1, y2 }) => {
    const size = Math.floor(Math.min(68, x2 - x1 - 8));
    const length = Math.min(280, Math.floor(y2) - Math.ceil(y1));
    if (size < 44 || length < size * 2.8) return [];
    const y = Math.ceil(y1) + Math.floor((Math.floor(y2) - Math.ceil(y1) - length) * random());
    const rise = Math.min(20, x2 - x1 - size - 4);
    return [{ x1, x2, y1: y, y2: y + length, size, rise, vertical: true }];
  });
}

function play(actor, sprite, character, lane, preview, onFinish) {
  let elapsed = 0;
  let pressed = null;
  let lastTime;
  let frame;
  let lastPose = -1;
  const direction = preview || Math.random() < .5 ? 1 : -1;
  const rise = lane.rise * (.6 + .4 * Math.random()) * (Math.random() < .5 ? -1 : 1);

  function draw(pose) {
    if (pose === lastPose) return;
    lastPose = pose;
    sprite.style.transform = `translate(${-(pose % 4) * 25}%, ${-Math.floor(pose / 4) * 50}%)`;
  }

  function tick(now) {
    const dt = document.hidden || document.documentElement.dataset.pageTransition
      ? 0 : Math.min(42, now - (lastTime ?? now));
    lastTime = now;
    if (pressed === null) elapsed += dt;
    const { cycle, speed, sway, rhythm } = character;
    const { size, x1, x2, y1, y2, vertical } = lane;
    const width = x2 - x1;
    const length = vertical ? y2 - y1 : width;
    const steps = elapsed / cycle;
    const pose = Math.floor(steps % 1 * 4);
    const distance = rhythm ? (Math.floor(steps) + rhythm[pose]) * cycle : elapsed;
    const travel = distance * speed / 1000;
    const position = direction === 1 ? travel - size : length - travel;
    const wave = elapsed / (cycle * 2) * Math.PI;
    const wobble = vertical ? Math.min(sway, (width - size) / 8) : sway;
    const drift = (travel / (length + size) - .5) * rise + Math.sin(wave) * wobble;
    const tilt = Math.sin(wave - .7) * (sway / 2);
    if (travel >= length + size) {
      onFinish();
      return;
    }

    const x = vertical ? (width - size) / 2 + drift : position;
    const y = vertical ? position : drift;
    const angle = vertical ? 90 + tilt : tilt;
    actor.style.transform = `translate(${x}px, ${y}px) rotate(${angle}deg) scaleX(${direction})`;
    actor.tabIndex = position >= -size / 3 && position + size / 3 < length ? 0 : -1;

    if (pressed === null) {
      draw(pose);
    } else {
      let remaining = pressed;
      const still = pressFrames.find(([, duration]) => {
        remaining -= duration;
        return remaining < 0;
      });
      if (still) {
        draw(still[0]);
        pressed += dt;
      } else {
        delete actor.dataset.pressed;
        pressed = null;
        draw(pose);
      }
    }
    frame = requestAnimationFrame(tick);
  }

  actor.addEventListener('click', () => {
    if (pressed !== null) return;
    pressed = 0;
    actor.dataset.pressed = '';
  });
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

export function makePaperPassers(layer, motion, findOpenPaper) {
  const requested = new URLSearchParams(location.search).get('passer');
  const preview = Object.hasOwn(characters, requested);
  const art = document.querySelector('#paper-passer-art');
  if (!art || !('IntersectionObserver' in window) || motion.matches
    || (requested && !preview) || (!preview && navigator.connection?.saveData)) return null;

  const paper = layer.parentElement;
  const quote = paper.querySelector('.home-quote');
  const sprites = new Map([...art.content.querySelectorAll('img')].map((image) => [image.dataset.passer, image]));
  const routes = new Map();
  const visible = new Set();
  let layoutKey;
  let remaining = [...sprites.keys()];
  let last;
  let live;
  let loading = false;
  let timer;
  let nextAt = 0;
  let done = false;

  function caterpillarInView() {
    return layer.querySelector('.paper-walker[data-in-view="true"]');
  }

  function finish() {
    if (!live) return;
    live.stop();
    live.actor.remove();
    live = undefined;
    done = preview;
    nextAt = performance.now() + 18000 + Math.random() * 12000;
  }

  async function start() {
    timer = undefined;
    const candidates = [...visible];
    const route = candidates[Math.floor(Math.random() * candidates.length)];
    if (!route || live || loading || done || document.hidden || motion.matches || caterpillarInView()) return;

    const available = [...sprites.keys()];
    const rotation = remaining.length ? remaining : available.filter((name) => name !== last || available.length === 1);
    const name = preview ? requested : rotation[Math.floor(Math.random() * rotation.length)];
    const source = sprites.get(name);
    if (!source) return;
    // Template elements belong to an inert document. Adopt the image before decoding it.
    const sprite = document.importNode(source, true);
    loading = true;
    const ready = await sprite.decode().then(() => true, () => false);
    loading = false;
    if (!ready) {
      sprites.delete(name);
      remaining = remaining.filter((entry) => entry !== name);
      done = preview || !sprites.size;
      schedule();
      return;
    }
    if (!visible.has(route) || document.hidden || motion.matches || caterpillarInView()) {
      schedule();
      return;
    }

    const actor = document.createElement('button');
    actor.type = 'button';
    actor.tabIndex = -1;
    actor.className = 'paper-passer';
    actor.dataset.passer = name;
    actor.setAttribute('aria-label', `Прижать ${characters[name].label}`);
    actor.append(sprite);
    route.append(actor);
    const lane = routes.get(route);
    live = { route, actor, stop: play(actor, sprite, characters[name], lane, preview, () => {
      finish();
      schedule();
    }) };
    remaining = rotation.filter((entry) => entry !== name);
    last = name;
  }

  function schedule() {
    clearTimeout(timer);
    if (caterpillarInView()) {
      finish();
      return;
    }
    if (done || live || loading || !visible.size || document.hidden || motion.matches) return;
    timer = setTimeout(start, Math.max(preview ? 180 : 500, nextAt - performance.now()));
  }

  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting, intersectionRatio } of entries) {
      if (!routes.has(target)) continue;
      if (isIntersecting && intersectionRatio >= .65) visible.add(target);
      else visible.delete(target);
    }
    if (live && !visible.has(live.route)) finish();
    schedule();
  }, { threshold: .65, rootMargin: preview ? '0px' : `-${Math.round(innerHeight * .12)}px 0px` });

  document.addEventListener('visibilitychange', schedule);
  layer.addEventListener('paper-caterpillar-change', schedule);
  motion.addEventListener('change', () => {
    if (motion.matches) finish();
    schedule();
  });

  return function place(dimensions, reserved, random) {
    let lanes = openLanes(paper, dimensions, reserved, findOpenPaper, random);
    if (preview && quote && lanes.length) {
      const rect = quote.getBoundingClientRect();
      const middle = (rect.top + rect.bottom) / 2 - dimensions.top;
      lanes = [lanes.reduce((nearest, lane) => {
        const distance = ({ y1, y2 }) => Math.abs((y1 + y2) / 2 - middle);
        return distance(lane) < distance(nearest) ? lane : nearest;
      })];
    }

    const key = JSON.stringify(lanes);
    if (key === layoutKey) return lanes;
    layoutKey = key;
    finish();
    observer.disconnect();
    visible.clear();
    for (const route of routes.keys()) route.remove();
    routes.clear();
    for (const lane of lanes) {
      const route = document.createElement('div');
      route.className = 'paper-passer-lane';
      route.toggleAttribute('data-vertical', Boolean(lane.vertical));
      route.style.left = `${lane.x1}px`;
      route.style.width = `${lane.x2 - lane.x1}px`;
      route.style.top = `${lane.y1}px`;
      route.style.height = `${lane.y2 - lane.y1}px`;
      route.style.setProperty('--passer-size', `${lane.size}px`);
      layer.append(route);
      routes.set(route, lane);
      observer.observe(route);
    }
    return lanes;
  };
}
