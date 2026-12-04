const links = [
  ['about.html', 'О проекте'],
  ['articles.html', 'Статьи'],
  ['friends.html', 'Подборки друзей'],
  ['styleguide.html', 'Стайлгайд'],
];

export function renderSiteFooter(html, page) {
  const marker = '<!-- site-footer -->';
  if (!html.includes(marker)) return html;

  const base = page.includes('/') ? '../' : './';
  const navigation = links.map(([path, label]) => {
    const current = page === path ? ' aria-current="page"' : '';
    return `          <a class="text-button" href="${base}${path}"${current}>${label}</a>`;
  }).join('\n');

  return html.replace(marker, `<footer class="site-footer" id="footer" aria-label="Подвал сайта">
        <nav class="site-footer__navigation" aria-label="Навигация в подвале">
${navigation}
        </nav>
        <a class="text-button site-footer__top" href="#top">Наверх</a>
      </footer>`);
}
