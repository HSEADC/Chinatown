import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const output = join(projectRoot, 'dist');

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const file of ['index.html', 'style.css', 'site-header.css', 'app.js', 'thicket-wall.js', 'articles.html', 'articles.css', 'motion.html', 'motion.css', 'motion.js', 'motion-transport.js', 'passersby.css', 'passersby.js', 'paper-space.js']) {
  await cp(join(projectRoot, file), join(output, file));
}
await cp(join(projectRoot, 'public'), output, { recursive: true });
console.log('Собран статический сайт: dist/');
