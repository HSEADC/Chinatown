import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'deliverables/plant-motion-v01');
const config = JSON.parse(readFileSync(join(source, 'motion.json')));
const originals = process.argv.includes('--source');
const report = { date: '2026-11-27', mode: originals ? 'source PNG' : 'color-matched export JPEG', method: '128px colored-mask symmetric difference / union. Screening only: affected by color, occlusion and legitimate motion; not a botanical or perceptual-quality test.', plants: {} };
for (const plant of config.plants) {
  const masks = config.poses.map((index) => {
    const name = String(index).padStart(3, '0');
    const file = originals ? join(source, plant.id, `frames/${name}.png`) : join(root, `public/assets/motion/${plant.id}/frames/${name}.jpg`);
    const result = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'scale=128:128', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1']);
    if (result.error || result.status !== 0) throw result.error || new Error(result.stderr.toString());
    const rgb = result.stdout;
    const mask = new Uint8Array(128 * 128);
    for (let p = 0; p < mask.length; p++) {
      const r = rgb[p * 3], g = rgb[p * 3 + 1], b = rgb[p * 3 + 2];
      mask[p] = Math.max(r, g, b) - Math.min(r, g, b) > 20 && Math.min(r, g, b) < 235 ? 1 : 0;
    }
    return mask;
  });
  const transitions = config.poses.map((index, i) => {
    const next = (i + 1) % masks.length;
    let difference = 0, union = 0;
    for (let p = 0; p < masks[i].length; p++) {
      if (masks[i][p] !== masks[next][p]) difference++;
      if (masks[i][p] || masks[next][p]) union++;
    }
    return { from: index, to: config.poses[next], maskDifference: difference / union };
  });
  const sorted = [...transitions].sort((a, b) => b.maskDifference - a.maskDifference);
  report.plants[plant.id] = { closing: transitions.at(-1), largest: sorted.slice(0, 5), median: sorted[Math.floor(sorted.length / 2)].maskDifference, transitions };
  console.log(plant.id, JSON.stringify({ closing: transitions.at(-1), largest: sorted.slice(0, 3) }));
}
writeFileSync(join(source, originals ? 'continuity-source.json' : 'continuity-export.json'), JSON.stringify(report, null, 2) + '\n');
