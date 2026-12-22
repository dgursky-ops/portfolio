(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- languages: the page is in Polish, the English sits beside it in data-en; ?lang=en opens it in English ---------- */
  const texts = $$('[data-en]').map(el => { const key = el.tagName === 'IMG' ? 'alt' : el.hasAttribute('aria-label') ? 'ariaLabel' : 'innerHTML'; return { el, key, pl: el[key], en: el.dataset.en }; });
  const speak = lang => {
    root.lang = lang;
    for (const t of texts) t.el[t.key] = t[lang];
    $$('.lang a').forEach(a => a.lang === lang ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  };
  speak(new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'pl');
  $$('.lang a').forEach(a => a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    const here = document.elementFromPoint(innerWidth / 2, innerHeight / 2) || root, was = here.getBoundingClientRect().top;   // the texts differ in length: keep what is on screen in place
    speak(a.lang); history.replaceState(null, '', a.getAttribute('href') + location.hash);
    scrollBy({ top: here.getBoundingClientRect().top - was, behavior: 'instant' });
  }));

  /* ---------- back to start: always there in the portfolio, in the CV only on the way up, never over the footer ---------- */
  const toStart = $('.to-start'), work = $('#work'), foot = $('.foot');
  let lastY = scrollY;
  addEventListener('scroll', () => {
    const y = scrollY;
    if (y !== lastY) toStart.classList.toggle('on', y > innerHeight * .9 && (y > work.offsetTop - innerHeight * .3 || y < lastY) && y + innerHeight < foot.offsetTop + 40);
    lastY = y;
  }, { passive: true });

  /* ---------- reels play while they are on screen; with Reduce Motion they stay still until opened ---------- */
  const films = $$('.fly video');
  if (!calm) {
    const eye = new IntersectionObserver(list => list.forEach(({ target: v, isIntersecting }) => { v.seen = isIntersecting; if (isIntersecting && !$('.lb').open) v.play().catch(() => {}); else v.pause(); }), { threshold: .3 });
    films.forEach(v => eye.observe(v));
  }

  /* ---------- lightbox: any picture opens large, reels play in full with sound ---------- */
  const LB = $('.lb'), media = $('.lb__media'), cap = $('.lb__cap'), links = $$('.fly a');
  let at = 0;
  function show(i, from) {
    at = (i + links.length) % links.length;
    const a = links[at], src = $('img, video', a), film = src.tagName === 'VIDEO';
    const el = film ? Object.assign(document.createElement('video'), { src: a.href, poster: src.poster, controls: true, autoplay: true, loop: true, playsInline: true })
      : Object.assign(new Image(), { src: src.src, alt: src.alt });
    if (!film) { const big = new Image(); big.onload = () => { el.src = big.src; }; big.src = a.href; }   // the small picture shows at once, the full one replaces it
    media.style.setProperty('--r', src.getAttribute('width') / src.getAttribute('height'));
    media.replaceChildren(el);
    cap.textContent = film ? src.getAttribute('aria-label') : src.alt;
    if (a.dataset.link) cap.append(Object.assign(document.createElement('a'), { href: a.dataset.link, target: '_blank', rel: 'noopener', textContent: (root.lang === 'pl' ? 'Otwórz ' : 'Open ') + a.dataset.link.slice(8) }));
    if (from && !calm) { const to = el.getBoundingClientRect(); el.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.7,.2,1)' }); }
  }
  links.forEach((a, i) => a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey) return;
    e.preventDefault(); films.forEach(v => v.pause());
    const from = a.getBoundingClientRect(); LB.showModal(); show(i, from);
  }));
  const shut = () => LB.close();
  $('.lb__close').addEventListener('click', shut);
  $('.lb__prev').addEventListener('click', () => show(at - 1));
  $('.lb__next').addEventListener('click', () => show(at + 1));
  LB.addEventListener('click', e => { if (e.target === media || e.target === LB) shut(); });
  LB.addEventListener('keydown', e => { if (e.target.tagName === 'VIDEO') return; if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
  let x0 = null;   // swipe, but not on a reel: there a finger moves its timeline
  media.addEventListener('touchstart', e => { x0 = e.touches.length === 1 && e.target.tagName !== 'VIDEO' ? e.touches[0].clientX : null; }, { passive: true });
  media.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(at - Math.sign(dx)); }, { passive: true });
  LB.addEventListener('close', () => { if (LB.open) return; media.replaceChildren(); films.forEach(v => { if (v.seen) v.play().catch(() => {}); }); });
})();
