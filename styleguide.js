import { mountSiteClock } from './site-clock.js';

mountSiteClock(document.querySelector('.styleguide-controls__header'));

const toggle = document.querySelector('.styleguide-grid-toggle');
const guides = document.getElementById(toggle.getAttribute('aria-controls'));

toggle.addEventListener('click', () => {
  const showGuides = guides.hidden;
  guides.hidden = !showGuides;
  toggle.setAttribute('aria-pressed', String(showGuides));
});

toggle.hidden = false;
