const readingTools = document.querySelector('.review-reading-tools');
const lead = document.querySelector('#review-lead');

if (readingTools && lead) {
  const buttons = readingTools.querySelectorAll('button[data-reading-mode]');
  for (const button of buttons) {
    button.addEventListener('click', () => {
      lead.dataset.readingMode = button.dataset.readingMode;
      for (const choice of buttons) {
        choice.setAttribute('aria-pressed', String(choice === button));
      }
    });
  }
  readingTools.hidden = false;
}

const careDetails = document.querySelector('#care-details');
if (careDetails) {
  document.querySelector('.review-read-more')?.addEventListener('click', () => {
    careDetails.open = true;
  });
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

document.querySelector('.friends-strip')?.addEventListener('focusin', (event) => {
  if (event.target.matches(':focus-visible')) {
    event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
});

for (const link of document.querySelectorAll('a[href^="#"]')) {
  link.addEventListener('click', () => {
    const target = document.getElementById(link.hash.slice(1));
    if (target) requestAnimationFrame(() => target.focus({ preventScroll: true }));
  });
}
