function send(event: object) {
  if (!import.meta.env.PROD || navigator.doNotTrack === '1') return;
  void fetch('/api/v1/events', {
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    keepalive: true,
    redirect: 'error',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(event),
  }).catch(() => undefined);
}
export function trackView() {
  const path = location.pathname.toLowerCase().replace(/\/$/, '');
  if (
    !import.meta.env.PROD ||
    navigator.doNotTrack === '1' ||
    path === '/admin' ||
    path === '/diagnostics'
  )
    return;
  const page =
    path === ''
      ? 'home'
      : path.startsWith('/blog')
        ? 'blog'
        : ['/studio', '/pricing', '/account', '/about', '/contact'].includes(
              path,
            )
          ? path.slice(1)
          : [
                '/product-video',
                '/instagram-reels',
                '/photo-music-video',
              ].includes(path)
            ? 'guide'
            : 'other';
  let source = 'direct',
    first = false;
  try {
    if (document.referrer) {
      const host = new URL(document.referrer).hostname;
      source =
        host === location.hostname
          ? 'internal'
          : /(^|\.)google\.com$/.test(host)
            ? 'google'
            : /(^|\.)instagram\.com$/.test(host)
              ? 'instagram'
              : 'other';
    }
    const day = new Date().toLocaleDateString('en-CA', {
      timeZone: 'Asia/Tehran',
    });
    if (localStorage.getItem('vk.visit-day') !== day) {
      localStorage.setItem('vk.visit-day', day);
      first = true;
    }
  } catch {
    /* Unavailable storage must not prevent rendering. */
  }
  send({ kind: 'view', page, source, first });
}
export function trackTemplate(name: string) {
  send({ kind: 'template', name: name.toLowerCase() });
}
