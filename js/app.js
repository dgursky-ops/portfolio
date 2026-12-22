(() => {
  'use strict';
  const EMAIL = ''; // shortcut: the Email buttons stay hidden until this is filled in
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flying = () => root.classList.contains('anim');
  const clamp = v => Math.min(1, Math.max(0, v));

  if (EMAIL) $$('[data-email]').forEach(a => { a.href = 'mailto:' + EMAIL; a.hidden = false; });

  /* ---------- the flight: scrolling moves a camera past all the work ---------- */
  const flight = $('.flight'), stage = $('.stage'), intro = $('.intro'), bar = $('.bar'), toStart = $('.to-start'), foot = $('.foot'), stops = $$('.stops a');
  const FOCAL = 1.5;    // depth: a picture is life-size at 0 slots away and doubles 0.75 slots later
  const STEP = 0.5;     // screens of scrolling from one picture to the next
  // Every item has a slot on the way. Project names get room before and after them.
  let slot = 1, chapter = -9, side = 0;
  const items = $$('.fly li:not(.break)').map((el, i, all) => {
    const title = el.classList.contains('title'), gap = 'gap' in el.dataset;
    slot += title ? 1.9 : all[i - 1].classList.contains('title') ? 2 : gap ? 1.8 : 1;
    if (title) chapter = slot; else if (gap) chapter = slot - 1.5;
    el.style.zIndex = all.length - i;
    return { el, title, gap, slot, chapter, side: title ? 0 : side++, link: $('a', el), video: $('video', el), shown: false };
  });
  const total = slot, chapters = items.filter(o => o.title), ends = [...chapters.slice(1), items.find(o => o.gap)].map(o => o.slot - 1);
  let W, H, start, range, cam = 0, target = 0, last = 0, raf = 0, lastY = scrollY, closing = false;

  function measure() {
    W = root.clientWidth; H = stage.clientHeight;
    start = flight.offsetTop; range = flight.offsetHeight - H;
  }
  function draw() {
    const phone = W < H, t0 = clamp(cam / 1.3);
    intro.style.opacity = 1 - clamp((t0 - .3) / .6);
    intro.style.transform = `scale(${1 + t0 * t0 * .7})`;
    for (const o of items) {
      const t = cam - o.slot, s = t < FOCAL * .9 ? FOCAL / (FOCAL - t) : 9;
      let a = o.title ? clamp((s - .56) / .18) * clamp((1.6 - s) / .35) : clamp((s - .2) / .1) * clamp((2.15 - s) / .2);
      if (!o.title) a *= clamp((cam - o.chapter - .4) / .35);   // the project's name comes first, then its pictures
      if (o.video && t > -7 && o.video.preload === 'none') o.video.preload = 'auto';
      o.el.classList.toggle('near', t > -6 && s < 3);
      if (!a && !o.shown) continue;
      o.shown = a > 0;
      // Pictures take turns left and right; on a phone also high and low, so two never cover each other at full size.
      // Once it is past life-size, a picture swings out sideways, whole and solid, instead of fading over the next one.
      const d = o.title || o === items.at(-1) ? 0 : o.side % 2 ? 1 : -1, up = d && (o.side % 4 > 1 ? 1 : -1);
      const lane = s < 1 ? s ** .75 : s, out = s > 1 ? (s - 1) ** 2 * (phone ? .95 : .4) : 0;
      const x = d * ((phone ? .12 : .235 + .02 * up) * lane + out) * W, y = (phone ? d * .165 : up * .06) * lane * H;
      o.el.style.opacity = a;
      o.el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${s})`;
      o.el.classList.toggle('live', a > .6 && !o.title);
      if (o.video) { if (!a) o.video.pause(); else if (o.video.paused) o.video.play().catch(() => {}); }
    }
    chapters.forEach((o, i) => {
      const p = (cam - o.slot + 1) / (ends[i] - o.slot + 1), on = p >= 0 && p < 1;
      stops[i].style.setProperty('--p', on ? p : 0);
      if (on) stops[i].setAttribute('aria-current', 'true'); else stops[i].removeAttribute('aria-current');
    });
  }
  // The page scrolls at its normal speed; the camera glides after it, so wheel steps never show.
  function tick(now) {
    const gap = target - cam, dt = last ? Math.min(.05, (now - last) / 1000) : .016;
    last = now;
    cam = calm || Math.abs(gap) < .001 ? target : cam + gap * (1 - Math.exp(-dt * 9));
    draw();
    raf = cam === target ? 0 : requestAnimationFrame(tick);
  }
  function onScroll() {
    const y = scrollY, end = start + range;
    bar.classList.toggle('solid', y > end + H * .5);
    // in About the button only shows on the way up, so it never sits on the text; the footer has its own link
    if (y !== lastY) toStart.classList.toggle('on', y > innerHeight * .9 && (y < end + H * .3 || y < lastY) && y + innerHeight < foot.offsetTop + 40);
    lastY = y;
    if (!flying()) return;
    if (y > end + H) items.forEach(o => o.video && o.video.pause());
    target = clamp((y - start) / range) * total;
    if (!raf && target !== cam) { last = 0; raf = requestAnimationFrame(tick); }
  }
  const settle = () => { onScroll(); cam = target; if (flying()) draw(); };

  /* ---------- jumps: fade out, move, fade in, so nothing rushes past ---------- */
  const slotY = s => start + s / total * range;
  const place = id => {
    const o = flying() && chapters.find(c => c.el.id === id);
    return id === 'top' ? 0 : o ? slotY(o.slot) : document.getElementById(id).getBoundingClientRect().top + scrollY;
  };
  function go(id) {
    const land = () => { scrollTo({ top: place(id), behavior: 'instant' }); settle(); };
    if (calm) return land();
    const main = $('main');
    main.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-out' }).onfinish = () => { land(); main.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' }); };
  }
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-go], .stops a');
    if (!el || e.metaKey || e.ctrlKey) return;
    e.preventDefault(); go(el.dataset.go || el.hash.slice(1));
  });
  // Keyboard: tabbing to a picture flies to it.
  items.forEach(o => o.link && o.link.addEventListener('focus', () => {
    if (!closing && flying() && o.link.matches(':focus-visible') && Math.abs(cam - o.slot) > .3) { scrollTo({ top: slotY(o.slot), behavior: 'instant' }); settle(); }
  }));

  /* ---------- the same work as a still grid ---------- */
  const view = $('.view');
  view.hidden = false;
  view.addEventListener('click', () => {
    view.textContent = root.classList.toggle('anim') ? 'Grid view' : 'Fly view';
    items.forEach(o => { o.shown = false; o.el.classList.remove('near', 'live'); o.el.style.opacity = o.el.style.transform = ''; if (o.video) o.video.pause(); });
    intro.style.opacity = intro.style.transform = '';
    scrollTo({ top: 0, behavior: 'instant' }); measure(); settle();
  });

  flight.style.setProperty('--len', Math.round((total * STEP + 1) * 100));
  addEventListener('resize', () => { if (root.clientWidth !== W || stage.clientHeight !== H) { measure(); settle(); } });   // a phone's address bar sliding away is not a resize
  addEventListener('scroll', onScroll, { passive: true });
  measure(); settle();
  const toHash = () => { const id = location.hash.slice(1); if (id && document.getElementById(id)) { scrollTo({ top: place(id), behavior: 'instant' }); settle(); } };
  addEventListener('hashchange', toHash);
  addEventListener('load', () => setTimeout(toHash));   // after the browser's own jump, which cannot find a flying title
  addEventListener('load', () => $$('.fly img').forEach(i => i.decode().catch(() => {})));   // unpack every picture early, so none stutters in
  window.flying = true;

  /* ---------- lightbox: any picture opens large, reels play in full with sound ---------- */
  const LB = $('.lb'), media = $('.lb__media'), cap = $('.lb__cap'), links = items.map(o => o.link).filter(Boolean);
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
    if (a.dataset.link) cap.append(Object.assign(document.createElement('a'), { href: a.dataset.link, target: '_blank', rel: 'noopener', textContent: 'Open ' + a.dataset.link.slice(8) }));
    if (from && !calm) { const to = el.getBoundingClientRect(); el.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.7,.2,1)' }); }
  }
  links.forEach((a, i) => a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey) return;
    e.preventDefault(); items.forEach(o => o.video && o.video.pause());
    const from = a.getBoundingClientRect(); LB.showModal(); show(i, from);
  }));
  const shut = () => { closing = true; LB.close(); };   // focus returns to the picture; that must not move the page
  LB.addEventListener('cancel', () => { closing = true; });
  $('.lb__close').addEventListener('click', shut);
  $('.lb__prev').addEventListener('click', () => show(at - 1));
  $('.lb__next').addEventListener('click', () => show(at + 1));
  LB.addEventListener('click', e => { if (e.target === media || e.target === LB) shut(); });
  LB.addEventListener('keydown', e => { if (e.target.tagName === 'VIDEO') return; if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
  let x0 = null;   // swipe, but not on a reel: there a finger moves its timeline
  media.addEventListener('touchstart', e => { x0 = e.touches.length === 1 && e.target.tagName !== 'VIDEO' ? e.touches[0].clientX : null; }, { passive: true });
  media.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(at - Math.sign(dx)); }, { passive: true });
  LB.addEventListener('close', () => { closing = false; if (LB.open) return; media.replaceChildren(); if (flying()) draw(); });
})();
