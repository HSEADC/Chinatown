import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { stories } from '../content/friend-stories.mjs';

const root = new URL('../', import.meta.url);
const bySlug = new Map(stories.map((story) => [story.slug, story]));
const factIcons = ['friend-look.svg', 'friend-detail.svg', 'friend-do.svg'];

const pathFor = ({ file, slug }) => file ?? `stories/${slug}.html`;
export const storyPages = stories.map(pathFor);

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function formatText(text) {
  return escapeHtml(text).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

function renderParagraph(text, marker) {
  const formatted = formatText(text);
  if (!marker || !formatted.includes('<strong>')) return `<p>${formatted}</p>`;
  return `<p class="review-annotated"><span class="review-marker" aria-hidden="true">${marker}</span><span>${formatted}</span></p>`;
}

function renderSections(sections, isArticle) {
  const indent = isArticle ? '            ' : '                  ';
  return sections.map(([heading, ...paragraphs], index) => {
    const id = `section-${index + 1}`;
    return `${indent}<section aria-labelledby="${id}">
${indent}  <h2${isArticle ? ' class="review-section-title"' : ''} id="${id}">${escapeHtml(heading)}</h2>
${paragraphs.map((text) => `${indent}  ${renderParagraph(text, isArticle ? '' : '¶')}`).join('\n')}
${indent}</section>`;
  }).join('\n');
}

function renderRelated(related, base, isArticle) {
  const id = isArticle ? 'articles-title' : 'friends-title';
  const heading = isArticle ? 'Ещё статьи' : 'Больше друзей';
  const cards = related.map((slug) => {
    const next = bySlug.get(slug);
    const [image, width, height] = next.cover;
    return `            <li><a class="friend-card" href="${base}${pathFor(next)}">
              <img src="/assets/${image}" width="${width}" height="${height}" alt="" loading="lazy" decoding="async">
              <span>${escapeHtml(next.title)}</span>
            </a></li>`;
  }).join('\n');
  return `        <section class="review-friends" aria-labelledby="${id}">
          <h2 class="review-section-title" id="${id}" tabindex="-1">${heading}</h2>
          <ul class="friends-strip" role="list">
${cards}
          </ul>
        </section>`;
}

function renderCompanion(story, base) {
  const { title, lead, opening, caption, sections, cover, related, facts, excerpt = [lead] } = story;
  const [image, width, height, alt] = cover;
  const overview = facts.map((fact, index) => `            <li>
              <img src="/assets/plant-review/${factIcons[index]}" width="64" height="64" alt="">
              <p>${escapeHtml(fact)}</p>
            </li>`).join('\n');
  const preview = excerpt.map((text, index) => `              ${renderParagraph(text, index === 0 ? 'ℬ' : '¶')}`).join('\n');

  return `      <main class="plant-review companion-review" id="story" aria-labelledby="story-title">
        <header class="review-heading">
          <a class="review-back" href="${base}friends.html" aria-label="К подборкам друзей">
            <img src="/assets/plant-review/back.svg" width="64" height="64" alt="">
          </a>
          <hgroup>
            <h1 id="story-title" tabindex="-1">${escapeHtml(title)}</h1>
            <p class="review-caption">${escapeHtml(caption)}</p>
          </hgroup>
          <a class="review-next" href="#friends-title">
            Больше друзей
            <img src="/assets/plant-review/east.svg" width="16" height="16" alt="">
          </a>
        </header>

        <figure class="review-stage">
          <img class="review-portrait" src="/assets/${image}" width="${width}" height="${height}" alt="${escapeHtml(alt)}" fetchpriority="high">
        </figure>

        <div class="review-sheet">
          <ul class="review-facts" role="list" aria-label="Главное о материале">
${overview}
          </ul>

          <section class="review-intro" aria-labelledby="intro-title">
            <h2 class="review-section-title" id="intro-title">Узнать поближе</h2>
            <div class="review-excerpt">
${preview}
            </div>
            <details class="review-disclosure" id="full-article">
              <summary class="review-read-more">
                <span>Читать больше</span>
                <span>Свернуть</span>
              </summary>
              <div class="review-disclosure__content">
                <div class="review-care__body">
${renderSections(sections, false)}
                  <p class="review-lead" id="review-lead">${escapeHtml(opening)}</p>
                </div>
              </div>
            </details>
          </section>

${renderRelated(related, base, false)}
        </div>
      </main>`;
}

function renderArticle(story, base) {
  const { title, lead, opening, caption, sections, cover, related, pullQuote } = story;
  const [image, width, height, alt] = cover;
  const quote = pullQuote ? `\n            <blockquote class="review-lead">${escapeHtml(pullQuote)}</blockquote>` : '';
  return `      <main class="editorial-story" id="story">
        <article class="editorial-story__article" aria-labelledby="story-title">
          <header class="editorial-story__heading">
            <a class="review-back" href="${base}articles.html" aria-label="К списку статей">
              <img src="/assets/plant-review/back.svg" width="64" height="64" alt="">
            </a>
            <h1 id="story-title" tabindex="-1">${escapeHtml(title)}</h1>
            <p class="review-caption">${escapeHtml(caption)}</p>
            <p class="editorial-story__lead">${formatText(lead)}</p>
          </header>

          <figure class="editorial-story__cover">
            <img src="/assets/${image}" width="${width}" height="${height}" alt="${escapeHtml(alt)}" fetchpriority="high">
          </figure>

          <div class="review-care__body editorial-story__body" id="full-article" tabindex="-1">
            <p>${escapeHtml(opening)}</p>${quote}
${renderSections(sections, true)}
          </div>
        </article>

${renderRelated(related, base, true)}
      </main>`;
}

function renderStory(story) {
  const { title, lead, kind } = story;
  const base = story.file ? './' : '../';
  const isArticle = kind === 'article';

  return `<!doctype html>
<!-- Generated from content/friend-stories.mjs by scripts/render-stories.mjs. -->
<html lang="ru" class="review-document">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="theme-color" content="#ffffff">
    <meta name="description" content="${escapeHtml(lead.replaceAll('**', ''))}">
    <title>${escapeHtml(title)} — Цветули</title>
    <link rel="icon" href="/assets/sun.svg" type="image/svg+xml">
    <link rel="stylesheet" href="/style.css">
    <link rel="stylesheet" href="/plant-review.css">
    <script type="module" src="/site-motion.js"></script>${isArticle ? '' : '\n    <script type="module" src="/app.js"></script>'}
  </head>
  <body>
    <a class="skip-link" href="#story-title">К материалу</a>
    <div class="page-shell review-shell" id="top">
      <header class="site-header">
        <a class="site-name" href="${base}">Цветули</a>
        <nav class="site-navigation" aria-label="Разделы медиа">
          <a href="${base}friends.html"${isArticle ? '' : ' aria-current="location"'}>Подборки друзей</a>
          <a href="${base}articles.html"${isArticle ? ' aria-current="location"' : ''}>Статьи</a>
          <a href="${base}about.html">О проекте</a>
        </nav>
      </header>

${isArticle ? renderArticle(story, base) : renderCompanion(story, base)}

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
