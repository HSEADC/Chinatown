const characters = {
  beetle: { label: 'жука-пуговицу', cycle: 320, speed: 210, sway: 3, rhythm: [.09, .43, .52, .87] },
  moth: { label: 'мотылька', cycle: 270, speed: 175, sway: 14 },
  dumpling: { label: 'пельмешек', cycle: 680, speed: 125, sway: 2, rhythm: [0, .28, .36, .81] },
  cork: { label: 'пробку-бочонок', cycle: 420, speed: 190, sway: 4, rhythm: [0, .2, .47, .77] },
  boat: { label: 'кораблик', cycle: 950, speed: 135, sway: 8 },
};

const pressFrames = [[4, 75], [5, 340], [6, 90], [7, 85]];
const clearance = 17;

function openLanes(blockers, { top, width, height }, reserved) {
  const areas = blockers.map((element) => element.getBoundingClientRect())
    .filter((rect) => rect.width && rect.height)
    .map((rect) => ({ y1: rect.top - top, y2: rect.bottom - top }));
  if (reserved) areas.push(reserved);
  areas.push({ y1: height, y2: height });
  areas.sort((a, b) => a.y1 - b.y1);

  const wanted = Math.round(Math.min(170, Math.max(108, width * .13)));
  const lanes = [];
  let end = 0;
  for (const { y1, y2 } of areas) {
    const gap = Math.min(height, y1) - end;
    const size = Math.min(wanted, Math.floor(gap - clearance * 2));
    if (size >= 76) {
      const laneHeight = size + clearance * 2;
      const y = Math.round(end + (gap - laneHeight) / 2);
      lanes.push({ x1: 0, x2: width, y1: y, y2: y + laneHeight, size });
    }
    end = Math.max(end, y2);
  }
  return lanes;
}

function play(actor, sprite, character, lane, onFinish) {
  let elapsed = 0;
  let pressed = null;
  let lastTime;
  let frame;
  let lastPose = -1;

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
    const { size, x2: width } = lane;
    const steps = elapsed / cycle;
    const pose = Math.floor(steps % 1 * 4);
    const distance = rhythm ? (Math.floor(steps) + rhythm[pose]) * cycle : elapsed;
    const x = distance * speed / 1000 - size;
    const wave = elapsed / (cycle * 2) * Math.PI;
    const y = Math.sin(wave) * sway;
    const tilt = Math.sin(wave - .7) * (sway / 2);
    if (x >= width) {
      onFinish();
      return;
    }

    actor.style.transform = `translate(${x}px, ${y}px) rotate(${tilt}deg)`;
    actor.tabIndex = x >= -size / 3 && x + size / 3 < width ? 0 : -1;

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

export function makePaperPassers(layer, motion) {
  const requested = new URLSearchParams(location.search).get('passer');
  const preview = Object.hasOwn(characters, requested);
  const art = document.querySelector('#paper-passer-art');
  if (!art || !('IntersectionObserver' in window) || motion.matches
    || (requested && !preview) || (!preview && navigator.connection?.saveData)) return null;

  const home = layer.parentElement;
  const quote = home.querySelector('.home-quote');
  const blockers = [...home.querySelectorAll('.home-feature, .home-friends, .home-editorial__cover, a, button')];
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
    return layer.querySelector('.paper-walker[data-walking][data-in-view="true"]');
  }

  function finish() {
    if (!live) return;
    live.stop();
    live.actor.remove();
    live = undefined;
    done = preview;
    nextAt = performance.now() + 18000 + Math.random() * 12000;
    layer.dispatchEvent(new Event('paper-passer-idle'));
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
    live = { route, actor, stop: play(actor, sprite, characters[name], lane, finish) };
    remaining = rotation.filter((entry) => entry !== name);
    last = name;
  }

  function schedule() {
    clearTimeout(timer);
    if (done || live || loading || !visible.size || document.hidden || motion.matches || caterpillarInView()) return;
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
  layer.addEventListener('paper-passer-idle', schedule);
  motion.addEventListener('change', () => {
    if (motion.matches) finish();
    schedule();
  });

  return function place(dimensions, reserved) {
    let lanes = openLanes(blockers, dimensions, reserved);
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
