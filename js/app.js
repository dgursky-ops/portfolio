(() => {
  'use strict';
  const EMAIL = ''; // shortcut: the Email buttons stay hidden until this is filled in
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches && !root.classList.contains('motion');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  if (EMAIL) $$('[data-email]').forEach(a => { a.href = 'mailto:' + EMAIL; a.hidden = false; });

  /* ---------- the flight: scrolling flies the camera through all the work ---------- */
  const flight = $('.flight'), stage = $('.flight__stage'), items = $$('.fly li');
  const n = items.length;
  const bg = document.createElement('p');
  bg.className = 'bgword'; bg.setAttribute('aria-hidden', 'true'); stage.prepend(bg);
  const toStart = document.createElement('button');
  toStart.type = 'button'; toStart.className = 'to-start'; toStart.textContent = 'Back to start';
  toStart.addEventListener('click', () => scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }));
  document.body.append(toStart);
  addEventListener('scroll', () => toStart.classList.toggle('on', scrollY > innerHeight * 0.9), { passive: true });
  const WORDS = { vnzh: 'Permits', norraen: 'Norræn', polishkurs: 'Polishkurs', soup: 'Soup Station' };
  const END = 0.97;                 // the last picture has passed at 97% of the flight
  const L = 0.2;                    // how much of the flight one picture takes from far away to past the camera
  // Groups play one after another, with a short gap between them.
  const GAP = 2.6;
  const slots = []; items.forEach((li, i) => { const g = li.dataset.g, prev = items[i - 1]; slots.push(i ? slots[i - 1] + 1 + (prev.dataset.g !== g ? GAP : 0) : 0); });
  const lastSlot = slots[slots.length - 1];
  const groups = [];
  items.forEach((li, i) => {
    const g = li.dataset.g, a = slots[i] * (1 - L) / lastSlot;
    const last = groups[groups.length - 1];
    if (last && last.g === g) last.end = a + L; else groups.push({ g, start: a, end: a + L });
  });
  // Lanes the pictures fly in: [x, y] as shares of half the screen.
  const LANES = [[-0.55, -0.3], [0.55, 0.28], [-0.5, 0.32], [0.5, -0.32], [-0.6, 0.02], [0.6, -0.05]];
  if (!calm) {
    root.classList.add('anim');
    flight.style.setProperty('--len', Math.round(n * 0.6 + 4));
  }
  let ticking = false;
  function frame() {
    ticking = false;
    if (calm) return;
    const vh = innerHeight, vw = innerWidth;
    const r = flight.getBoundingClientRect();
    const inView = r.bottom > 0 && r.top < vh;
    stage.style.visibility = inView ? '' : 'hidden';
    if (!inView) { items.forEach(li => { const v = $('video', li); if (v && !v.paused) v.pause(); }); return; }
    const p = clamp(-r.top / (r.height - vh));
    const scrolled = Math.max(0, -r.top);
    const intro = 1 - ease(clamp((scrolled - vh * 0.15) / (vh * 0.7)));   // holds for a moment, then fades over most of a screen
    stage.style.setProperty('--intro', intro);
    stage.style.setProperty('--intro-s', 1 + (1 - intro) * 0.25);
    const startP = (vh * 0.6) / (r.height - vh);                         // pictures start once the title is mostly gone
    const q = clamp((p - startP) / (END - startP));
    items.forEach((li, i) => {
      const local = clamp((q - slots[i] * (1 - L) / lastSlot) / L);
      const z = -2000 + local * 2700;
      let o = clamp(local / 0.08) * clamp((700 - z) / 380);
      if (local <= 0 || local >= 1) o = 0;
      const [lx, ly] = LANES[i % LANES.length];
      li.style.opacity = o;
      li.style.zIndex = Math.round(local * 100);
      li.style.transform = `translate(-50%, -50%) translate3d(${lx * vw * 0.5}px, ${ly * vh * 0.5}px, ${z}px)`;
      li.classList.toggle('live', o > 0.35);
      const v = $('video', li);
      if (v) { if (o > 0) { if (v.paused) v.play().catch(() => {}); } else if (!v.paused) v.pause(); }
    });
    // The big pale word names the group in flight and grows with that group's progress.
    let cur = null, gp = 0;
    for (const G of groups) { const t = (q - G.start) / (G.end - G.start); if (t > 0 && t < 1) { cur = G; gp = t; } }
    const word = cur ? WORDS[cur.g] : '';
    if (bg.textContent !== word) { bg.textContent = word; bg.style.fontSize = `${Math.min(34, 170 / Math.max(1, word.length))}vw`; }
    bg.style.opacity = cur ? clamp(gp / 0.12) * clamp((1 - gp) / 0.15) : 0;
    bg.style.transform = `translate(-50%, -50%) scale(${0.8 + gp * 0.9})`;
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  frame();

  // "Work" goes to the very beginning: the name, then the flight.
  $$('[data-go="work"]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  }));

  /* ---------- lightbox: any picture opens large ---------- */
  const LB = $('.lb'), media = $('.lb__media', LB), cap = $('.lb__cap', LB);
  const shots = items.filter(li => $('button', li));
  let at = 0;
  function show(i) {
    at = (i + shots.length) % shots.length;
    const src = $('img, video', shots[at]);
    const el = src.tagName === 'VIDEO' ? Object.assign(document.createElement('video'), { src: src.src, controls: true, autoplay: true, playsInline: true }) : Object.assign(new Image(), { src: src.src, alt: src.alt });
    media.replaceChildren(el);
    cap.textContent = ($('p', shots[at]) || {}).textContent || $('img, video', shots[at]).getAttribute('alt') || $('img, video', shots[at]).getAttribute('aria-label') || '';
  }
  shots.forEach((li, i) => $('button', li).addEventListener('click', () => { show(i); LB.showModal(); }));
  $('.lb__close', LB).addEventListener('click', () => LB.close());
  $('.lb__prev', LB).addEventListener('click', () => show(at - 1));
  $('.lb__next', LB).addEventListener('click', () => show(at + 1));
  LB.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
  LB.addEventListener('close', () => media.replaceChildren());
})();
