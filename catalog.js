function normalize(value) {
  return value.normalize('NFC').toLocaleLowerCase('ru').replaceAll('ё', 'е');
}

const form = document.querySelector('[data-catalog-form]');

if (form) {
  const query = form.elements.q;
  const filters = [...form.querySelectorAll('input[name="tag"]')];
  const status = form.querySelector('[data-catalog-status]');
  const clear = form.querySelector('[data-catalog-clear]');
  const entries = [...document.querySelectorAll('[data-material]')].map((item) => ({
    item,
    text: normalize(item.textContent).replace(/\s+/g, ' '),
    tags: new Set(item.dataset.tags.split(' ')),
  }));

  function render() {
    const url = new URL(location.href);
    const text = (url.searchParams.get('q') ?? '').slice(0, query.maxLength);
    const active = url.searchParams.getAll('tag');
    query.value = text;
    for (const filter of filters) filter.checked = active.includes(filter.value);

    const words = normalize(text).trim().match(/[\p{L}\p{N}]+/gu) ?? [];
    const selected = filters.filter((filter) => filter.checked).map((filter) => filter.value);
    let count = 0;
    for (const entry of entries) {
      const shown = words.every((word) => entry.text.includes(word))
        && selected.every((tag) => entry.tags.has(tag));
      entry.item.hidden = !shown;
      if (shown) count++;
    }

    clear.hidden = !text && !selected.length;
    status.textContent = count
      ? `Материалов: ${count}`
      : selected.length
        ? 'Ничего не нашлось. Попробуй другое слово или сними один из тегов.'
        : 'Ничего не нашлось. Попробуй другое слово.';
  }

  function apply() {
    const url = new URL(location.href);
    const text = query.value.trim();
    url.searchParams.delete('q');
    url.searchParams.delete('tag');
    if (text) url.searchParams.set('q', text);
    for (const filter of filters) {
      if (filter.checked) url.searchParams.append('tag', filter.value);
    }
    if (url.href !== location.href) history.pushState(history.state, '', url);
    render();
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    apply();
  });
  for (const filter of filters) filter.addEventListener('change', apply);
  clear.addEventListener('click', () => {
    form.reset();
    apply();
    query.focus();
  });
  addEventListener('popstate', render);
  addEventListener('pageshow', render);
  form.hidden = false;
  render();
}
