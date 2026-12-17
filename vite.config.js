import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { renderStories, storyPages } from './scripts/render-stories.mjs';
import { renderSiteFooter } from './scripts/site-footer.mjs';
import { renderSitePassers } from './scripts/site-passers.mjs';
import { renderCatalog } from './scripts/render-catalog.mjs';
import { renderDoodles } from './scripts/render-doodles.mjs';
import { renderPicker } from './scripts/render-picker.mjs';
import { renderTypography } from './scripts/render-typography.mjs';
import { renderWallpapers } from './scripts/render-wallpapers.mjs';

export const pages = ['index.html', 'about.html', 'articles.html', 'friends.html', 'search.html', 'pick.html', 'motion.html', 'oxalis.html', 'styleguide.html', 'wallpapers.html', ...storyPages];
const local = { host: '127.0.0.1', port: 4321 };
const transitionPages = pages.filter((page) => page !== 'motion.html' && page !== 'styleguide.html');

export function renderPage(html, page) {
  const content = renderPicker(renderCatalog(html, page), page);
  const illustrated = renderDoodles(page === 'wallpapers.html' ? renderWallpapers(content) : content);
  return renderTypography(renderSitePassers(renderSiteFooter(illustrated, page), page));
}

function siteHtml() {
  const bootstrapPath = new URL('./page-transition-start.js', import.meta.url);
  return {
    name: 'site-html',
    transformIndexHtml: {
      order: 'pre',
      async handler(html, { filename }) {
        const page = pages.find((path) => filename === fileURLToPath(new URL(path, import.meta.url)));
        const content = page ? renderPage(html, page) : html;
        const pageHtml = content.replace(/<img(?=\s|>)(?![^>]*\sdraggable\s*=)/gi, '<img draggable="false"');
        if (!transitionPages.includes(page)) return pageHtml;
        const bootstrap = await readFile(bootstrapPath, 'utf8');
        const prefix = page.includes('/') ? '../' : './';
        const routes = transitionPages.map((route) => prefix + route).join(' ');
        return pageHtml.replace('<meta charset="UTF-8">', `<meta charset="UTF-8">
    <style>html[data-page-transition]{background:#fff}html:is([data-page-transition="pending"],[data-page-transition="ready"],[data-page-transition="wait"]) body{visibility:hidden}</style>
    <script>${bootstrap}</script>
    <meta name="page-transition-routes" content="${routes}">`);
      },
    },
  };
}

export default defineConfig(async () => {
  await renderStories();

  return {
    base: './',
    appType: 'mpa',
    plugins: [siteHtml()],
    server: local,
    preview: local,
    build: {
      rolldownOptions: {
        input: pages.map((page) => fileURLToPath(new URL(page, import.meta.url))),
      },
    },
  };
});
