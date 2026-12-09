import { articleSituations, friendTags, homeSituations, materials } from '../content/catalog.mjs';

const tagLabels = new Map([...articleSituations, ...friendTags]);
const materialAnchors = {
  letter: 'letter-story',
  brick: 'brick-story',
  teddy: 'teddy-story',
  shadow: 'shadow-story',
  frog: 'frog-story',
  'frog-question': 'frog-question',
  'invisible-tea': 'tea-story',
  seashell: 'seashell',
};

export function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

export function imageSources([image, width, , , small], sizes) {
  if (small) return ` srcset="/assets/${small[0]} ${small[1]}w, /assets/${image} ${width}w" sizes="${sizes}"`;
  const sources = {
    'plant-review/oxalis-768.webp': 'plant-review/oxalis-512.webp 512w, /assets/plant-review/oxalis-768.webp 768w',
    'friends/sock.webp': 'home/sock-480.webp 480w, /assets/friends/sock.webp 800w',
    'friends/matchbox.webp': 'friends/matchbox-640.webp 640w, /assets/friends/matchbox.webp 1254w',
  };
  return sources[image] ? ` srcset="/assets/${sources[image]}" sizes="${sizes}"` : '';
}

function renderCover(cover) {
  const [image, width, height] = cover;
  const srcset = imageSources(cover, '(max-width: 39rem) 44vw, (max-width: 62rem) 28vw, 22vw');
  return `<img data-marker-cover class="A_MaterialCover O_MaterialCard__cover" src="/assets/${image}"${srcset} width="${width}" height="${height}" alt="" loading="lazy" decoding="async">`;
}

function renderCardText({ title, href, lead }, heading, hideSummary = false) {
  const summary = escapeHtml(lead.replace(/\*\*|==|__/g, ''));
  return `<div class="M_CardText">
            <${heading} class="M_CardText__title"><a data-card-marker-link href="./${href}">${escapeHtml(title)}</a></${heading}>
            <p class="M_CardText__summary${hideSummary ? ' catalog-visually-hidden' : ''}">${summary}</p>
          </div>`;
}

function card(material, { cover = true, search = false, compact = false } = {}) {
  const { tags, kind, slug } = material;
  const labels = tags.map((tag) => tagLabels.get(tag));
  const section = kind === 'article' ? 'Статьи' : 'Подборки друзей';
  const illustration = cover && material.cover ? renderCover(material.cover) : '';
  const heading = compact ? 'h3' : 'h2';
  const anchor = !compact && !search && materialAnchors[slug];
  return `<li class="O_MaterialCard" data-card-marker data-material data-tags="${tags.join(' ')}"${anchor ? ` id="${anchor}"` : ''}>
          ${illustration}
          ${search ? `<p class="O_MaterialCard__tags">${section}</p>` : ''}
          ${renderCardText(material, heading, compact)}
          ${labels.length && !compact ? `<p class="O_MaterialCard__tags">${labels.join(' · ')}</p>` : ''}
        </li>`;
}

function group(legend, options) {
  return `<fieldset class="catalog-form__group">
          <legend>${legend}</legend>
          <div class="catalog-form__options">
            ${options.map(([value, label]) => `<label class="catalog-form__tag"><input type="checkbox" name="tag" value="${value}"><span>${label}</span></label>`).join('\n            ')}
          </div>
        </fieldset>`;
}

function catalog(page) {
  const search = page === 'search.html';
  const articles = page === 'articles.html';
  const items = search ? materials : materials.filter(({ kind }) => (kind === 'article') === articles);
  const filters = search ? '' : articles
    ? group('Ситуация', articleSituations)
    : group('Кто рядом', friendTags.slice(0, 2)) + group('Что можно сделать', friendTags.slice(2));
  const title = search ? 'Поиск по «Влипли»' : articles ? 'Статьи' : 'Подборки друзей';
  const intro = search ? 'Ищи по заголовкам, анонсам и тегам.' : articles
    ? 'Что сказать, как встретиться и какие занятия можно предложить друг другу.'
    : 'Вещи, растения и выдуманные герои. У каждого есть характер и затея на двоих.';
  return `<header class="catalog-heading">
        <h1 class="display-title">${title}</h1>
        <p>${intro}</p>
      </header>
      <form class="catalog-form" role="search" aria-label="${search ? 'По всему медиа' : 'В этом разделе'}" data-catalog-form hidden>
        <div class="catalog-form__query">
          <label for="catalog-query">${search ? 'Что найти' : 'Поиск в разделе'}</label>
          <input id="catalog-query" type="search" name="q" maxlength="160" placeholder="${articles ? 'Например, разговор' : 'Например, туча'}" aria-controls="catalog-results">
          <button type="submit" class="A_TextButton text-button">Найти</button>
        </div>
        ${filters}
        ${!search ? '<p class="catalog-form__hint">При выборе нескольких тегов материал должен подходить под каждый.</p>' : ''}
        <div class="catalog-form__feedback">
          <p role="status" data-catalog-status></p>
          <button type="button" class="A_TextButton text-button" data-catalog-clear hidden>Очистить</button>
        </div>
      </form>
      <ul class="C_MaterialCards${search ? ' C_MaterialCards--search' : ''}" id="catalog-results" role="list">
        ${items.map((item) => card(item, { cover: !search, search })).join('\n        ')}
      </ul>`;
}

function home() {
  const options = homeSituations.map(([tag, label, slug]) => {
    const material = materials.find((item) => item.slug === slug);
    return `<li class="O_MaterialCard" data-card-marker>
          <a class="A_SituationLink" href="./articles.html?tag=${tag}">${label}</a>
          ${renderCardText(material, 'h3')}
        </li>`;
  }).join('\n        ');
  return `<section class="S_ConversationSituations" aria-labelledby="home-situations-title">
      <div class="M_SectionHeading">
        <h2 class="display-title" id="home-situations-title">Когда хочется общения</h2>
        <a class="A_TextButton text-button" href="./articles.html">Все статьи</a>
      </div>
      <ul class="C_ConversationSituations" role="list">
        ${options}
      </ul>
    </section>`;
}

function homeFriends() {
  const slugs = ['alarm-clock', 'pocket-cloud', 'matchbox', 'oxalis'];
  return `<section class="S_PossibleFriends" aria-labelledby="home-friends-title">
      <div class="M_SectionHeading">
        <h2 class="display-title" id="home-friends-title">Твои возможные друзья</h2>
        <a class="A_TextButton text-button" href="./friends.html">Все друзья</a>
      </div>
      <ul class="C_MaterialCards" role="list">
        ${slugs.map((slug) => card(materials.find((item) => item.slug === slug), { compact: true })).join('\n        ')}
      </ul>
    </section>`;
}

export function renderCatalog(html, page) {
  const prefix = page.includes('/') ? '../' : './';
  const current = page === 'search.html' ? ' aria-current="page"' : '';
  return html
    .replace('<nav class="C_PrimaryNavigation"', `<a class="A_SearchLink" href="${prefix}search.html"${current}>Поиск</a>\n        <nav class="C_PrimaryNavigation"`)
    .replace('<!-- home-situations -->', () => home())
    .replace('<!-- home-companions -->', () => homeFriends())
    .replace('<!-- material-catalog -->', () => catalog(page));
}
