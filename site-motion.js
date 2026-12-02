import './site-motion.css';
import { mountSiteClock } from './site-clock.js';

const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const masthead = document.querySelector('.site-header');

if (masthead) {
  mountSiteClock(masthead);

  let lastScroll = Math.max(0, scrollY);
  let turnAt = lastScroll;
  let direction = 0;
  let pendingFrame = 0;
  const root = document.documentElement;
  const articleHeading = document.querySelector('.review-heading');

  masthead.dataset.scrollHeader = '';

  function measureHeadings() {
    root.style.setProperty('--site-masthead-size', `${masthead.offsetHeight}px`);
    if (articleHeading) root.style.setProperty('--article-masthead-size', `${articleHeading.offsetHeight}px`);
  }

  function showMasthead() {
    delete masthead.dataset.withdrawn;
    turnAt = lastScroll;
  }

  function trackScroll() {
    pendingFrame = 0;
    const top = Math.max(0, scrollY);
    const step = Math.sign(top - lastScroll);

    if (step && step !== direction) {
      turnAt = lastScroll;
      direction = step;
    }

    lastScroll = top;
    const threshold = innerHeight * 0.3;
    if (top < threshold || masthead.contains(document.activeElement) || turnAt - top >= 12) {
      showMasthead();
    } else if (direction > 0 && (turnAt < threshold || top - turnAt >= 12)) {
      masthead.dataset.withdrawn = '';
    }
  }

  function onScroll() {
    if (!pendingFrame) pendingFrame = requestAnimationFrame(trackScroll);
  }

  measureHeadings();
  if ('ResizeObserver' in window) {
    const sizes = new ResizeObserver(measureHeadings);
    sizes.observe(masthead);
    if (articleHeading) sizes.observe(articleHeading);
  }

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse' && event.clientY <= 18 && masthead.hasAttribute('data-withdrawn')) showMasthead();
  }, { passive: true });
  masthead.addEventListener('focusin', showMasthead);
}

if ('IntersectionObserver' in window && !motionPreference.matches) {
  const cards = document.querySelectorAll(
    '.home-feed > .home-editorial, .home-friends__rail > .home-card, .articles-lead > .story-card, .articles-archive > .story-card, .friends-gallery > li, .friends-strip > li',
  );
  const observer = new IntersectionObserver((entries) => {
    let count = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      if (document.hidden || motionPreference.matches || entry.target.contains(document.activeElement)) continue;

      entry.target.style.setProperty('--card-delay', `${Math.min(count, 3) * 28}ms`);
      entry.target.dataset.cardArrival = '';
      count += 1;
    }
  }, { threshold: 0.08 });

  for (const card of cards) {
    const bounds = card.getBoundingClientRect();
    if (bounds.top >= innerHeight || bounds.bottom <= 0) observer.observe(card);
  }
  motionPreference.addEventListener('change', (event) => {
    if (event.matches) observer.disconnect();
  });
}
