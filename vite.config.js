import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { renderStories, storyPages } from './scripts/render-stories.mjs';

export const pages = ['index.html', 'about.html', 'articles.html', 'friends.html', 'motion.html', 'oxalis.html', 'styleguide.html', ...storyPages];
const local = { host: '127.0.0.1', port: 4321 };

export default defineConfig(async () => {
  await renderStories();

  return {
    base: './',
    appType: 'mpa',
    server: local,
    preview: local,
    build: {
      rolldownOptions: {
        input: pages.map((page) => fileURLToPath(new URL(page, import.meta.url))),
      },
    },
  };
});
