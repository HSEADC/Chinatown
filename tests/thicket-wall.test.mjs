import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { mountDecorativeLoop, mountThicketWall } from '../thicket-wall.js';

function setup({ reduced = false, saveData = false, webm = true, denyPlay = false, picker = false } = {}) {
  const requests = [];
  const motion = Object.assign(new EventTarget(), { matches: reduced });
  const connection = Object.assign(new EventTarget(), { saveData });
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const styles = new Map();
  doc.documentElement = { style: { setProperty: (key, value) => styles.set(key, value) } };
  doc.querySelector = () => ({ getBoundingClientRect: () => ({ height: 82 }) });
  const win = Object.assign(new EventTarget(), { navigator: { connection }, matchMedia: () => motion });
  doc.defaultView = win;
  const observers = new Map();
  win.IntersectionObserver = class {
    constructor(callback, { rootMargin } = {}) { this.margin = rootMargin; observers.set(rootMargin, callback); }
    observe() {}
    disconnect() { observers.delete(this.margin); }
  };

  const attrs = new Map();
  const video = Object.assign(new EventTarget(), {
    dataset: { webm: '/assets/thicket-v3-loop.webm', mp4: '/assets/thicket-v3-loop.mp4' },
    paused: true,
    error: null,
    playbackRate: 1,
    playCalls: 0,
    canPlayType: (type) => type.includes('webm') && !webm ? '' : 'probably',
    hasAttribute: (key) => attrs.has(key),
    removeAttribute: (key) => attrs.delete(key),
    pause() { this.paused = true; },
    load() { this.error = null; if (attrs.has('src')) requests.push(attrs.get('src')); },
    play() {
      this.playCalls += 1;
      if (denyPlay) return Promise.reject(Object.assign(new Error('Autoplay denied'), { name: 'NotAllowedError' }));
      this.paused = false;
      this.dispatchEvent(new Event('playing'));
      return Promise.resolve();
    },
  });
  Object.defineProperty(video, 'src', { get: () => attrs.get('src') || '', set: (value) => attrs.set('src', value) });
  const wall = { ownerDocument: doc, dataset: { state: 'poster' }, querySelector: () => video };
  const button = Object.assign(new EventTarget(), {
    hidden: true,
    toggleAttribute() {},
    setAttribute() {},
  });
  const presented = [];
  const afterImage = Object.assign(new EventTarget(), { complete: false });
  if (picker) video.requestVideoFrameCallback = (callback) => presented.push(callback);
  const cleanup = picker ? mountDecorativeLoop(wall, { button, preloadAhead: 800, afterImage }) : mountThicketWall(wall);
  function intersect(margin, value) {
    observers.get(margin)([{ isIntersecting: value, intersectionRatio: value ? 1 : 0 }]);
  }
  return {
    wall, video, doc, win, motion, connection, requests, styles, cleanup, button, presented, afterImage,
    visible(value) { intersect(undefined, value); },
    nearby(value) { intersect('800px 0px', value); },
    error() { video.error = { code: 3 }; video.dispatchEvent(new Event('error')); },
    hidden(value) { doc.hidden = value; doc.dispatchEvent(new Event('visibilitychange')); },
  };
}

test('the picker preloads after the first cover, keeps its poster until presentation and preserves a manual pause', async () => {
  const c = setup({ picker: true });
  c.nearby(true);
  assert.deepEqual(c.requests, []);
  c.afterImage.complete = true;
  c.afterImage.dispatchEvent(new Event('load'));
  assert.equal(c.requests.length, 1);
  assert.equal(c.video.paused, true);

  c.visible(true);
  await setImmediate();
  assert.equal(c.wall.dataset.state, 'loading');
  assert.equal(c.button.hidden, false);
  c.presented.shift()();
  assert.equal(c.wall.dataset.state, 'playing');

  c.button.dispatchEvent(new Event('click'));
  c.visible(false);
  c.visible(true);
  await setImmediate();
  assert.equal(c.wall.dataset.state, 'paused');
  assert.equal(c.video.paused, true);
  assert.equal(c.requests.length, 1);
  c.button.dispatchEvent(new Event('click'));
  await setImmediate();
  c.presented.shift()();
  assert.equal(c.wall.dataset.state, 'playing');
  c.cleanup();
});

test('poster first; visibility loads WebM once at the original speed', async () => {
  const c = setup();
  assert.deepEqual(c.requests, []);
  assert.equal(c.wall.dataset.state, 'poster');
  assert.equal(c.styles.get('--header-height'), '82px');
  c.visible(true);
  await setImmediate();
  assert.deepEqual(c.requests, ['/assets/thicket-v3-loop.webm']);
  assert.equal(c.wall.dataset.state, 'playing');
  assert.equal(c.video.playbackRate, 1);
  assert.equal(c.video.muted, true);
  c.cleanup();
});

test('unsupported WebM selects only MP4', async () => {
  const c = setup({ webm: false });
  c.visible(true);
  await setImmediate();
  assert.deepEqual(c.requests, ['/assets/thicket-v3-loop.mp4']);
  assert.equal(c.wall.dataset.state, 'playing');
  c.cleanup();
});

test('a WebM decode failure tries MP4; a second failure keeps the poster', async () => {
  const c = setup();
  c.visible(true);
  await setImmediate();
  c.error();
  await setImmediate();
  assert.deepEqual(c.requests, ['/assets/thicket-v3-loop.webm', '/assets/thicket-v3-loop.mp4']);
  assert.equal(c.wall.dataset.state, 'playing');
  c.error();
  await setImmediate();
  assert.equal(c.wall.dataset.state, 'error');
  assert.equal(c.video.src, '');
  c.hidden(true);
  c.hidden(false);
  assert.equal(c.requests.length, 2);
  c.cleanup();
});

test('autoplay denial leaves the poster without downloading another format', async () => {
  const c = setup({ denyPlay: true });
  c.visible(true);
  await setImmediate();
  assert.equal(c.wall.dataset.state, 'blocked');
  assert.equal(c.video.src, '');
  c.hidden(true);
  c.hidden(false);
  c.visible(true);
  await setImmediate();
  assert.deepEqual(c.requests, ['/assets/thicket-v3-loop.webm']);
  c.cleanup();
});

for (const preference of ['reduced', 'saveData']) {
  test(`${preference} prevents any automatic video download`, async () => {
    const c = setup({ [preference]: true });
    c.visible(true);
    await setImmediate();
    assert.deepEqual(c.requests, []);
    assert.equal(c.wall.dataset.state, 'poster');
    const target = preference === 'reduced' ? c.motion : c.connection;
    const key = preference === 'reduced' ? 'matches' : 'saveData';
    target[key] = false;
    target.dispatchEvent(new Event('change'));
    await setImmediate();
    assert.equal(c.wall.dataset.state, 'playing');
    target[key] = true;
    target.dispatchEvent(new Event('change'));
    assert.equal(c.wall.dataset.state, 'poster');
    assert.equal(c.video.paused, true);
    assert.equal(c.video.src, '');
    c.cleanup();
  });
}

test('hidden tabs and offscreen walls pause and resume without a new download', async () => {
  const c = setup();
  c.hidden(true);
  c.visible(true);
  await setImmediate();
  assert.deepEqual(c.requests, []);
  c.hidden(false);
  await setImmediate();
  assert.equal(c.video.paused, false);
  c.hidden(true);
  assert.equal(c.video.paused, true);
  c.hidden(false);
  await setImmediate();
  c.visible(false);
  assert.equal(c.video.paused, true);
  c.visible(true);
  await setImmediate();
  assert.equal(c.video.paused, false);
  assert.equal(c.requests.length, 1);
  c.cleanup();
});

test('visibility changes while play is pending do not start hidden playback', async () => {
  const c = setup();
  c.visible(true);
  c.hidden(true);
  await setImmediate();
  assert.equal(c.video.playCalls, 0);
  assert.equal(c.video.paused, true);
  c.hidden(false);
  await setImmediate();
  assert.equal(c.video.playCalls, 1);
  c.cleanup();
  c.hidden(true);
  c.hidden(false);
  await setImmediate();
  assert.equal(c.wall.dataset.state, 'poster');
  assert.equal(c.video.src, '');
  assert.equal(c.video.playCalls, 1);
});
