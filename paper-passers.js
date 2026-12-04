import { overlaps, paperCrossings, paperTextLines } from './paper-space.js';

const characters = {
  beetle: { label: 'жука-пуговицу', cycle: 320, speed: 210, sway: 3, rhythm: [.09, .43, .52, .87] },
  moth: { label: 'мотылька', cycle: 270, speed: 175, sway: 14 },
  dumpling: { label: 'пельмешек', cycle: 680, speed: 125, sway: 2, rhythm: [0, .28, .36, .81] },
  cork: { label: 'пробку-бочонок', cycle: 420, speed: 190, sway: 4, rhythm: [0, .2, .47, .77], rotation: 90 },
  boat: { label: 'кораблик', cycle: 950, speed: 135, sway: 8 },
};

const pressFrames = [[4, 75], [5, 340], [6, 90], [7, 85]];

function play(actor, sprite, character, lane, preview, onFinish) {
  let elapsed = 0;
  let pressed = null;
  let lastTime;
  let frame;
  let lastPose = -1;
  const direction = preview || Math.random() < .5 ? 1 : -1;
  const rise = lane.rise * (.6 + .4 * Math.random()) * (Math.random() < .5 ? -1 : 1);
  const { cycle, speed, sway, rhythm, rotation = 0 } = character;
  const { size, x2: length, swayRoom } = lane;
  const wobble = Math.min(sway, swayRoom * .75);

  function draw(pose) {
    if (pose === lastPose) return;
    lastPose = pose;
    sprite.style.transform = `translate(${-(pose % 4) * 25}%, ${-Math.floor(pose / 4) * 50}%)`;
  }

  function tick(now) {
    const dt = document.hidden || document.documentElement.dataset.pageTransition
      ? 0 : Math.max(0, Math.min(42, now - (lastTime ?? now)));
    lastTime = now;
    if (pressed === null) elapsed += dt;
    const steps = elapsed / cycle;
    const pose = Math.floor(steps % 1 * 4);
    const distance = rhythm ? (Math.floor(steps) + rhythm[pose]) * cycle : elapsed;
    const travel = distance * speed / 1000;
    const position = direction === 1 ? travel - size - 4 : length + 4 - travel;
    const wave = elapsed / (cycle * 2) * Math.PI;
    const progress = Math.min(1, travel / (length + size + 8));
    const drift = (progress - .5) * rise + Math.sin(wave) * wobble;
    const tilt = Math.sin(wave - .7) * wobble / 4;
    if (progress === 1) {
      onFinish();
      return;
    }

    actor.style.transform = `translate(${position}px, ${drift}px) rotate(${rotation + tilt}deg) scaleX(${direction})`;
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
  tick(performance.now());
  return () => cancelAnimationFrame(frame);
}

export function makePaperPassers(layer, motion) {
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

  function canStart() {
    return !document.hidden && !motion.matches && !document.documentElement.dataset.pageTransition
      && !caterpillarInView() && !paper.querySelector('.passer-layer');
  }

  function finish() {
    if (!live) return;
    live.stop();
    if (live.retired) removeRoute(live.route);
    else live.actor.remove();
    live = undefined;
    done = preview;
    nextAt = performance.now() + 18000 + Math.random() * 12000;
  }

  async function start() {
    timer = undefined;
    const textRoutes = [...visible].filter((route) => routes.get(route).crossesText);
    const candidates = textRoutes.length ? textRoutes : [...visible];
    const route = candidates[Math.floor(Math.random() * candidates.length)];
    if (!route || live || loading || done || !canStart()) return;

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
    if (!visible.has(route) || !canStart()) {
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
    if (done || live || loading || !visible.size || !canStart()) return;
    timer = setTimeout(start, Math.max(preview ? 180 : 500, nextAt - performance.now()));
  }

  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting, intersectionRatio } of entries) {
      if (!routes.has(target)) continue;
      if (isIntersecting && intersectionRatio >= .65) visible.add(target);
      else visible.delete(target);
      if (live?.route === target && !isIntersecting) finish();
    }
    schedule();
  }, { threshold: [0, .65] });

  function removeRoute(route) {
    observer.unobserve(route);
    visible.delete(route);
    routes.delete(route);
    route.remove();
  }

  document.addEventListener('visibilitychange', schedule);
  document.addEventListener('page-transition-end', schedule);
  layer.addEventListener('paper-caterpillar-change', schedule);
  paper.addEventListener('stone-passer-end', schedule);
  motion.addEventListener('change', () => {
    if (motion.matches) finish();
    schedule();
  });

  return function place(dimensions, obstacles, random, visibleWindow) {
    const wanted = Math.round(Math.min(170, Math.max(108, dimensions.width * .13)));
    let lanes = paperCrossings(dimensions, obstacles, paperTextLines(paper, dimensions), {
      wanted, minimum: dimensions.width < 600 ? 32 : 44, random, ...visibleWindow,
    });
    if (preview && quote && lanes.length) {
      const rect = quote.getBoundingClientRect();
      const middle = (rect.top + rect.bottom) / 2 - dimensions.top;
      lanes = [lanes.reduce((nearest, lane) => {
        const distance = ({ y1, y2 }) => Math.abs((y1 + y2) / 2 - middle);
        return distance(lane) < distance(nearest) ? lane : nearest;
      })];
    }

    let running = live && routes.get(live.route);
    if (running && (running.x2 !== dimensions.width || obstacles.some((obstacle) => overlaps(obstacle, running)))) {
      finish();
      running = undefined;
    }
    const key = JSON.stringify(lanes);
    const reserved = running ? [...lanes, running] : lanes;
    if (key === layoutKey) return reserved;
    layoutKey = key;
    for (const route of routes.keys()) {
      if (route !== live?.route) removeRoute(route);
    }
    if (live) live.retired = true;
    for (const lane of lanes) {
      const route = document.createElement('div');
      route.className = 'paper-passer-lane';
      route.style.top = `${lane.y1}px`;
      route.style.height = `${lane.y2 - lane.y1}px`;
      route.style.setProperty('--passer-size', `${lane.size}px`);
      layer.append(route);
      routes.set(route, lane);
      observer.observe(route);
    }
    return reserved;
  };
}
