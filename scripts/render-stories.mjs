import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { stories } from '../content/friend-stories.mjs';

const root = new URL('../', import.meta.url);
const bySlug = new Map(stories.map((story) => [story.slug, story]));

const pathFor = ({ file, slug }) => file ?? `stories/${slug}.html`;
export const storyPages = stories.map(pathFor);

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function renderStory(story) {
  const { title, lead, opening, category, sections, cover, related } = story;
  const base = story.file ? './' : '../';
  const hub = category === 'Подборки друзей' ? 'friends.html' : 'articles.html';
  const [image, width, height, alt] = cover;
  const toc = sections.map(([heading], index) =>
    `                <li><a href="#section-${index + 1}">${escapeHtml(heading)}</a></li>`).join('\n');
  const body = sections.map(([heading, paragraph], index) => `              <section aria-labelledby="section-${index + 1}">
                <h2 id="section-${index + 1}">${escapeHtml(heading)}</h2>
                <p>${escapeHtml(paragraph)}</p>
              </section>`).join('\n');
  const cards = related.map((slug) => {
    const next = bySlug.get(slug);
    const [image, width, height] = next.cover;
    return `              <li><a class="friend-card" href="${base}${pathFor(next)}">
                <img src="/assets/${image}" width="${width}" height="${height}" alt="" loading="lazy" decoding="async">
                <span>${escapeHtml(next.title)}</span>
              </a></li>`;
  }).join('\n');

  return `<!doctype html>
<!-- Generated from content/friend-stories.mjs by scripts/render-stories.mjs. -->
<html lang="ru" class="review-document">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="theme-color" content="#ffffff">
    <meta name="description" content="${escapeHtml(lead)}">
    <title>${escapeHtml(title)} — Цветули</title>
    <link rel="icon" href="/assets/sun.svg" type="image/svg+xml">
    <link rel="stylesheet" href="/style.css">
    <link rel="stylesheet" href="/plant-review.css">
    <script type="module" src="/site-motion.js"></script>
    <script type="module" src="/app.js"></script>
  </head>
  <body>
    <a class="skip-link" href="#story-title">К статье</a>
    <div class="page-shell review-shell" id="top">
      <header class="site-header">
        <a class="site-name" href="${base}">Цветули</a>
        <nav class="site-navigation" aria-label="Разделы медиа">
          <a href="${base}friends.html">Подборки друзей</a>
          <a aria-label="Ещё чо — статьи" href="${base}articles.html">Ещё чо</a>
          <a href="${base}about.html">О проекте</a>
        </nav>
      </header>

      <main class="plant-review companion-review" id="story" aria-labelledby="story-title">
        <header class="review-heading">
          <a class="review-back" href="${base}${hub}" aria-label="К списку материалов">
            <img src="/assets/plant-review/back.svg" width="64" height="64" alt="">
          </a>
          <hgroup>
            <h1 id="story-title" tabindex="-1">${escapeHtml(title)}</h1>
            <p class="review-caption">${escapeHtml(category)}</p>
          </hgroup>
          <a class="review-next" href="#friends-title">
            Больше друзей
            <img src="/assets/plant-review/east.svg" width="16" height="16" alt="">
          </a>
        </header>

        <div class="companion-deck">
          <p>${escapeHtml(lead)}</p>
        </div>

        <figure class="review-stage">
          <img class="review-portrait" src="/assets/${image}" width="${width}" height="${height}" alt="${escapeHtml(alt)}" fetchpriority="high">
        </figure>

        <div class="review-sheet">
          <section class="review-intro" aria-labelledby="intro-title">
            <h2 class="review-section-title" id="intro-title">Узнать поближе</h2>
            <div class="review-reading-tools" role="group" aria-label="Размер вводного текста" hidden>
              <button type="button" class="review-mode" data-reading-mode="expressive" aria-controls="review-lead" aria-pressed="true" aria-label="Крупный текст" title="Крупный текст">ℬ</button>
              <button type="button" class="review-mode" data-reading-mode="regular" aria-controls="review-lead" aria-pressed="false" aria-label="Обычный размер текста" title="Обычный размер текста">❡</button>
            </div>
            <div class="review-excerpt">
              <ol class="companion-contents">
${toc}
              </ol>
              <a class="review-read-more" href="#full-article">Читать статью</a>
            </div>
          </section>

          <article class="review-article" id="full-article" tabindex="-1" aria-label="${escapeHtml(title)}">
            <p class="review-lead" id="review-lead" data-reading-mode="expressive">${escapeHtml(opening)}</p>
            <div class="review-care__body">
${body}
            </div>
          </article>

          <section class="review-friends" aria-labelledby="friends-title">
            <h2 class="review-section-title" id="friends-title" tabindex="-1">Больше друзей</h2>
            <ul class="friends-strip" role="list">
${cards}
            </ul>
          </section>
        </div>
      </main>

      <footer class="review-footer" aria-label="О проекте и навигация">
        <a class="review-footer__brand" href="${base}">Цветули</a>
        <p class="review-footer__about">Медиа об общении, дружбе и необычных компаньонах.</p>
        <nav class="review-footer__navigation" aria-label="Навигация в подвале">
          <a href="${base}articles.html">Статьи</a>
          <a href="${base}styleguide.html">Стайлгайд</a>
        </nav>
        <a class="review-footer__top" href="#top">Наверх <span aria-hidden="true">↑</span></a>
      </footer>
    </div>
  </body>
</html>
`;
}

export async function renderStories() {
  await mkdir(new URL('stories/', root), { recursive: true });
  await Promise.all(stories.map(async (story) => {
    const output = new URL(pathFor(story), root);
    const html = renderStory(story);
    const existing = await readFile(output, 'utf8').catch((error) => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    if (existing !== html) await writeFile(output, html);
  }));
}
