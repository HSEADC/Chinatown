import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { materials } from '../content/catalog.mjs';
import { pages } from '../vite.config.js';
import { renderStories } from './render-stories.mjs';
import { renderSiteFooter } from './site-footer.mjs';
import { renderSitePassers } from './site-passers.mjs';
import { renderCatalog } from './render-catalog.mjs';
import { renderPicker } from './render-picker.mjs';

const checkBuild = process.argv.includes('--dist');
const root = new URL(checkBuild ? '../dist/' : '../', import.meta.url);
const assets = new URL(checkBuild ? 'assets/' : 'public/assets/', root);
const site = new URL(checkBuild ? 'http://localhost/Chinatown/' : 'http://localhost/');
const pageIds = new Map();
const pageContents = new Map();
const localFiles = new Set();
const pagesWithoutPicker = new Set(['about.html', 'styleguide.html', 'pick.html']);
const materialBySlug = new Map(materials.map((material) => [material.slug, material]));
for (const { kind, slug, related = [] } of materials) {
  for (const next of related) {
    const material = materialBySlug.get(next);
    assert(material && (material.kind === 'article') === (kind === 'article'), `Related material ${next} is outside the section of ${slug}`);
  }
}
if (!checkBuild) await renderStories();

for (const page of pages) {
  const source = await readFile(new URL(page, root), 'utf8');
  const html = checkBuild ? source : renderSitePassers(renderSiteFooter(renderPicker(renderCatalog(source, page), page), page), page);
  assert.equal([...html.matchAll(/\bdata-pick-entry\b/g)].length, pagesWithoutPicker.has(page) ? 0 : 1, `Picker links in ${page}`);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
  assert.equal(new Set(ids).size, ids.length, `Duplicate HTML ids in ${page}`);
  pageIds.set(page, new Set(ids));
  pageContents.set(page, html);
  assert(!/figma\.com\/api\/mcp\/asset|\/Users\/|\.\.\/\.\.\//.test(html), `External project dependency in ${page}`);
}

// Section icons and images in the recommendation rail do not illustrate the article.
for (const { kind, slug, href, cover } of materials) {
  if (kind !== 'article') continue;
  assert(cover && !materials.some((other) => other.slug !== slug && other.cover?.[0] === cover[0]), `Missing or shared cover in ${slug}`);
  const article = pageContents.get(href).match(/<article\b[^>]*>([\s\S]*?)<\/article>/)?.[1] ?? '';
  const figures = [...article.matchAll(/<figure class="editorial-story__(cover|illustration)">\s*(<img\b[^>]*>)/g)];
  assert.equal(figures.filter(([, role]) => role === 'cover').length, 1, `Cover in ${href}`);
  const inside = figures.filter(([, role]) => role === 'illustration');
  assert(inside.length >= 2 && inside.length <= 3, `Expected 2–3 illustrations inside ${href}`);
  const sources = figures.map(([, , img]) => {
    assert(/\balt="[^"]+"/.test(img), `Missing illustration description in ${href}`);
    return img.match(/\bsrc="([^"]+)"/)[1];
  });
  assert.equal(new Set(sources).size, figures.length, `Repeated illustration in ${href}`);
}

for (const [page, html] of pageContents) {
  const paths = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map(([, href]) => href);
  for (const [, path] of html.matchAll(/\bdata-(?:mobile-)?(?:webm|mp4)="([^"]+)"/g)) paths.push(path);
  for (const [, set] of html.matchAll(/\bsrcset="([^"]+)"/g)) {
    for (const item of set.split(',')) paths.push(item.trim().split(/\s+/)[0]);
  }

  for (const href of paths) {
    const url = new URL(href, new URL(page, site));
    if (url.origin !== site.origin) continue;
    assert(url.pathname.startsWith(site.pathname), `Link leaves the site's base path: ${href} in ${page}`);
    const target = url.pathname.slice(site.pathname.length) || 'index.html';
    if (url.hash) assert(pageIds.get(target)?.has(url.hash.slice(1)), `Missing anchor ${href} in ${page}`);
    localFiles.add(target);
  }
}

if (!checkBuild) {
  for (const file of ['style.css', 'site-header.css', 'ui-controls.css', 'typography.css', 'plant-review.css', 'home.css', 'paper-clay.css', 'articles.css', 'friends.css', 'motion.css', 'site-motion.css', 'page-transition.css', 'app.js', 'home.js', 'paper-clay.js', 'paper-walker.js', 'paper-passers.js', 'paper-space.js', 'site-motion.js', 'site-clock.js', 'thicket-wall.js', 'motion.js', 'motion-transport.js', 'passersby.css', 'passersby.js']) {
    const content = await readFile(new URL(file, root), 'utf8');
    assert(!/figma\.com\/api\/mcp\/asset|\/Users\/|\.\.\/\.\.\//.test(content), `External project dependency in ${file}`);
    for (const [, path] of content.matchAll(/\burl\("\/([^"]+)"\)/g)) localFiles.add(path);
  }
}

localFiles.add('assets/passersby/lesha.webp');
for (const path of localFiles) {
  const file = path.startsWith('assets/') ? new URL(path.slice('assets/'.length), assets) : new URL(path, root);
  assert((await stat(file)).size > 0, `Missing or empty file: ${path}`);
}

const manifest = JSON.parse(await readFile(new URL('motion/manifest.json', assets), 'utf8'));
for (const plant of manifest.plants) {
  for (const name of ['poster.jpg', ...Object.keys(plant.files)]) assert((await stat(new URL(`motion/${plant.id}/${name}`, assets))).size > 0);
}

console.log(`Проверены ${checkBuild ? 'страницы сборки в /Chinatown/' : 'страницы проекта'} (${pages.length}), локальные ресурсы (${localFiles.size}), ссылки, якоря и манифест анимаций.`);
