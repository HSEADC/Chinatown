const links = [
  ['about.html', 'О проекте'],
  ['articles.html', 'Статьи'],
  ['friends.html', 'Подборки друзей'],
  ['wallpapers.html', 'Обои'],
  ['styleguide.html', 'Стайлгайд'],
];

export function renderSiteFooter(html, page) {
  const marker = '<!-- site-footer -->';
  if (!html.includes(marker)) return html;

  const base = page.includes('/') ? '../' : './';
  const navigation = links.map(([path, label]) => {
    const current = page === path ? ' aria-current="page"' : '';
    return `          <a class="A_TextButton text-button" href="${base}${path}"${current}>${label}</a>`;
  }).join('\n');

  return html.replace(marker, `<footer class="S_SiteFooter" id="footer" aria-label="Подвал сайта">
        <nav class="C_FooterLinks" aria-label="Навигация в подвале">
${navigation}
        </nav>
        <a class="A_TextButton text-button S_SiteFooter__top" href="#top">Наверх</a>
      </footer>`);
}
