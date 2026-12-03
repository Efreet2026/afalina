/* «Афалина» · страница: два живых аквариума, каталог рыбок, корзина, рисунки комплектов, минута тишины. */
(function () {
  'use strict';
  const { Tank, Showcase, reduce } = window.ATANK;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const rub = n => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* без памяти — тоже работает */ } }
  };

  /* ---------- два аквариума: дневной наверху и вечерний внизу ---------- */

  const DAY = {
    seed: 7, gap: 0.028, airRate: 14, pearl: 1.3,
    floor: [0.862, 0.017, 5.3, 1.1, 0.008, 13.7, 0.4],
    floorN: [0.885, 0.012, 4.1, 0.6, 0.006, 11.3, 0.2],
    look: { top: '#106d67', mid: '#0b5550', bot: '#073e3a', ray: '#c4fbf2', rayI: 0.6, sand: '#c4ae82', air: '#0a2829', caus: 1, rayX: 0.66, rayXn: 0.55 },
    colors: {
      back: ['#215a3c', '#86cc72', '#1b5036', '#68b25c'],
      mid: ['#246f38', '#9ee070', '#21632f', '#7cc65a'], stem: '#2d6a35', rib: 'rgba(215,255,190,.45)',
      front: ['#08281a', '#1d5632', '#0b2f1e', '#256640'],
      stems: ['#4f8a3a', '#7d8b3b', '#b9643d', '#d65446', '#ef7487'],
      grass: ['#4f9f48', '#86cf66'],
      peb: ['rgba(120,110,90,.6)', 'rgba(175,165,138,.55)', 'rgba(80,75,62,.5)', 'rgba(205,195,165,.45)'],
      stone: ['#a5ab9c', '#6b7469', '#323a35'], moss: 'rgba(84,140,60,.42)', wood: ['#3a2819', '#6a4c33']
    },
    scape: [
      { t: 'vallis', x: 0.022, n: 12, h: [0.45, 0.86], spread: 0.022 },
      { t: 'vallis', x: 0.965, n: 13, h: [0.5, 0.9], spread: 0.035 },
      { t: 'stems', x: 0.85, n: 8, h: [0.3, 0.5], spread: 0.032 },
      { t: 'vallis', x: 0.53, n: 7, h: [0.2, 0.38], spread: 0.025, wide: true },
      { t: 'wood', x: 0.6, s: 0.34, d: 0.06 },
      { t: 'sword', x: 0.71, n: 11, len: 0.27 },
      { t: 'sword', x: 0.17, n: 9, len: 0.2 },
      { t: 'stone', x: 0.29, w: 0.11, h: 0.075, d: 0.35 },
      { t: 'stone', x: 0.36, w: 0.065, h: 0.045, d: 0.62 },
      { t: 'stone', x: 0.235, w: 0.05, h: 0.03, d: 0.8 },
      { t: 'stone', x: 0.8, w: 0.075, h: 0.05, d: 0.5 },
      { t: 'stone', x: 0.5, w: 0.04, h: 0.024, d: 0.85, wide: true },
      { t: 'air', x: 0.915, d: 0.28 },
      { t: 'grass', x0: 0.1, x1: 0.93, n: 170 },
      { t: 'crypt', x: -0.01, n: 7, len: 0.3 },
      { t: 'crypt', x: 1.01, n: 6, len: 0.26 }
    ],
    fish: [['cory', 4, { narrow: 0.75 }], ['neon', 22, { school: true, narrow: 0.65 }], ['guppy', 4, { variants: [0, 1, 2, 0], narrow: 0.75 }], ['angel', 2, { narrow: 1 }]]
  };

  const DUSK = {
    seed: 19, gap: 0.028, airRate: 4, pearl: 0,
    floor: [0.87, 0.015, 4.2, 2.3, 0.007, 12.1, 1.4],
    floorN: [0.89, 0.012, 3.6, 2.0, 0.005, 10.4, 0.9],
    look: { top: '#0b3f4b', mid: '#09313b', bot: '#06222a', ray: '#a9d8ff', rayI: 0.36, sand: '#6d6a58', air: '#07171c', caus: 0.5, rayX: 0.64, rayXn: 0.6 },
    colors: {
      back: ['#133a32', '#3f7a5c', '#10342d', '#336a50'],
      mid: ['#183f33', '#4a8a5f', '#15392f', '#3f7b54'], stem: '#1d4733', rib: 'rgba(170,230,200,.25)',
      front: ['#041a13', '#0f3424', '#061d15', '#143c2b'],
      stems: ['#2f5136', '#4b5a3a', '#6e4b45', '#7d4450', '#8a5060'],
      grass: ['#28563f', '#3e7356'],
      peb: ['rgba(80,85,80,.6)', 'rgba(110,115,105,.5)', 'rgba(50,55,52,.5)', 'rgba(130,135,125,.4)'],
      stone: ['#5b6766', '#38433f', '#1a2220'], moss: 'rgba(60,100,70,.38)', wood: ['#22170f', '#3b2a1d']
    },
    scape: [
      { t: 'vallis', x: 0.025, n: 10, h: [0.42, 0.82], spread: 0.025 },
      { t: 'vallis', x: 0.95, n: 15, h: [0.45, 0.92], spread: 0.05 },
      { t: 'wood', x: 0.74, s: 0.3, d: 0.08, flip: true },
      { t: 'sword', x: 0.62, n: 10, len: 0.24 },
      { t: 'stems', x: 0.5, n: 6, h: [0.2, 0.34], spread: 0.03, wide: true },
      { t: 'stone', x: 0.3, w: 0.09, h: 0.06, d: 0.45 },
      { t: 'stone', x: 0.86, w: 0.07, h: 0.045, d: 0.6 },
      { t: 'stone', x: 0.46, w: 0.05, h: 0.03, d: 0.8 },
      { t: 'air', x: 0.885, d: 0.3 },
      { t: 'grass', x0: 0.08, x1: 0.9, n: 130 },
      { t: 'crypt', x: -0.01, n: 6, len: 0.26 },
      { t: 'crypt', x: 1.01, n: 7, len: 0.3 }
    ],
    fish: [['cory', 3, { narrow: 1 }], ['neon', 12, { school: true, narrow: 0.75 }], ['angel', 2, { narrow: 1 }]]
  };

  const tanks = {}, baseCalm = { day: 1, dusk: 0.8 };
  $$('[data-tank]').forEach(el => {
    const name = el.dataset.tank;
    tanks[name] = new Tank(el, name === 'dusk' ? DUSK : DAY);
    tanks[name].calm = baseCalm[name];
  });

  // «Покормить рыбок» — то же, что клик по воде, но доступно с клавиатуры
  $$('[data-feed]').forEach(b => b.addEventListener('click', () => {
    const t = tanks[b.dataset.feed];
    if (t && t.W) t.feed(t.W * (0.56 + Math.random() * 0.22), t.surf + 12);
  }));

  /* ---------- рыбки в наличии ---------- */

  const FISH = [
    { id: 'neon', sp: 'neon', name: 'Неон голубой', lat: 'Paracheirodon innesi', note: 'Голубая полоса переливается под лампой. Держите стайкой от 10 рыбок, так им спокойнее.', size: 'до 4 см', temp: '22–26 °C', vol: 'от 40 л', price: 90, tags: 'new school' },
    { id: 'angel', sp: 'angel', name: 'Скалярия', lat: 'Pterophyllum scalare', note: 'Плавает медленно и величаво. Мирная, но мелких неонов со временем может принять за корм.', size: 'до 15 см', temp: '24–28 °C', vol: 'от 150 л', price: 450, tags: '' },
    { id: 'guppy', sp: 'guppy', name: 'Гуппи', lat: 'Poecilia reticulata', note: 'С неё начинали почти все аквариумисты. Живородящая: мальки появляются прямо в аквариуме.', size: 'до 5 см', temp: '22–28 °C', vol: 'от 20 л', price: 150, tags: 'new small' },
    { id: 'betta', sp: 'betta', name: 'Петушок', lat: 'Betta splendens', note: 'Дышит атмосферным воздухом, поэтому под крышкой нужен зазор. Один самец на аквариум.', size: 'до 7 см', temp: '25–28 °C', vol: 'от 20 л', price: 600, tags: 'new small' },
    { id: 'cory', sp: 'cory', name: 'Коридорас крапчатый', lat: 'Corydoras paleatus', note: 'Роется в песке, подбирает остатки корма и иногда смешно подмигивает.', size: 'до 7 см', temp: '20–25 °C', vol: 'от 50 л', price: 220, tags: 'new school' },
    { id: 'barb', sp: 'barb', name: 'Барбус суматранский', lat: 'Puntigrus tetrazona', note: 'Шустрый и полосатый. Щиплет длинные плавники, поэтому не селите его со скаляриями и петушками.', size: 'до 7 см', temp: '22–26 °C', vol: 'от 60 л', price: 120, tags: 'school' },
    { id: 'gold', sp: 'gold', name: 'Вуалехвост', lat: 'Carassius auratus', note: 'Золотая рыбка с хвостом-вуалью. Любит прохладную воду и простор: тропическим соседям не компания.', size: 'до 15 см', temp: '18–23 °C', vol: '50 л на рыбку', price: 350, tags: '' },
    { id: 'clown', sp: 'clown', name: 'Рыба-клоун', lat: 'Amphiprion ocellaris', note: 'Живёт парой и прячется в актинии. Нужен морской аквариум с плотностью воды 1,023–1,025.', size: 'до 8 см', temp: '24–27 °C', vol: 'от 80 л', price: 3900, tags: 'sea' }
  ];
  const byId = Object.fromEntries(FISH.map(f => [f.id, f]));

  const grid = $('#fish-grid');
  grid.innerHTML = FISH.map((f, i) => `
    <article class="fish" data-tags="${f.tags}">
      <div class="fish-tank" data-i="${i}"><canvas aria-hidden="true"></canvas></div>
      <div class="fish-body">
        <h3>${f.name}</h3>
        <p class="lat" lang="la">${f.lat}</p>
        <p class="note">${f.note}</p>
        <dl class="facts">
          <div><dt>Размер</dt><dd>${f.size}</dd></div>
          <div><dt>Вода</dt><dd>${f.temp}</dd></div>
          <div><dt>Аквариум</dt><dd>${f.vol}</dd></div>
        </dl>
        <div class="buy">
          <p class="price">${rub(f.price)} <small>за штуку</small></p>
          <button class="btn-add" type="button" data-add="${f.id}">В корзину</button>
        </div>
      </div>
    </article>`).join('');

  const shows = $$('.fish-tank canvas', grid).map((cv, i) => new Showcase(cv, FISH[i].sp, 0, (i + 1) * 0.37));
  const visible = new Set();
  let looping = false, last = 0;
  function cardsTick(now) {
    if (!visible.size || document.hidden) { looping = false; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    visible.forEach(s => s.draw(dt));
    requestAnimationFrame(cardsTick);
  }
  function cardsRun() {
    if (reduce || looping || !visible.size || document.hidden) return;
    looping = true; last = performance.now(); requestAnimationFrame(cardsTick);
  }
  const cardsIO = new IntersectionObserver(es => {
    for (const e of es) { const s = shows[+e.target.dataset.i]; if (e.isIntersecting) visible.add(s); else visible.delete(s); }
    cardsRun();
  }, { rootMargin: '40px' });
  const cardsRO = new ResizeObserver(es => es.forEach(e => { const s = shows[+e.target.dataset.i]; s.resize(); s.draw(0); }));
  $$('.fish-tank', grid).forEach(el => { cardsIO.observe(el); cardsRO.observe(el); });
  document.addEventListener('visibilitychange', cardsRun);
  $$('.fish', grid).forEach((card, i) => {
    card.addEventListener('pointerenter', () => { shows[i].hover = 1; });
    card.addEventListener('pointerleave', () => { shows[i].hover = 0; });
  });

  // фильтры
  $$('.chip').forEach(ch => ch.addEventListener('click', () => {
    const tag = ch.dataset.tag;
    $$('.chip').forEach(c => c.setAttribute('aria-pressed', String(c === ch)));
    $$('.fish', grid).forEach(card => { card.hidden = tag !== 'all' && !card.dataset.tags.split(' ').includes(tag); });
    grid.scrollTo({ left: 0 });
  }));

  // листалка на телефоне
  const slide = dir => {
    const card = $$('.fish', grid).find(c => !c.hidden);
    if (card) grid.scrollBy({ left: dir * (card.getBoundingClientRect().width + 12), behavior: reduce ? 'auto' : 'smooth' });
  };
  $$('[data-slide]').forEach(b => b.addEventListener('click', () => slide(+b.dataset.slide)));
  grid.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { slide(1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { slide(-1); e.preventDefault(); }
  });

  /* ---------- корзина ---------- */

  const cart = store.get('afalina-cart') || {};
  const cartEl = $('#cart'), panel = $('.cart-panel', cartEl);
  let lastFocus = null;

  function renderCart() {
    const ids = Object.keys(cart).filter(id => byId[id] && cart[id] > 0);
    const count = ids.reduce((a, id) => a + cart[id], 0);
    const sum = ids.reduce((a, id) => a + cart[id] * byId[id].price, 0);
    $$('[data-cart-count]').forEach(el => { el.textContent = count; el.hidden = !count; });
    $('#cart-list').innerHTML = ids.map(id => `
      <li>
        <span class="c-name">${byId[id].name}<small>${rub(byId[id].price)} за штуку</small></span>
        <span class="qty">
          <button type="button" data-dec="${id}" aria-label="Убрать одну: ${byId[id].name}">−</button>
          <span aria-live="polite">${cart[id]}</span>
          <button type="button" data-inc="${id}" aria-label="Добавить ещё: ${byId[id].name}">+</button>
        </span>
        <b>${rub(cart[id] * byId[id].price)}</b>
      </li>`).join('');
    $('#cart-empty').hidden = count > 0;
    $('#cart-foot').hidden = count === 0;
    $('#cart-total').textContent = rub(sum);
    store.set('afalina-cart', cart);
  }

  function openCart() {
    lastFocus = document.activeElement;
    cartEl.hidden = false;
    requestAnimationFrame(() => { cartEl.classList.add('is-open'); panel.focus(); });
  }
  function closeCart() {
    cartEl.classList.remove('is-open');
    setTimeout(() => { cartEl.hidden = true; }, reduce ? 0 : 260);
    if (lastFocus) lastFocus.focus();
  }
  $$('[data-open-cart]').forEach(b => b.addEventListener('click', openCart));
  cartEl.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) return closeCart();
    const inc = e.target.closest('[data-inc]'), dec = e.target.closest('[data-dec]');
    if (inc) { cart[inc.dataset.inc]++; renderCart(); }
    if (dec) { cart[dec.dataset.dec]--; if (cart[dec.dataset.dec] <= 0) delete cart[dec.dataset.dec]; renderCart(); }
  });

  grid.addEventListener('click', e => {
    const b = e.target.closest('[data-add]');
    if (!b) return;
    cart[b.dataset.add] = (cart[b.dataset.add] || 0) + 1;
    renderCart();
    b.classList.remove('is-added'); void b.offsetWidth; b.classList.add('is-added');
    b.textContent = 'Добавлено';
    clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = 'В корзину'; b.classList.remove('is-added'); }, 1500);
    $$('.cart-btn').forEach(c => { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); });
  });
  renderCart();

  /* ---------- рисунки аквариумов: комплекты в реальном масштабе и этапы запуска ---------- */

  function art(o) {
    let s0 = o.seed * 9301 + 49297;
    const R = () => (s0 = s0 * 16807 % 2147483647) / 2147483647;
    const step = o.kind === 'step';
    const vw = step ? 88 : 108, vh = step ? 56 : 72, base = step ? 53 : 70;
    const w = step ? 78 : o.w, h = step ? 44 : o.h, x0 = (vw - w) / 2, top = base - h, st = step ? o.stage : 4;
    const wl = top + Math.max(1.4, h * 0.06), sand = base - Math.max(2.6, h * 0.12);
    const g = st >= 4 ? 1 : st === 3 ? 0.8 : st >= 1 ? 0.5 : 0;
    const f = n => (Math.round(n * 100) / 100).toString();
    let s = `<svg viewBox="0 0 ${vw} ${vh}" role="img" aria-label="${o.label}">`;
    s += `<ellipse cx="${f(vw / 2)}" cy="${f(base + 0.9)}" rx="${f(w * 0.56)}" ry="1.5" fill="#011615" fill-opacity=".6"/>`;
    s += `<rect x="${f(x0)}" y="${f(top)}" width="${f(w)}" height="${f(h)}" rx=".9" fill="#bff3f3" fill-opacity=".06"/>`;
    s += `<rect x="${f(x0 + 0.35)}" y="${f(wl)}" width="${f(w - 0.7)}" height="${f(base - wl - 0.35)}" fill="url(#gWater)"/>`;
    s += `<path d="M${f(x0 + w * 0.14)} ${f(top)}H${f(x0 + w * 0.86)}L${f(x0 + w - 0.4)} ${f(base)}H${f(x0 + 0.4)}Z" fill="url(#gBeam)"/>`;
    s += `<path d="M${f(x0 + 0.35)} ${f(sand - 1)}Q${f(x0 + w * 0.45)} ${f(sand + 0.9)} ${f(x0 + w - 0.35)} ${f(sand - 0.2)}V${f(base - 0.35)}H${f(x0 + 0.35)}Z" fill="url(#gSand)"/>`;
    // техника на первом этапе: фильтр и обогреватель
    if (step && st <= 2) {
      s += `<rect x="${f(x0 + 2)}" y="${f(wl + 2)}" width="5" height="${f(h * 0.5)}" rx="1.2" fill="#162c2e" stroke="#bff3f3" stroke-opacity=".35" stroke-width=".3"/>`;
      for (let i = 0; i < 4; i++) s += `<path d="M${f(x0 + 3)} ${f(wl + 8 + i * 2.6)}h3" stroke="#5fe3e6" stroke-opacity=".5" stroke-width=".7" stroke-linecap="round"/>`;
      s += `<rect x="${f(x0 + w - 5)}" y="${f(wl + 2)}" width="1.8" height="${f(h * 0.55)}" rx=".9" fill="#d6fdff" fill-opacity=".22" stroke="#d6fdff" stroke-opacity=".5" stroke-width=".25"/>`;
      s += `<rect x="${f(x0 + w - 5.3)}" y="${f(wl + 0.8)}" width="2.4" height="2" rx=".5" fill="url(#gCoral)"/>`;
    }
    if (g > 0) {
      // коряга и камни
      const wx = x0 + w * 0.44, wy = sand + 0.4;
      s += `<path d="M${f(wx)} ${f(wy)}C${f(wx + w * 0.04)} ${f(wy - h * 0.12)} ${f(wx + w * 0.08)} ${f(wy - h * 0.2)} ${f(wx + w * 0.14)} ${f(wy - h * 0.32)}M${f(wx + w * 0.07)} ${f(wy - h * 0.16)}C${f(wx + w * 0.12)} ${f(wy - h * 0.2)} ${f(wx + w * 0.17)} ${f(wy - h * 0.2)} ${f(wx + w * 0.21)} ${f(wy - h * 0.24)}" fill="none" stroke="#5b3f28" stroke-width="${f(Math.max(1.1, w * 0.018))}" stroke-linecap="round"/>`;
      [[0.27, 0.07, '#7d867b'], [0.34, 0.045, '#5c655b'], [0.82, 0.055, '#6e776c']].forEach(([px, r, c]) => {
        s += `<ellipse cx="${f(x0 + w * px)}" cy="${f(sand + 0.6)}" rx="${f(w * r)}" ry="${f(w * r * 0.48)}" fill="${c}"/>`;
      });
      // валлиснерия по краям
      const leaf = (x, ht, c) => { const ln = (R() - 0.5) * 3, sw = (R() - 0.5) * 3; return `<path d="M${f(x)} ${f(sand)}q${f(ln)} ${f(-ht / 2)} ${f(ln * 2 + sw)} ${f(-ht)}" stroke="${c}" stroke-width="${f(0.7 + R() * 0.5)}" fill="none" stroke-linecap="round"/>`; };
      const room = sand - wl - 2, cols = ['#3f9a4e', '#5cb85a', '#2e7d43', '#7cc96a'];
      const nl = Math.max(4, Math.round(w / 7));
      for (let i = 0; i < nl; i++) s += leaf(x0 + 1.2 + R() * w * 0.18, room * (0.45 + R() * 0.5) * g, cols[i % 4]);
      for (let i = 0; i < nl; i++) s += leaf(x0 + w - 1.2 - R() * w * 0.14, room * (0.5 + R() * 0.48) * g, cols[(i + 1) % 4]);
      // красные стеблевые растения
      for (let i = 0; i < 4; i++) {
        const x = x0 + w * (0.72 + R() * 0.07), ht = room * (0.35 + R() * 0.25) * g;
        s += `<path d="M${f(x)} ${f(sand)}v${f(-ht * 0.55)}" stroke="#5f8a3c" stroke-width=".9" stroke-linecap="round"/><path d="M${f(x)} ${f(sand - ht * 0.55)}l${f((R() - 0.5) * 2)} ${f(-ht * 0.45)}" stroke="#d6524a" stroke-width="1.3" stroke-linecap="round"/>`;
      }
      // эхинодорус — розетка широких листьев
      const ex = x0 + w * 0.62, ey = sand + 0.6, L = room * 0.4 * g;
      for (let i = 0; i < 7; i++) {
        const a = -62 + i * 20.6, rad = a * Math.PI / 180, cx = ex + Math.sin(rad) * L / 2, cy = ey - Math.cos(rad) * L / 2;
        s += `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(L * 0.13)}" ry="${f(L / 2)}" transform="rotate(${f(a)} ${f(cx)} ${f(cy)})" fill="${i % 2 ? '#4caf50' : '#6cc24a'}"/>`;
      }
    }
    if (step && st === 2) {
      s += `<rect x="${f(x0 + 0.35)}" y="${f(wl)}" width="${f(w - 0.7)}" height="${f(base - wl - 0.35)}" fill="#e6f5e8" fill-opacity=".3"/>`;
      for (let i = 0; i < 22; i++) s += `<circle cx="${f(x0 + 2 + R() * (w - 4))}" cy="${f(sand - 1 - R() * h * 0.5)}" r=".35" fill="#eef7a8" fill-opacity=".8"/>`;
    }
    // рыбки
    const school = step ? (st === 3 ? { sGuppy: 4 } : st === 4 ? { sNeon: 7, sAngel: 1 } : {}) : o.fish;
    const dims = { sNeon: [5, 2], sGuppy: [6, 2.7], sAngel: [6.4, 8.8] };
    for (const id in school) {
      for (let i = 0; i < school[id]; i++) {
        const [fw, fh] = dims[id];
        const x = x0 + 3 + R() * (w - fw - 6), y = wl + 2 + R() * Math.max(1, sand - wl - fh - 5);
        const flip = R() < 0.5 ? ` transform="matrix(-1 0 0 1 ${f(2 * x + fw)} 0)"` : '';
        s += `<use href="#${id}" x="${f(x)}" y="${f(y)}" width="${fw}" height="${fh}"${flip}/>`;
      }
    }
    // пузырьки
    const bx = step && st <= 2 ? x0 + 7.5 : x0 + w * 0.9;
    for (let i = 0; i < 5; i++) s += `<circle cx="${f(bx + (R() - 0.5) * 1.4)}" cy="${f(wl + 2 + i * (sand - wl - 4) / 5)}" r="${f(0.35 + R() * 0.4)}" fill="none" stroke="#e0ffff" stroke-opacity=".7" stroke-width=".25"/>`;
    s += `<path d="M${f(x0 + 0.35)} ${f(wl)}H${f(x0 + w - 0.35)}" stroke="#d2ffff" stroke-opacity=".75" stroke-width=".3"/>`;
    s += `<rect x="${f(x0)}" y="${f(top)}" width="${f(w)}" height="${f(h)}" rx=".9" fill="none" stroke="#c8fbfb" stroke-opacity=".6" stroke-width=".45"/>`;
    s += `<path d="M${f(x0 + w * 0.07)} ${f(top + h * 0.6)}L${f(x0 + w * 0.2)} ${f(top + h * 0.12)}" stroke="#fff" stroke-opacity=".1" stroke-width="${f(Math.max(1.2, w * 0.025))}" stroke-linecap="round"/>`;
    s += `<rect x="${f(x0 - 0.6)}" y="${f(top - 2.3)}" width="${f(w + 1.2)}" height="2.3" rx=".7" fill="#0a1f21" stroke="#c8fbfb" stroke-opacity=".3" stroke-width=".25"/>`;
    s += `<path d="M${f(x0 + 1.2)} ${f(top + 0.2)}H${f(x0 + w - 1.2)}" stroke="#e2feff" stroke-width=".45" stroke-linecap="round"/>`;
    return s + '</svg>';
  }
  $$('[data-art]').forEach(el => { el.innerHTML = art(JSON.parse(el.dataset.art)); });

  /* ---------- меню на узком экране ---------- */

  const menuBtn = $('.menu-btn');
  const setMenu = open => { menuBtn.setAttribute('aria-expanded', String(open)); document.body.classList.toggle('nav-open', open); };
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  $('#nav').addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });

  /* ---------- звук воды: шум фильтра и бульканье распылителя, только по нажатию ---------- */

  const sound = {
    ctx: null, on: false, timer: 0,
    init() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      let c;
      try { c = this.ctx = new AC(); } catch (e) { return false; }
      this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(c.destination);
      const sr = c.sampleRate, len = sr * 6, fade = (sr * 0.5) | 0, raw = new Float32Array(len + fade);
      let v = 0;
      for (let i = 0; i < raw.length; i++) { v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02; raw[i] = v * 3.2; }
      const buf = c.createBuffer(1, len, sr), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = i < fade ? raw[i] * (i / fade) + raw[len + i] * (1 - i / fade) : raw[i];
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.4;
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.08; lg.gain.value = 180;
      lfo.connect(lg); lg.connect(lp.frequency);
      const g = c.createGain(); g.gain.value = 0.32;
      src.connect(lp); lp.connect(g); g.connect(this.out);
      src.start(); lfo.start();
      return true;
    },
    bloop() {
      const c = this.ctx, t = c.currentTime + 0.01, f0 = 520 + Math.random() * 900;
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * (1.5 + Math.random()), t + 0.07);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.025 + Math.random() * 0.035, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.14);
    },
    start() {
      if (!this.ctx && !this.init()) return false;
      const r = this.ctx.resume();
      if (r && r.catch) r.catch(() => {}); // браузер может не разрешить звук — страница работает и без него
      this.on = true;
      const now = this.ctx.currentTime, gn = this.out.gain;
      gn.cancelScheduledValues(now); gn.setValueAtTime(gn.value, now); gn.linearRampToValueAtTime(0.9, now + 1.6);
      const loop = () => { if (!this.on) return; if (Math.random() < 0.8) this.bloop(); this.timer = setTimeout(loop, 140 + Math.random() * 460); };
      loop();
      return true;
    },
    stop() {
      if (!this.ctx) return;
      this.on = false; clearTimeout(this.timer);
      const now = this.ctx.currentTime, gn = this.out.gain;
      gn.cancelScheduledValues(now); gn.setValueAtTime(gn.value, now); gn.linearRampToValueAtTime(0, now + 0.6);
    }
  };

  /* ---------- минута тишины: аквариум на весь экран ---------- */

  const bar = $('#calm-bar'), soundBtn = $('#calm-sound');
  let calmName = null, idle = 0, calmFrom = null, calmY = 0;
  const wake = () => {
    document.body.classList.remove('is-still');
    clearTimeout(idle);
    idle = setTimeout(() => { if (calmName) document.body.classList.add('is-still'); }, 2800);
  };
  function enterCalm(name) {
    const t = tanks[name];
    if (!t) return;
    calmFrom = document.activeElement;
    calmName = name;
    calmY = window.scrollY;
    // раздел держит свою высоту, пока аквариум развёрнут: страница под ним не сдвигается
    const box = t.el.parentElement;
    box.style.minHeight = box.offsetHeight + 'px';
    t.el.classList.add('is-full');
    document.body.classList.add('is-calm');
    t.calm = baseCalm[name] * 0.75;
    bar.hidden = false;
    $('#calm-exit').focus({ preventScroll: true });
    window.dispatchEvent(new Event('afalina:calm'));
    wake();
  }
  function exitCalm() {
    if (!calmName) return;
    const t = tanks[calmName];
    t.el.classList.remove('is-full');
    t.el.parentElement.style.minHeight = '';
    t.calm = baseCalm[calmName];
    document.body.classList.remove('is-calm', 'is-still');
    window.scrollTo({ top: calmY, behavior: 'instant' }); // без полосы прокрутки страница чуть смещается — возвращаем на место
    bar.hidden = true;
    sound.stop(); soundBtn.setAttribute('aria-pressed', 'false');
    calmName = null;
    window.dispatchEvent(new Event('afalina:calm'));
    if (calmFrom) calmFrom.focus({ preventScroll: true });
  }
  $$('[data-calm]').forEach(b => b.addEventListener('click', () => enterCalm(b.dataset.calm)));
  $('#calm-exit').addEventListener('click', exitCalm);
  soundBtn.addEventListener('click', () => {
    const on = soundBtn.getAttribute('aria-pressed') !== 'true';
    if (on) { if (sound.start()) soundBtn.setAttribute('aria-pressed', 'true'); }
    else { sound.stop(); soundBtn.setAttribute('aria-pressed', 'false'); }
  });
  ['pointermove', 'pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (calmName) wake(); }, { passive: true }));
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (calmName) exitCalm();
    else if (!cartEl.hidden) closeCart();
    else if (document.body.classList.contains('nav-open')) setMenu(false);
  });

  /* ---------- редкие пузырьки, поднимающиеся вдоль всей страницы ---------- */

  (function drift() {
    const cv = $('#drift');
    if (!cv || reduce) return;
    const ctx = cv.getContext('2d'), sprite = window.AFISH.bubble(32), N = 14;
    let W = 0, H = 0, d = 1, list = [], on = false, prev = 0;
    const size = () => { d = Math.min(window.devicePixelRatio || 1, 2); W = window.innerWidth; H = window.innerHeight; cv.width = Math.round(W * d); cv.height = Math.round(H * d); };
    const spawn = y => {
      const left = Math.random() < 0.5, x = left ? Math.random() * W * 0.08 : W - Math.random() * W * 0.08;
      list.push({ x, y: y == null ? H + 10 : y, r: 1.5 + Math.random() * 3.5, vy: -(14 + Math.random() * 22), s: Math.random() * 6.28, a: 0.22 + Math.random() * 0.3 });
    };
    size(); window.addEventListener('resize', size);
    for (let i = 0; i < N; i++) spawn(Math.random() * H);
    const tick = now => {
      if (!on) return;
      const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, W, H);
      for (const b of list) {
        b.y += b.vy * dt; b.x += Math.sin(now / 700 + b.s) * 0.25;
        ctx.globalAlpha = b.a; ctx.drawImage(sprite, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
      }
      list = list.filter(b => b.y > -12);
      while (list.length < N) spawn();
      requestAnimationFrame(tick);
    };
    const run = () => {
      const want = !document.hidden && !document.body.classList.contains('is-calm');
      if (want && !on) { on = true; prev = performance.now(); requestAnimationFrame(tick); } else if (!want) on = false;
    };
    document.addEventListener('visibilitychange', run);
    window.addEventListener('afalina:calm', run);
    run();
  })();
})();
