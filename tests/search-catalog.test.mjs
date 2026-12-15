import test from 'node:test';
import assert from 'node:assert/strict';
import { articleSituations, cardTagGroups, friendTags, materials, tagLabels } from '../content/catalog.mjs';
import { renderCatalog, renderMaterialCards } from '../scripts/render-catalog.mjs';
import { filterCatalog, indexCatalog } from '../catalog.js';

test('each filter tag belongs to one group with a distinct marker color', () => {
  const keys = cardTagGroups.flatMap(({ tags }) => tags);
  assert.deepEqual(keys.toSorted(), [...tagLabels.keys()].toSorted());
  assert.equal(new Set(cardTagGroups.map(({ tone }) => tone)).size, cardTagGroups.length);
});

test('catalog and search cards show the same marker colors in filter order', () => {
  const tones = {
    object: 'sun', plant: 'sun', 'make-together': 'leaf', invite: 'leaf',
    conversation: 'sky', start: 'sky', 'new-group': 'rose', 'stay-in-touch': 'rose',
  };
  for (const material of materials) {
    const options = material.kind === 'article' ? articleSituations : friendTags;
    const expected = options.filter(([key]) => material.tags.includes(key));
    assert.deepEqual(material.tags, expected.map(([key]) => key), material.slug);

    const tagsFor = (search) => renderMaterialCards([material], { search })
      .match(/<p class="O_MaterialCard__tags">(.*?)<\/p>/)?.[1];
    const group = tagsFor(false);
    assert.equal(tagsFor(true), group, material.slug);
    if (!expected.length) {
      assert.equal(group, undefined, material.slug);
      continue;
    }
    const markers = [...group.matchAll(/<span class="A_MarkerTag" data-marker-tone="([^"]+)">([^<]+)<\/span>/g)];
    assert.deepEqual(markers.map(([, tone, label]) => [tone, label]),
      expected.map(([key, label]) => [tones[key], label]), material.slug);
    assert.doesNotMatch(group, /·/);
  }
});

test('the common search list restores both sections after scope, tag and text filters', () => {
  const html = renderCatalog('<!-- material-catalog -->', 'search.html');
  const cards = [...html.matchAll(/data-material data-kind="([^"]+)" data-tags="([^"]*)"[^>]*>\s*<a [^>]+href="\.\/([^"]+)"[^>]+aria-label="([^"]+)"/g)]
    .map(([, kind, tags, href, textContent]) => ({ dataset: { kind, tags }, href, textContent }));
  const entries = indexCatalog({ querySelectorAll: () => cards });
  const visible = () => cards.filter(({ hidden }) => !hidden).map(({ href }) => href);
  assert.deepEqual(entries.slice(0, 2).map(({ scope }) => scope), ['article', 'friend']);
  for (const scope of ['article', 'friend']) {
    const expected = materials.filter(({ kind }) => (kind === 'article') === (scope === 'article'));
    assert.equal(filterCatalog(entries, '', [], scope), expected.length);
    assert.deepEqual(visible(), expected.map(({ href }) => href));
  }
  assert.equal(filterCatalog(entries, 'кислица', ['plant'], 'all'), 1);
  assert.equal(filterCatalog(entries, '', [], 'all'), materials.length);
  assert.deepEqual(visible().sort(), materials.map(({ href }) => href).sort());
});

test('opening header search reveals the shared results region even with no criteria', () => {
  const html = renderCatalog('<header><nav class="C_PrimaryNavigation"></nav></header>', 'index.html');
  assert.match(html, /name="scope" value="all" checked/);
  const regions = html.match(/<section id="header-search-results"[^>]*>/g);
  assert.equal(regions?.length, 1);
  assert.doesNotMatch(regions[0], /\bhidden\b/);
  assert.match(html, /aria-controls="header-search-results"/);
});
