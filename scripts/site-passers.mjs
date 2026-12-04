const passers = ['beetle', 'moth', 'dumpling', 'cork', 'boat'];

export function renderSitePassers(html, page) {
  if (!html.includes('data-paper-clay=')) return html;

  const base = page.includes('/') ? '../' : './';
  const sprites = passers.map((name) =>
    `      <img data-passer="${name}" src="${base}assets/paper-clay/passer-${name}.webp" width="896" height="448" alt="">`
  ).join('\n');

  return html.replace('  </body>', `    <template id="paper-passer-art">
${sprites}
    </template>
  </body>`);
}
