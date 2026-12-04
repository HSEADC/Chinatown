import assert from 'node:assert/strict';
import test from 'node:test';
import { overlaps, paperCrossings } from '../paper-space.js';

const paper = { width: 400, height: 900 };
const settings = { wanted: 108, minimum: 32, random: () => .5 };

test('crossings span both edges and use the whole rectangle of each image as an obstacle', () => {
  const image = { x1: 120, x2: 300, y1: 200, y2: 550 };
  const cards = { x1: 0, x2: 400, y1: 770, y2: 900 };
  const heading = { x1: 20, x2: 350, y1: 95, y2: 125 };
  const lanes = paperCrossings(paper, [image, cards], [heading], settings);

  assert.equal(lanes.length, 2);
  assert.equal(lanes[0].crossesText, true);
  assert.ok(overlaps(lanes[0], heading));
  for (const lane of lanes) {
    assert.deepEqual([lane.x1, lane.x2], [0, paper.width]);
    assert.ok(!overlaps(lane, image) && !overlaps(lane, cards));
  }
});

test('a pinned image can rule out a crossing and the remaining lane fits in the visible window', () => {
  const portrait = { x1: 40, x2: 225, y1: 160, y2: 680 };
  assert.deepEqual(paperCrossings(paper, [portrait], [], { ...settings, from: 220, to: 680 }), []);

  const lanes = paperCrossings(paper, [portrait], [], { ...settings, from: 540, to: 810 });
  assert.equal(lanes.length, 1);
  assert.ok(lanes[0].y1 >= portrait.y2 && lanes[0].y2 <= 810);
});
