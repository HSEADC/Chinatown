const timeZoneCacheKey = 'cvetuli:ip-time-zone';
const minute = 60_000;

function normalizeTimeZone(timeZone) {
  if (typeof timeZone !== 'string' || !timeZone) return null;
  return new Intl.DateTimeFormat('ru-RU', { timeZone }).resolvedOptions().timeZone;
}

async function findTimeZone() {
  try {
    const cached = JSON.parse(sessionStorage.getItem(timeZoneCacheKey));
    if (cached?.expiresAt > Date.now()) return normalizeTimeZone(cached.timeZone);
  } catch {
    // The lookup also works when session storage is disabled.
  }

  let timeZone = null;
  try {
    const response = await fetch('https://api.ipapi.is/', {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(3000),
    });
    if (response.ok) {
      const { timezone } = await response.json();
      timeZone = normalizeTimeZone(timezone);
    }
  } catch {
    // Keep using the device's time zone if the lookup fails.
  }

  try {
    const expiresAt = Date.now() + (timeZone ? 30 : 5) * minute;
    sessionStorage.setItem(timeZoneCacheKey, JSON.stringify({ timeZone, expiresAt }));
  } catch {
    // The current page can use the result without saving it.
  }
  return timeZone;
}

export function mountSiteClock(masthead) {
  const clock = document.createElement('time');
  clock.className = 'site-clock';
  clock.title = 'Местное время';
  masthead.insertBefore(clock, masthead.querySelector('.site-navigation'));

  const formatOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
  let formatter = new Intl.DateTimeFormat('ru-RU', formatOptions);
  let timer;

  function updateClock() {
    clearTimeout(timer);
    const now = new Date();
    clock.dateTime = formatter.format(now);
    clock.textContent = clock.dateTime;
    if (!document.hidden) timer = setTimeout(updateClock, minute - now.getTime() % minute);
  }

  updateClock();
  document.addEventListener('visibilitychange', updateClock);

  findTimeZone().then((timeZone) => {
    if (!timeZone) return;
    formatter = new Intl.DateTimeFormat('ru-RU', { ...formatOptions, timeZone });
    updateClock();
  });
}
