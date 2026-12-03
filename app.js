const disclosure = document.querySelector('.review-disclosure');
if (disclosure) {
  const summary = disclosure.querySelector('summary');
  const content = disclosure.querySelector('.review-disclosure__content');
  const body = content.querySelector('.review-care__body');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let reveal;
  let fade;

  function stopReveal() {
    reveal?.cancel();
    fade?.cancel();
    reveal = fade = undefined;
    delete disclosure.dataset.revealing;
  }

  summary.addEventListener('click', () => {
    stopReveal();
    if (disclosure.open || motion.matches || typeof content.animate !== 'function') return;

    // Let the native disclosure open before measuring, then animate before the next paint.
    requestAnimationFrame(() => {
      if (!disclosure.open || motion.matches || reveal) return;
      const height = body.offsetHeight;
      const duration = Math.min(850, Math.max(360, height * 1.25));
      disclosure.dataset.revealing = '';
      fade = body.animate({ maskPosition: ['0% 100%', '0% 0%'] }, duration);
      reveal = content.animate({ blockSize: ['0px', `${height}px`] }, duration);
      reveal.addEventListener('finish', stopReveal, { once: true });
    });
  });

  motion.addEventListener('change', stopReveal);
  addEventListener('resize', stopReveal, { passive: true });

  function revealLinkedText() {
    const target = document.getElementById(location.hash.slice(1));
    if (target && disclosure.contains(target)) disclosure.open = true;
  }

  revealLinkedText();
  addEventListener('hashchange', revealLinkedText);
}

document.querySelector('.review-sheet')?.addEventListener('focusin', (event) => {
  const control = event.target;
  if (!control.matches(':focus-visible')) return;

  const masthead = document.querySelector('.site-header');
  const heading = document.querySelector('.review-heading');
  const blockedUntil = Math.max(masthead.getBoundingClientRect().bottom, heading.getBoundingClientRect().bottom);
  if (control.getBoundingClientRect().top < blockedUntil + 6) {
    control.scrollIntoView({ block: 'center', inline: 'nearest' });
  }
});

for (const link of document.querySelectorAll('a[href^="#"]')) {
  link.addEventListener('click', () => {
    const target = document.getElementById(link.hash.slice(1));
    if (target) requestAnimationFrame(() => target.focus({ preventScroll: true }));
  });
}
