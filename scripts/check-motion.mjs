import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'deliverables/plant-motion-v01');
const config = JSON.parse(readFileSync(join(source, 'motion.json')));
const render = JSON.parse(readFileSync(join(source, 'render-report.json')));
const manifest = JSON.parse(readFileSync(join(root, 'public/assets/motion/manifest.json')));
const hash = (buffer) => createHash('sha256').update(buffer).digest('hex');
const pad = (n) => String(n).padStart(3, '0');
const checked = [];
const captures = [];

function command(name, args, maxBuffer = 4 * 1024 * 1024) {
  const result = spawnSync(name, args, { maxBuffer });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr.toString());
  return result.stdout;
}

function rgbFrame(file, index) {
  return command('ffmpeg', ['-v', 'error', '-i', file, '-vf', `select=eq(n\\,${index}),scale=128:128`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1']);
}

function corners(rgb) {
  assert.equal(rgb.length, 128 * 128 * 3);
  return [[0, 0], [127, 0], [0, 127], [127, 127]].map(([x, y]) => [...rgb.subarray((y * 128 + x) * 3, (y * 128 + x) * 3 + 3)]);
}

function video(file, size, budget) {
  const info = JSON.parse(command('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=codec_name,codec_type,width,height,r_frame_rate,avg_frame_rate,nb_read_frames,pix_fmt,color_space,color_range:format=duration', '-of', 'json', file]));
  assert.equal(info.streams.length, 1, 'Only one silent video stream');
  const stream = info.streams[0];
  assert.equal(stream.codec_type, 'video');
  assert.equal(stream.width, size[0]); assert.equal(stream.height, size[1]);
  assert.equal(stream.r_frame_rate, '12/1'); assert.equal(stream.avg_frame_rate, '12/1');
  assert.equal(Number(stream.nb_read_frames), 36);
  assert(Math.abs(Number(info.format.duration) - 3) < 0.002);
  assert.equal(stream.pix_fmt, 'yuv420p'); assert.equal(stream.color_space, 'bt709');
  const bytes = statSync(file).size;
  assert(bytes < budget, `File too large: ${file}`);
  // Decode the complete stream, not just metadata.
  command('ffmpeg', ['-v', 'error', '-i', file, '-f', 'null', '-']);
  checked.push({ file: relative(root, file), bytes, ...stream, duration: Number(info.format.duration) });
}

assert.equal(config.fps, 12);
assert.equal(config.sequence.length, 36);
assert.equal(config.poses.length, 24);
assert.equal(new Set(config.poses).size, 24);
assert.equal(config.sequence[0], config.sequence.at(-1));
assert(config.sequence.every((n) => config.poses.includes(n)));
assert.deepEqual(config.sequence, manifest.sequence);
assert.equal(config.plants.length, 3);

for (const plant of config.plants) {
  const decodedPoseHashes = new Set();
  for (const frame of render.plants[plant.id].frames) {
    const file = join(root, frame.source);
    assert.equal(hash(readFileSync(file)), frame.sha256, `Modified source PNG: ${frame.source}`);
    const generation = JSON.parse(readFileSync(join(source, plant.id, `frames/${pad(frame.index)}.generation.json`)));
    assert.equal(generation.index, frame.index); assert.equal(generation.method, 'built-in image_gen');
    assert(statSync(join(source, `prompts/${plant.id}-${pad(frame.index)}.txt`)).size > 500);
    assert(statSync(join(root, `public/assets/motion/${plant.id}/frames/${pad(frame.index)}.jpg`)).size > 1000);
    const decoded = rgbFrame(join(root, `public/assets/motion/${plant.id}/frames/${pad(frame.index)}.jpg`), 0);
    decodedPoseHashes.add(hash(decoded));
    assert(corners(decoded).flat().every((value) => value >= 252), 'Poster/frame corners must remain white');
  }
  assert.equal(render.plants[plant.id].frames.length, 24);
  assert.equal(new Set(render.plants[plant.id].frames.map((frame) => frame.sha256)).size, 24, 'Each pose must be a distinct generated exposure');
  assert.equal(decodedPoseHashes.size, 24, 'Decoded exposure content must be distinct, not just PNG metadata');
  for (const size of [512, 768]) {
    for (const format of ['webm', 'mp4']) {
      const file = join(root, `public/assets/motion/${plant.id}/loop-${size}.${format}`);
      video(file, [size, size], format === 'webm' ? 800_000 : 1_500_000);
    }
  }
  video(join(source, plant.id, 'loop-1254.mp4'), [1254, 1254], 5_000_000);
  const file = join(root, `public/assets/motion/${plant.id}/loop-768.mp4`);
  const first = rgbFrame(file, 0), last = rgbFrame(file, 35);
  const white = corners(first);
  assert(white.flat().every((value) => value >= 252), 'Video corners must remain white');
  let difference = 0;
  for (let p = 0; p < first.length; p++) difference += Math.abs(first[p] - last[p]);
  difference /= first.length;
  assert(difference < 1, 'Loop boundary differs beyond compression tolerance');
  captures.push({ plant: plant.id, corners: white, firstLastMeanAbsoluteDifference: difference });
}
video(join(root, 'public/assets/motion/comparison.mp4'), [1536, 512], 3_000_000);
const provenance = JSON.parse(readFileSync(join(source, 'provenance.json')));
for (const file of provenance.files) assert.equal(hash(readFileSync(join(source, file.copy))), file.sha256, `Changed imported reference: ${file.copy}`);
writeFileSync(join(source, 'verification.json'), JSON.stringify({ date: '2026-11-27', checkedVideos: checked.length, sourcePNGs: config.poses.length * config.plants.length, framesPerVideo: 36, fps: 12, duration: 3, captures, files: checked, scope: 'Encoding, source integrity, manifests, corners, loop boundary. Botanical continuity assessed visually; no expert review.' }, null, 2) + '\n');
console.log(`Проверены ${checked.length} видео: 12 fps, 36 кадров, 3 с, полное декодирование, без звука, размеры и бюджеты. 72 разных изображения, их исходные PNG и импортированные эталоны проверены. Стык цикла и белые углы в допуске.`);
