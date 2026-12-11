import { firstPressPose, pressDurations } from './clay-press.js';
import { nearestFreeTop, overlaps, paperCrossings, paperRect, paperTextLines } from './paper-space.js';

const characters = {
  beetle: { label: 'жука-пуговицу', cycle: 320, speed: 210, sway: 3, rhythm: [.09, .43, .52, .87] },
  moth: { label: 'мотылька', cycle: 270, speed: 175, sway: 14, fixedLight: true },
  dumpling: { label: 'пельмешек', cycle: 680, speed: 125, sway: 2, rhythm: [0, .28, .36, .81] },
  cork: { label: 'пробку-бочонок', cycle: 420, speed: 190, sway: 4, rhythm: [0, .2, .47, .77], fixedLight: true },
  boat: { label: 'кораблик', cycle: 950, speed: 135, sway: 8 },
  // Match the head during the tuck and the tail during the reach.
  caterpillar: { cycle: 510, stride: 38 / 160, poseOffsets: [0, .04375, .08125, .13125, .2, .24375], sway: 3, fixedLight: true },
};
const previews = {
  'boat-group': { ...characters.boat, label: 'группу корабликов', fixedLight: true, count: 3 },
};
const previewAliases = new Map([['moth-v2', 'moth'], ['cork-v2', 'cork']]);

function play(actor, sprites, character, lane, direction, inView, onFinish, canStep) {
  let elapsed = 0;
  let pressed = null;
  let hovered = false;
  let lastTime;
  let frame;
  const rise = lane.rise * (.6 + .4 * Math.random()) * (Math.random() < .5 ? -1 : 1);
  const { cycle, speed, sway, rhythm, fixedLight, poseOffsets, stride, label } = character;
  const poses = poseOffsets?.length ?? 4;
  const { size, x2: length, swayRoom } = lane;
  const wobble = Math.min(sway, swayRoom * .75);
  const cadence = size * .82;
  const formation = (sprites.length - 1) * cadence;
  const actorWidth = size + formation;
  const start = direction === 1 ? -actorWidth - 4 : length + 4;
  actor.style.inlineSize = `${actorWidth}px`;

  function draw(pose, synchronized = false) {
    for (const [index, sprite] of sprites.entries()) {
      const current = synchronized ? pose : (pose + index) % poses;
      if (sprite.dataset.pose === String(current)) continue;
      sprite.dataset.pose = current;
      sprite.style.transform = `translate(${-(current % poses) * 100 / poses}%, ${-Math.floor(current / poses) * 50}%)`;
    }
  }

  function poseAt(time) {
    const steps = time / cycle;
    const pose = Math.floor(steps % 1 * poses);
    const distance = rhythm ? (Math.floor(steps) + rhythm[pose]) * cycle : time;
    const travel = poseOffsets ? size * (Math.floor(steps) * stride + poseOffsets[pose]) : distance * speed / 1000;
    const position = start + travel * direction;
    const wave = time / (cycle * 2) * Math.PI;
    const progress = Math.min(1, travel / (length + actorWidth + 8));
    const drift = (progress - .5) * rise + Math.sin(wave) * wobble;
    const tilt = fixedLight ? 0 : Math.sin(wave - .7) * wobble / 4;
    return { position, drift, tilt, pose };
  }

  let current = poseAt(elapsed);
  function tick(now) {
    const dt = document.hidden || !inView() || document.documentElement.dataset.pageTransition
      ? 0 : Math.max(0, Math.min(42, now - (lastTime ?? now)));
    lastTime = now;
    if (dt && pressed === null && !hovered && !actor.matches(':focus-visible')) {
      const next = poseAt(elapsed + dt);
      if (!canStep || canStep(current, next, actorWidth)) {
        elapsed += dt;
        current = next;
      }
    }

    const { position, drift, tilt, pose } = current;
    if (direction === 1 ? position >= lane.x2 + 4 : position + actorWidth <= -4) {
      onFinish();
      return;
    }

    actor.style.transform = `translate(${position}px, ${drift}px) rotate(${tilt}deg) scaleX(${direction})`;
    if (label) actor.tabIndex = position >= 0 && position + actorWidth <= lane.x2 ? 0 : -1;

    if (pressed === null) {
      draw(hovered ? firstPressPose : pose, hovered);
    } else {
      let remaining = pressed;
      const still = pressDurations.findIndex((duration) => {
        remaining -= duration;
        return remaining < 0;
      });
      if (still !== -1) {
        draw(firstPressPose + still, true);
        pressed += dt;
      } else {
        delete actor.dataset.pressed;
        pressed = null;
        draw(pose);
      }
    }
    frame = requestAnimationFrame(tick);
  }

  if (label) {
    actor.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse' && pressed === null) hovered = true;
    });
    actor.addEventListener('pointerleave', () => { hovered = false; });
    actor.addEventListener('click', () => {
      if (pressed !== null) return;
      hovered = false;
      pressed = 0;
      actor.dataset.pressed = '';
    });
  }
  tick(performance.now());
  return () => cancelAnimationFrame(frame);
}

export function makePaperPassers(layer, motion) {
  const params = new URLSearchParams(location.search);
  const passer = params.get('passer');
  const requested = previewAliases.get(passer) ?? passer;
  const preview = Object.hasOwn(characters, requested) || Object.hasOwn(previews, requested);
  const previewSide = params.get('side');
  const art = document.querySelector('#paper-passer-art');
  if (!art || !('IntersectionObserver' in window) || motion.matches
    || (requested && !preview) || (!preview && navigator.connection?.saveData)) return null;

  const paper = layer.parentElement;
  const review = paper.dataset.paperClay === 'review';
  const frog = paper.querySelector('#frog-quote');
  const sprites = new Map([...art.content.querySelectorAll('img')].map((image) => [image.dataset.passer, image]));
  const routes = new Map();
  const visible = new Set();
  let layoutKey;
  let anchor;
  let blockers = [];
  let remaining = Object.keys(characters);
  const onScreen = new Set();
  let last;
  let live;
  let loading = false;
  let timer;
  let nextAt = 0;
  let done = false;

  function canStart() {
    return !document.hidden && !motion.matches && !document.documentElement.dataset.pageTransition
      && !paper.querySelector('.passer-layer');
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

  function canStep(current, next, width) {
    const lane = routes.get(live.route);
    const center = live.top + (lane.y2 - lane.y1) / 2;
    const halfHeight = live.halfHeight;
    // Test the swept area so a stop-motion step cannot jump across a narrow obstacle.
    const step = {
      x1: Math.min(current.position, next.position),
      x2: Math.max(current.position, next.position) + width,
      y1: center + Math.min(current.drift, next.drift) - halfHeight,
      y2: center + Math.max(current.drift, next.drift) + halfHeight,
    };
    return !blockers.some((obstacle) => overlaps(step, obstacle));
  }

  function updateReviewRoute(dimensions, lane, window) {
    lane.x2 = dimensions.width;
    const pinned = window?.anchor;
    // Keep the lane in the left sheet's coordinates for as long as that sheet is sticky.
    if (pinned !== undefined && live.pinnedTop === undefined) live.pinnedTop = live.top - pinned;
    let top = pinned === undefined ? live.top : pinned + live.pinnedTop;
    const actor = paperRect(live.actor.getBoundingClientRect(), dimensions);
    const offset = top - live.top;
    actor.y1 += offset;
    actor.y2 += offset;

    if (blockers.some((obstacle) => overlaps(actor, obstacle))) {
      const freeTop = nearestFreeTop(actor, blockers,
        Math.max(0, window?.from ?? -dimensions.top),
        Math.min(dimensions.height, window?.to ?? innerHeight - dimensions.top));
      if (freeTop !== undefined) top += freeTop - actor.y1;
    }

    live.top = top;
    live.pinnedTop = pinned === undefined ? undefined : top - pinned;
    live.route.style.top = `${top}px`;
  }

  async function start() {
    timer = undefined;
    const textRoutes = [...visible].filter((route) => routes.get(route).crossesText);
    const candidates = textRoutes.length ? textRoutes : [...visible];
    const route = candidates[Math.floor(Math.random() * candidates.length)];
    if (!route || live || loading || done || !canStart()) return;

    const available = Object.keys(characters).filter((name) => sprites.has(name));
    const rotation = remaining.length ? remaining : available.filter((name) => name !== last || available.length === 1);
    const name = preview ? requested : rotation[Math.floor(Math.random() * rotation.length)];
    const source = sprites.get(name === 'boat-group' ? 'boat' : name);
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

    const character = previews[name] ?? characters[name];
    const actor = document.createElement(character.label ? 'button' : 'div');
    if (character.label) {
      actor.type = 'button';
      actor.tabIndex = -1;
      actor.setAttribute('aria-label', `Прижать ${character.label}`);
    } else {
      actor.setAttribute('aria-hidden', 'true');
    }
    actor.className = 'paper-passer';
    actor.dataset.passer = name;
    const lane = routes.get(route);
    const count = character.count ?? 1;
    const frames = [sprite];
    for (let index = 0; index < count; index++) {
      if (index > 0) frames.push(sprite.cloneNode());
      const crop = document.createElement('span');
      crop.className = 'paper-passer__crop';
      crop.style.left = `${index * lane.size * .82}px`;
      crop.append(frames[index]);
      actor.append(crop);
    }
    route.append(actor);
    const direction = (preview ? previewSide !== 'right' : Math.random() < .5) ? 1 : -1;
    live = { route, actor, top: lane.y1, halfHeight: actor.offsetHeight / 2, pinnedTop: anchor === undefined ? undefined : lane.y1 - anchor };
    live.stop = play(actor, frames, character, lane, direction, () => onScreen.has(route), () => {
      finish();
      schedule();
    }, review ? canStep : undefined);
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
      if (isIntersecting) onScreen.add(target);
      else onScreen.delete(target);
      if (isIntersecting && intersectionRatio >= .65) visible.add(target);
      else visible.delete(target);
      if (live?.route === target && !isIntersecting && !preview && !review && document.activeElement !== live.actor) finish();
    }
    schedule();
  }, { threshold: [0, .65] });

  function removeRoute(route) {
    observer.unobserve(route);
    visible.delete(route);
    onScreen.delete(route);
    routes.delete(route);
    route.remove();
  }

  document.addEventListener('visibilitychange', schedule);
  document.addEventListener('page-transition-end', schedule);
  paper.addEventListener('stone-passer-end', schedule);
  motion.addEventListener('change', () => {
    if (motion.matches) finish();
    schedule();
  });

  return function place(dimensions, obstacles, random, visibleWindow) {
    anchor = visibleWindow?.anchor;
    blockers = obstacles;
    const wanted = Math.round(Math.min(170, Math.max(108, dimensions.width * .13)));
    const minimum = dimensions.width < 600 || (preview && frog) ? 32 : 44;
    let lanes = paperCrossings(dimensions, obstacles, paperTextLines(paper, dimensions), {
      wanted, minimum, random, ...visibleWindow,
    });
    if (preview && frog && lanes.length) {
      const rect = frog.getBoundingClientRect();
      const middle = (rect.top + rect.bottom) / 2 - dimensions.top;
      lanes = [lanes.reduce((nearest, lane) => {
        const distance = ({ y1, y2 }) => Math.abs((y1 + y2) / 2 - middle);
        return distance(lane) < distance(nearest) ? lane : nearest;
      })];
    }

    let running = live && routes.get(live.route);
    if (running && review) {
      updateReviewRoute(dimensions, running, visibleWindow);
    } else if (running && (running.x2 !== dimensions.width || obstacles.some((obstacle) => overlaps(obstacle, running)))) {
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
