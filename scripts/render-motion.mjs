import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'deliverables/plant-motion-v01');
const config = JSON.parse(readFileSync(join(source, 'motion.json'), 'utf8'));
const output = join(root, 'public/assets/motion');
const work = mkdtempSync(join(tmpdir(), 'cvetuli-motion-'));
const pad = (n) => String(n).padStart(3, '0');
const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');

function ffmpeg(args, input, maxBuffer = 1254 * 1254 * 4) {
  const result = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { input, maxBuffer });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.toString());
  return result.stdout;
}

function palette(rgb) {
  const sums = [0, 0, 0];
  let pixels = 0;
  for (let p = 0; p < rgb.length; p += 3) {
    const color = [rgb[p], rgb[p + 1], rgb[p + 2]];
    // Exclude white board and neutral contact shadows; include mint windows.
    if (Math.max(...color) - Math.min(...color) > 20 && Math.min(...color) < 235) {
      pixels += 1;
      color.forEach((value, channel) => { sums[channel] += value; });
    }
  }
  if (pixels < 500) throw new Error('Could not measure the plant palette');
  return sums.map((sum) => sum / pixels);
}

const sample = (file, filter = '') => ffmpeg(['-i', file, '-vf', [filter, 'scale=128:128'].filter(Boolean).join(','), '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1']);
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const spread = (rows) => [0, 1, 2].map((c) => Math.max(...rows.map((r) => r[c])) - Math.min(...rows.map((r) => r[c])));

function exportCurve(mean, target) {
  // Conventional video color matching, never spatial warping or image blending.
  // Limit correction to 12 code values at a single color anchor per channel.
  // The same white point (252 -> 255) removes the nearly-white board tint.
  return 'curves=' + ['r', 'g', 'b'].map((channel, c) => {
    const corrected = Math.max(mean[c] - 12, Math.min(mean[c] + 12, target[c]));
    return `${channel}='0/0 ${(mean[c] / 255).toFixed(7)}/${(corrected / 255).toFixed(7)} 0.9882352941/1 1/1'`;
  }).join(':');
}

async function masterVideo(file, frames, size) {
  const child = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-video_size', `${size}x${size}`, '-framerate', String(config.fps), '-i', 'pipe:0', '-an', '-c:v', 'ffv1', '-level', '3', file], { stdio: ['pipe', 'ignore', 'inherit'] });
  const finished = once(child, 'close');
  child.stdin.on('error', () => {});
  for (const index of config.sequence) {
    if (!child.stdin.write(frames.get(index))) await once(child.stdin, 'drain');
  }
  child.stdin.end();
  const [code] = await finished;
  if (code !== 0) throw new Error(`Master encoding failed (${code})`);
}

const rgbInput = (size) => ['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-video_size', `${size}x${size}`, '-i', 'pipe:0'];
const videoFilter = (size) => `scale=${size}:${size}:flags=lanczos:in_range=pc:out_range=tv:out_color_matrix=bt709`;
const tags = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
const report = { date: '2026-11-27', fps: config.fps, duration: config.sequence.length / config.fps, frameCount: config.sequence.length, uniquePoses: config.poses.length, sequence: config.sequence, method: 'Generated clay poses, hard cuts, explicit holds, independently generated release poses. No morph, warp, optical flow or dissolve.', postprocess: 'Per-exposure RGB curves capped at 12 code values at each color anchor; white point 252 -> 255; source PNGs untouched.', plants: {} };

try {
  mkdirSync(output, { recursive: true });
  for (const plant of config.plants) {
    const dir = join(output, plant.id);
    mkdirSync(join(dir, 'frames'), { recursive: true });
    const paths = config.poses.map((index) => join(source, plant.id, `frames/${pad(index)}.png`));
    const palettes = paths.map((file) => palette(sample(file)));
    const target = [0, 1, 2].map((channel) => median(palettes.map((row) => row[channel])));
    const frames = new Map();
    const details = [];
    for (const [i, index] of config.poses.entries()) {
      const file = paths[i];
      const png = readFileSync(file);
      const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
      if (width !== config.sourceSize || height !== config.sourceSize) throw new Error(`Wrong source size: ${file}`);
      const filter = exportCurve(palettes[i], target);
      const rgb = ffmpeg(['-i', file, '-vf', filter, '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1']);
      if (rgb.length !== width * height * 3) throw new Error(`Bad frame decode: ${file}`);
      frames.set(index, rgb);
      const jpg = ffmpeg([...rgbInput(width), '-vf', 'scale=768:768:flags=lanczos', '-frames:v', '1', '-c:v', 'mjpeg', '-q:v', '2', '-f', 'image2pipe', 'pipe:1'], rgb);
      writeFileSync(join(dir, `frames/${pad(index)}.jpg`), jpg);
      if (index === 0) writeFileSync(join(dir, 'poster.jpg'), jpg);
      details.push({ index, source: relative(root, file), sha256: sha256(png), filter, before: palettes[i], after: palette(sample(file, filter)) });
    }
    const master = join(work, `${plant.id}.mkv`);
    await masterVideo(master, frames, config.sourceSize);
    const files = {};
    for (const size of [512, 768]) {
      for (const format of ['webm', 'mp4']) {
        const name = `loop-${size}.${format}`;
        const codec = format === 'webm' ? ['-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '29', '-deadline', 'good', '-cpu-used', '3', '-row-mt', '1'] : ['-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-bf', '0', '-movflags', '+faststart'];
        ffmpeg(['-i', master, '-an', '-vf', videoFilter(size), ...codec, '-pix_fmt', 'yuv420p', ...tags, '-r', String(config.fps), join(dir, name)]);
        files[name] = statSync(join(dir, name)).size;
      }
    }
    const hq = join(source, plant.id, 'loop-1254.mp4');
    ffmpeg(['-i', master, '-an', '-vf', videoFilter(config.sourceSize), '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-bf', '0', '-pix_fmt', 'yuv420p', ...tags, '-movflags', '+faststart', hq]);
    report.plants[plant.id] = { target, paletteSpreadBefore: spread(details.map((r) => r.before)), paletteSpreadAfter: spread(details.map((r) => r.after)), files, frames: details };
    console.log(`${plant.id}: ${config.poses.length} poses, ${config.sequence.length} frames, ${config.fps} fps; web ${Math.round(files['loop-768.webm'] / 1000)} kB`);
  }
  const inputs = config.plants.flatMap((plant) => ['-i', join(output, plant.id, 'loop-768.mp4')]);
  const composite = '[0:v]scale=512:512[a];[1:v]scale=512:512[b];[2:v]scale=512:512[c];[a][b][c]hstack=inputs=3[v]';
  ffmpeg([...inputs, '-filter_complex', composite, '-map', '[v]', '-an', '-c:v', 'libx264', '-crf', '18', '-preset', 'slow', '-bf', '0', '-pix_fmt', 'yuv420p', ...tags, '-movflags', '+faststart', join(output, 'comparison.mp4')]);
  ffmpeg(['-i', join(output, 'comparison.mp4'), '-frames:v', '1', '-c:v', 'mjpeg', '-q:v', '2', join(output, 'comparison.jpg')]);
  writeFileSync(join(source, 'render-report.json'), JSON.stringify(report, null, 2) + '\n');
  writeFileSync(join(output, 'manifest.json'), JSON.stringify({ fps: config.fps, duration: report.duration, sequence: config.sequence, poses: config.poses, plants: config.plants.map(({ id, name, latin, gesture, description, sources }) => ({ id, name, latin, gesture, description, sources, files: report.plants[id].files })) }, null, 2) + '\n');
  console.log('Saved motion exports and reproducible render report.');
} finally {
  rmSync(work, { recursive: true, force: true });
}
