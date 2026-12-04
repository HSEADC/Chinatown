// Runs in the head, before the document can paint.
(() => {
  try {
    const key = 'cvetuli:page-transition';
    const pending = sessionStorage.getItem(key);
    if (!pending) return;
    sessionStorage.removeItem(key);
    const { destination, expires } = JSON.parse(pending);
    if (destination !== location.href || Date.now() >= expires
      || performance.getEntriesByType('navigation')[0]?.type !== 'navigate'
      || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const root = document.documentElement;
    root.dataset.pageTransition = 'pending';
    const timer = setTimeout(() => {
      if (root.dataset.pageTransition === 'pending') delete root.dataset.pageTransition;
    }, 2500);
    const observer = new MutationObserver(() => {
      if (root.dataset.pageTransition === 'pending') return;
      clearTimeout(timer);
      observer.disconnect();
    });
    observer.observe(root, { attributeFilter: ['data-page-transition'] });
  } catch {
    // Storage can be unavailable. The page still opens as usual.
  }
})();
