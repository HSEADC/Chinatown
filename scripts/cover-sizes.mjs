// These WebP derivatives are checked in, so preview and CI need no image encoder.
export function coverSizes([file, width, , , small]) {
  const candidates = new Map([[width, file]]);
  if (small) candidates.set(small[1], small[0]);
  if (file === 'friends/sock.webp') candidates.set(480, 'home/sock-480.webp');
  if (file === 'friends/matchbox.webp') candidates.set(640, 'friends/matchbox-640.webp');

  for (const size of [120, 240, 480]) {
    if (size >= width || candidates.has(size)) continue;
    candidates.set(size, `covers/${size}/${file}`);
  }
  return [...candidates].sort(([a], [b]) => a - b);
}
