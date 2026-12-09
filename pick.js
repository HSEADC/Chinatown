import { syncControlMarkers } from './site-motion.js';

const picker = document.querySelector('[data-picker]');
const workspace = picker.querySelector('[data-pick-workspace]');
const resultsTitle = picker.querySelector('[data-pick-results-title]');
const arrows = picker.querySelector('.C_PickerArrows');
const status = picker.querySelector('[data-pick-status]');
const compact = matchMedia('(width < 60rem)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const choices = new Map([...picker.querySelectorAll('[data-pick-choice]')].map((link) => {
  const fragment = link.hash;
  const panel = document.getElementById(fragment.slice(1));
  const rail = panel.querySelector('.C_MaterialCards--picker');
  // The fragment selects a panel without jumping past the picker on arrival.
  panel.id = `result-${panel.id}`;
  rail.id = `cards-${fragment.slice(1)}`;
  link.setAttribute('aria-controls', panel.id);
  return [fragment, { link, panel, rail, fragment, mode: link.closest('[data-pick-choices]').dataset.pickChoices }];
}));
const groups = new Map([...picker.querySelectorAll('[data-pick-choices]')].map((group) => [group.dataset.pickChoices, group]));
const modes = [...picker.querySelectorAll('[data-pick-mode]')];
const remembered = new Map(modes.map((link) => [link.dataset.pickMode, choices.get(link.hash)]));
const defaultChoice = remembered.get('article');
let selected;
let preview;
let visibleRail;

function updateArrows() {
  arrows.hidden = visibleRail.scrollWidth - visibleRail.clientWidth <= 1;
  for (const button of arrows.querySelectorAll('button')) button.setAttribute('aria-controls', visibleRail.id);
}

function render() {
  const shown = preview ?? selected;
  for (const [mode, group] of groups) group.hidden = mode !== selected.mode;
  for (const modeLink of modes) {
    const mode = modeLink.dataset.pickMode;
    if (mode === selected.mode) modeLink.setAttribute('aria-current', 'true');
    else modeLink.removeAttribute('aria-current');
    modeLink.hash = remembered.get(mode).fragment;
  }
  for (const choice of choices.values()) {
    choice.panel.hidden = choice !== shown;
    choice.link.toggleAttribute('data-marker-active', choice === shown);
    if (choice === selected) choice.link.setAttribute('aria-current', 'location');
    else choice.link.removeAttribute('aria-current');
  }
  syncControlMarkers?.(picker.querySelectorAll('[data-pick-choice]'));
  visibleRail = shown.rail;
  updateArrows();
  const label = groups.get(selected.mode).dataset.pickHeading;
  if (resultsTitle.textContent !== label) resultsTitle.textContent = label;
}

function restore() {
  selected = choices.get(location.hash) ?? defaultChoice;
  remembered.set(selected.mode, selected);
  preview = undefined;
  render();
}

function showPreview(link) {
  const choice = choices.get(link.hash);
  if (choice === selected) clearPreview();
  else if (choice.mode === selected.mode && preview !== choice) {
    preview = choice;
    render();
  }
}

function clearPreview() {
  if (!preview) return;
  preview = undefined;
  render();
}

function commit(choice, openingResult = false) {
  if (location.hash !== choice.fragment) {
    if (openingResult) history.replaceState(history.state, '', choice.fragment);
    else {
      history.pushState(history.state, '', choice.fragment);
      status.textContent = `Открыта подборка «${choice.link.textContent.trim()}».`;
    }
  }
  selected = choice;
  remembered.set(choice.mode, choice);
  preview = undefined;
  render();
}

function revealResults(keyboard) {
  if (keyboard) resultsTitle.focus({ preventScroll: true });
  if (resultsTitle.getBoundingClientRect().bottom + 56 > innerHeight) {
    resultsTitle.scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  }
}

function plainClick(event) {
  return !event.defaultPrevented && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
}

picker.dataset.pickReady = '';
restore();
delete document.documentElement.dataset.pickerLoading;

workspace.addEventListener('pointerover', (event) => {
  if (event.pointerType === 'touch') return;
  const link = event.target.closest('[data-pick-choice]');
  if (link) showPreview(link);
});

workspace.addEventListener('focusin', ({ target }) => {
  if (target.matches('[data-pick-choice]:focus-visible')) showPreview(target);
  if (target.matches('.C_MaterialCards--picker a:focus-visible')) {
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
});

workspace.addEventListener('focusout', ({ relatedTarget }) => {
  if (!workspace.contains(relatedTarget)) clearPreview();
});

picker.addEventListener('click', (event) => {
  if (!plainClick(event)) return;
  const link = event.target.closest('a[href]');
  if (link?.matches('[data-pick-choice], [data-pick-mode]')) {
    event.preventDefault();
    commit(choices.get(link.hash));
    if (link.hasAttribute('data-pick-choice') && (compact.matches || event.detail === 0)) {
      revealResults(event.detail === 0);
    }
  } else if (preview && link?.closest('[data-pick-panel]')) {
    commit(preview, true);
  }
});

for (const link of document.querySelectorAll('.skip-link, .S_SiteFooter__top')) {
  link.addEventListener('click', (event) => {
    if (!plainClick(event)) return;
    event.preventDefault();
    const target = document.getElementById(link.hash.slice(1));
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start' });
  });
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') clearPreview();
});

arrows.addEventListener('click', (event) => {
  const button = event.target.closest('[data-pick-step]');
  if (!button || arrows.hidden) return;
  const [first, second] = visibleRail.children;
  const direction = Number(button.dataset.pickStep);
  const distance = second.offsetLeft - first.offsetLeft;
  const end = visibleRail.scrollWidth - visibleRail.clientWidth;
  const position = visibleRail.scrollLeft;
  // Both ends wrap so the same control can keep paging through a short set.
  const left = direction > 0 && position >= end - 2 ? 0
    : direction < 0 && position <= 2 ? end : position + direction * distance;
  visibleRail.scrollTo({ left, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
});

if ('ResizeObserver' in window) {
  const sizes = new ResizeObserver(updateArrows);
  sizes.observe(picker.querySelector('.W_PickerResults'));
}

addEventListener('popstate', restore);
addEventListener('hashchange', restore);
addEventListener('pageshow', (event) => { if (event.persisted) restore(); });
