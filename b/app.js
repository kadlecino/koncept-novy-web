/* PROFI CREDIT, koncept homepage – varianta B.
   Kalkulačka, formulář krok 1, pracovní doba, menu, sticky lišta, pohyb.
   Výpočty a logika převzaté z varianty A. Nic se nikam neposílá.
   Test mimo pracovní dobu: index.html?cas=2026-12-04T21:30 */
(() => {
  'use strict';
  // třída .js až tady: když skript selže, obsah (.rv) zůstane vidět
  document.documentElement.classList.add('js');

  /* ------------------------------------------------------------ helpers */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const nf = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 });
  const kc = n => nf.format(Math.round(n)) + ' Kč';
  const digits = v => Number(String(v).replace(/[^\d]/g, '')) || 0;
  const payment = (P, rateYear, n) => { const r = rateYear / 100 / 12; return P * r / (1 - Math.pow(1 + r, -n)); };
  const RATES = { os: 7.21, sl: 7.41, po: 9.82 };
  const LIMITS = { min: 10000, max: 250000, step: 5000 };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  /* ------------------------------------------------------------ time: Po–Pá 8–18, svátky ČR */
  const now = (() => {
    const q = new URLSearchParams(location.search).get('cas');
    const d = q ? new Date(q) : new Date();
    return isNaN(d) ? new Date() : d;
  })();
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
      g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
      l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }
  function isHoliday(d) {
    const md = `${d.getDate()}.${d.getMonth() + 1}`;
    if (['1.1', '1.5', '8.5', '5.7', '6.7', '28.9', '28.10', '17.11', '24.12', '25.12', '26.12'].includes(md)) return true;
    const e = easter(d.getFullYear());
    const fri = new Date(e); fri.setDate(e.getDate() - 2);
    const mon = new Date(e); mon.setDate(e.getDate() + 1);
    return [fri, mon].some(x => x.getDate() === d.getDate() && x.getMonth() === d.getMonth());
  }
  const workday = d => d.getDay() >= 1 && d.getDay() <= 5 && !isHoliday(d);
  const isOpen = d => workday(d) && d.getHours() >= 8 && d.getHours() < 18;
  function nextOpen(d) {
    const x = new Date(d); x.setSeconds(0, 0);
    if (workday(x) && x.getHours() < 8) { x.setHours(8, 0); return x; }
    do { x.setDate(x.getDate() + 1); } while (!workday(x));
    x.setHours(8, 0); return x;
  }
  const DAYS = ['v neděli', 'v pondělí', 'v úterý', 've středu', 've čtvrtek', 'v pátek', 'v sobotu'];
  function whenText(at, from) {
    const sameDay = at.toDateString() === from.toDateString();
    const tomorrow = new Date(from); tomorrow.setDate(from.getDate() + 1);
    const date = `${at.getDate()}. ${at.getMonth() + 1}.`;
    if (sameDay) return 'dnes od 8:00';
    if (at.toDateString() === tomorrow.toDateString()) return `zítra (${date}) od 8:00`;
    return `${DAYS[at.getDay()]} ${date} od 8:00`;
  }
  const open = isOpen(now);
  const next = nextOpen(now);
  document.documentElement.dataset.open = open ? 'yes' : 'no';
  $$('[data-open-only]').forEach(el => { el.hidden = !open; });
  $$('[data-closed-only]').forEach(el => { el.hidden = open; });
  $$('[data-next-open]').forEach(el => { el.textContent = whenText(next, now); });

  /* ------------------------------------------------------------ tabs + sliding red underline */
  const tabs = $$('[data-tab-btn]');
  const tabInk = $('.tabs__ink');
  let current = 'osobni';
  function placeInk() {
    const t = tabs.find(x => x.dataset.tabBtn === current);
    if (!t || !t.offsetParent) return;
    tabInk.style.setProperty('--ink-x', t.offsetLeft + 'px');
    tabInk.style.setProperty('--ink-w', t.offsetWidth + 'px');
  }
  function selectTab(id, focus = false) {
    current = id;
    tabs.forEach(t => {
      const on = t.dataset.tabBtn === id;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      $('#' + t.getAttribute('aria-controls')).hidden = !on;
      if (on && focus) t.focus();
    });
    placeInk();
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectTab(t.dataset.tabBtn));
    t.addEventListener('keydown', e => {
      let j = null;
      if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
      if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
      if (e.key === 'Home') j = 0;
      if (e.key === 'End') j = tabs.length - 1;
      if (j !== null) { e.preventDefault(); selectTab(tabs[j].dataset.tabBtn, true); }
    });
  });
  addEventListener('resize', placeInk);
  document.fonts?.ready.then(placeInk);

  /* ------------------------------------------------------------ amounts: field + slider in sync */
  const state = { os: { amount: 120000, term: 48 }, sl: { amount: 200000, term: 60, now: 0, count: 2 }, po: { amount: 115000, term: 36 }, need: 'a' };
  const clamp = v => Math.min(LIMITS.max, Math.max(LIMITS.min, v));
  const fill = r => r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%');
  function setRange(key, v) {
    const r = $(`[data-range="${key}"]`);
    r.value = clamp(v);
    r.setAttribute('aria-valuetext', nf.format(clamp(v)) + ' korun');
    fill(r);
  }
  $$('[data-range]').forEach(r => {
    const key = r.dataset.range;
    fill(r);
    r.addEventListener('input', () => {
      const v = Number(r.value);
      state[key].amount = v;
      $(`[data-amount="${key}"]`).value = nf.format(v);
      r.setAttribute('aria-valuetext', nf.format(v) + ' korun');
      fill(r);
      render();
    });
  });
  $$('[data-amount]').forEach(inp => {
    const key = inp.dataset.amount;
    inp.addEventListener('input', () => {
      const v = digits(inp.value);
      state[key].amount = key === 'sl' ? v : clamp(v || LIMITS.min);
      setRange(key, v);
      render();
    });
    inp.addEventListener('blur', () => {
      let v = digits(inp.value);
      if (key !== 'sl') v = clamp(Math.round(v / 1000) * 1000 || LIMITS.min);
      else v = Math.max(LIMITS.min, v);
      state[key].amount = v;
      inp.value = nf.format(v);
      setRange(key, v);
      render();
    });
    inp.addEventListener('keydown', e => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const v = clamp((digits(inp.value) || LIMITS.min) + (e.key === 'ArrowUp' ? 1000 : -1000));
      state[key].amount = v; inp.value = nf.format(v); setRange(key, v); render();
    });
  });
  const slNow = $('[data-money="sl-now"]');
  slNow.addEventListener('input', () => { state.sl.now = digits(slNow.value); render(); });
  slNow.addEventListener('blur', () => { const v = digits(slNow.value); slNow.value = v ? nf.format(v) : ''; });

  $$('[data-term]').forEach(g => g.addEventListener('change', e => { state[g.dataset.term].term = Number(e.target.value); render(); }));
  $('[data-count="sl"]').addEventListener('change', e => { state.sl.count = Number(e.target.value); render(); });
  $('[data-need]').addEventListener('change', e => {
    state.need = e.target.value;
    $$('[data-need-panel]').forEach(p => { p.hidden = p.dataset.needPanel !== state.need; });
  });

  /* ------------------------------------------------------------ the big number: counts to the new value */
  const easeOut = t => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));
  function tween(el, to) {
    const from = el._v ?? to;
    el._v = to;
    cancelAnimationFrame(el._raf);
    if (reduced.matches || from === to) { el.textContent = nf.format(Math.round(to)); return; }
    const t0 = performance.now(), dur = 560;
    const step = t => {
      const p = Math.min(1, (t - t0) / dur);
      el.textContent = nf.format(Math.round(from + (to - from) * easeOut(p)));
      if (p < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
  }
  const srTimers = {};
  function speak(key, text) {
    clearTimeout(srTimers[key]);
    srTimers[key] = setTimeout(() => { const el = $(`[data-sr="${key}"]`); if (el) el.textContent = text; }, 700);
  }

  /* ------------------------------------------------------------ outputs */
  const out = k => $(`[data-out="${k}"]`);
  const big = k => $(`[data-tween="${k}"]`);
  function render() {
    const os = payment(state.os.amount, RATES.os, state.os.term);
    tween(big('os-pay'), Math.round(os));
    out('os-total').textContent = kc(Math.round(os) * state.os.term);
    speak('os', `Měsíční splátka cca ${kc(os)}, celkem ${kc(Math.round(os) * state.os.term)}.`);

    const slAmount = Math.min(state.sl.amount, LIMITS.max);
    const over = state.sl.amount > LIMITS.max;
    out('sl-over').hidden = !over;
    $$('[data-sl-result]').forEach(el => { el.hidden = over; });
    $('[data-cta="slouceni"]').textContent = over ? 'Chci, aby mi poradce zavolal' : 'Chci nabídku na sloučení';
    const sl = payment(Math.max(slAmount, LIMITS.min), RATES.sl, state.sl.term);
    tween(big('sl-pay'), Math.round(sl));
    out('sl-pay').textContent = kc(sl);
    out('sl-total').textContent = kc(Math.round(sl) * state.sl.term);
    out('sl-count').textContent = String(state.sl.count);
    speak('sl', over
      ? 'Sloučit můžeme nejvýš 250 000 Kč. Nechte nám číslo, poradce s vámi projde, co jde udělat.'
      : `Nová měsíční splátka cca ${kc(sl)}, celkem ${kc(Math.round(sl) * state.sl.term)}.`);
    out('sl-now').textContent = state.sl.now ? kc(state.sl.now) : '–';
    const diff = state.sl.now ? state.sl.now - Math.round(sl) : null;
    out('sl-diff').textContent = diff === null
      ? 'Zadejte, kolik teď splácíte, a uvidíte rozdíl v měsíční splátce.'
      : diff === 0 ? 'Nová splátka je stejná jako dnes.'
        : `Nová splátka je o ${kc(Math.abs(diff))} ${diff > 0 ? 'nižší' : 'vyšší'} než dnes.`;

    const po = payment(state.po.amount, RATES.po, state.po.term);
    tween(big('po-pay'), Math.round(po));
    out('po-total').textContent = kc(Math.round(po) * state.po.term);
    speak('po', `Měsíční splátka cca ${kc(po)}, celkem ${kc(Math.round(po) * state.po.term)}.`);
  }

  /* ------------------------------------------------------------ the three views of the card */
  const calc = $('#kalkulacka');
  const views = $$('[data-view]', calc);
  let product = 'osobni';
  const show = name => { views.forEach(v => { v.hidden = v.dataset.view !== name; }); if (name === 'calc') placeInk(); };
  const LABEL = {
    osobni: 'Osobní půjčka', slouceni: 'Sloučení půjček', podnikatelska: 'Podnikatelská půjčka',
    'podnikatel-250-500': 'Úvěr pro podnikatele 250–500 tisíc Kč', byznys: 'Byznys půjčka se zástavou nemovitosti',
  };
  function summary() {
    const parts = [LABEL[product]];
    if (product === 'osobni') parts.push(kc(state.os.amount), `${state.os.term} měsíců`, `cca ${kc(payment(state.os.amount, RATES.os, state.os.term))} měsíčně`);
    if (product === 'slouceni' && state.sl.amount > LIMITS.max) parts.push(`zbývá víc než ${kc(LIMITS.max)}`);
    else if (product === 'slouceni') {
      parts.push(`${state.sl.count} ${state.sl.count === 1 ? 'půjčka' : state.sl.count < 5 ? 'půjčky' : 'půjček'}`, `zbývá ${kc(Math.min(state.sl.amount, LIMITS.max))}`, `${state.sl.term} měsíců`, `cca ${kc(payment(Math.min(state.sl.amount, LIMITS.max), RATES.sl, state.sl.term))} měsíčně`);
    }
    if (product === 'podnikatelska') parts.push(kc(state.po.amount), `${state.po.term} měsíců`, `cca ${kc(payment(state.po.amount, RATES.po, state.po.term))} měsíčně`);
    return parts.join(' · ');
  }
  const scrollToCalc = () => calc.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'start' });
  function openForm() {
    const biz = ['podnikatelska', 'podnikatel-250-500', 'byznys'].includes(product);
    $('[data-biz-only]').hidden = !biz;
    $('[data-byznys-only]').hidden = product !== 'byznys';
    out('summary').textContent = summary();
    show('form');
    scrollToCalc();
    $('#form-h').focus({ preventScroll: true });
  }
  $$('[data-cta]').forEach(b => b.addEventListener('click', () => { product = b.dataset.cta; openForm(); }));
  $('[data-back]').addEventListener('click', () => { show('calc'); $(`[data-tab-btn="${current}"]`).focus(); });

  /* links elsewhere on the page that pick a tab (and in Podnikám an amount band) */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-tab], [data-open-form]');
    if (!a) return;
    closeMenu();
    if (a.hasAttribute('data-open-form')) {
      e.preventDefault();
      product = current === 'slouceni' ? 'slouceni' : current === 'podnikam' ? 'podnikatelska' : 'osobni';
      openForm();
      return;
    }
    show('calc');
    selectTab(a.dataset.tab);
    if (a.dataset.need) {
      const r = $(`[data-need] input[value="${a.dataset.need}"]`);
      r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true }));
    }
    e.preventDefault();
    scrollToCalc();
    $(`[data-tab-btn="${a.dataset.tab}"]`).focus({ preventScroll: true });
    history.replaceState(null, '', '#kalkulacka');
  });

  /* ------------------------------------------------------------ form step 1 */
  const form = $('.lead-form');
  const fName = $('#f-name'), fPhone = $('#f-phone'), fIco = $('#f-ico');
  function setErr(input, msg) {
    const field = input.closest('.field');
    const err = $('#' + input.id + '-err');
    field.classList.toggle('has-error', !!msg);
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    err.textContent = msg || '';
    err.hidden = !msg;
    return !msg;
  }
  const phoneDigits = () => fPhone.value.replace(/\D/g, '').replace(/^(00420|420)(?=\d{9}$)/, '');
  const checks = {
    'f-name': () => setErr(fName, fName.value.trim().split(/\s+/).filter(Boolean).length < 2 ? 'Napište jméno i příjmení, například Jana Nováková.' : ''),
    'f-phone': () => {
      const d = phoneDigits();
      if (!d) return setErr(fPhone, 'Napište telefon, na který vám poradce zavolá.');
      return setErr(fPhone, /^[2-79]\d{8}$/.test(d) ? '' : 'Telefon má 9 číslic, například 777 123 456.');
    },
    'f-ico': () => setErr(fIco, !fIco.value.trim() || /^\d{8}$/.test(fIco.value.replace(/\s/g, '')) ? '' : 'IČO má 8 číslic. Pole můžete nechat prázdné.'),
  };
  [fName, fPhone, fIco].forEach(i => {
    i.addEventListener('blur', () => { if (i.value.trim() || i.dataset.touched) checks[i.id](); i.dataset.touched = '1'; });
    i.addEventListener('input', () => { if (i.getAttribute('aria-invalid') === 'true') checks[i.id](); });
  });
  fPhone.addEventListener('input', () => {
    const d = fPhone.value.replace(/\D/g, '');
    if (d.length <= 9 && !/^00|^420/.test(d)) fPhone.value = d.replace(/(\d{3})(?=\d)/g, '$1 ').trim();
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    if ($('#f-web').value) return;   // honeypot
    const ok = [checks['f-name'](), checks['f-phone'](), $('[data-biz-only]').hidden || checks['f-ico']()];
    if (ok.includes(false)) {
      const first = $('[aria-invalid="true"]', form);
      first?.focus();
      return;
    }
    const tel = '+420 ' + phoneDigits().replace(/(\d{3})(?=\d)/g, '$1 ');
    out('done-title').textContent = open
      ? 'Děkujeme. Brzy vám zavoláme.'
      : `Děkujeme. Zavoláme vám ${whenText(next, now)}.`;
    out('done-when').textContent = open
      ? `Poradce vám zavolá na číslo ${tel} v pracovní době, Po–Pá 8–18.`
      : `Teď máme zavřeno. Poradce vám zavolá na číslo ${tel}.`;
    const prep = ['občanský průkaz', 'potvrzení příjmu'];
    if (product === 'slouceni') prep.push('smlouvy nebo výpisy ke stávajícím půjčkám');
    if (['podnikatelska', 'podnikatel-250-500', 'byznys'].includes(product)) prep.push('IČO a přehled o podnikání');
    out('prepare').innerHTML = prep.map(p => `<li>${p}</li>`).join('');
    out('summary-done').textContent = summary();
    show('done');
    calc.scrollIntoView({ block: 'start' });
    $('#done-h').focus({ preventScroll: true });
  });
  $$('[data-view="done"] input[name="slot"]').forEach(r => r.addEventListener('change', () => {
    out('slot-note').textContent = `Poznamenali jsme si: ${whenText(next, now).replace(' od 8:00', '')} mezi ${r.value.replace('-', ' a ')} hodinou.`;
  }));

  /* ------------------------------------------------------------ header: dropdown, mobile menu, closed panel */
  const drop = $('.drop'), dropBtn = $('.drop__btn');
  const setDrop = on => { drop.classList.toggle('is-open', on); dropBtn.setAttribute('aria-expanded', on ? 'true' : 'false'); };
  dropBtn.addEventListener('click', () => setDrop(!drop.classList.contains('is-open')));
  drop.addEventListener('mouseenter', () => setDrop(true));
  drop.addEventListener('mouseleave', () => setDrop(false));
  drop.addEventListener('focusout', e => { if (!drop.contains(e.relatedTarget)) setDrop(false); });
  $$('.drop__menu a').forEach(a => a.addEventListener('click', () => setDrop(false)));

  const menu = $('#mmenu'), menuBtn = $('.mbtn--menu');
  function closeMenu() {
    if (menu.hidden) return;
    menu.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.textContent = 'Menu';
    document.body.classList.remove('menu-open');
  }
  menuBtn.addEventListener('click', () => {
    if (!menu.hidden) { closeMenu(); menuBtn.focus(); return; }
    menu.hidden = false; menuBtn.setAttribute('aria-expanded', 'true'); menuBtn.textContent = 'Zavřít';
    document.body.classList.add('menu-open');
    $('a', menu).focus();
  });
  menu.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!menu.hidden) { closeMenu(); menuBtn.focus(); }
    if (drop.classList.contains('is-open')) { setDrop(false); dropBtn.focus(); }
  });

  if (!open) {
    const call = $('[data-call]'), panel = $('#closed-panel');
    call.setAttribute('aria-expanded', 'false');
    call.setAttribute('aria-controls', 'closed-panel');
    call.addEventListener('click', e => {
      e.preventDefault();
      panel.hidden = !panel.hidden;
      call.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true');
    });
    const sc = $('[data-sticky-call]');
    sc.textContent = 'Nechat číslo';
    sc.setAttribute('href', '#kalkulacka');
    sc.setAttribute('data-open-form', '');
  }

  /* ------------------------------------------------------------ sticky bar: after the calculator's button has gone */
  const bar = $('#sticky-bar');
  let calcVisible = true, closeVisible = false;
  const update = () => {
    const past = calc.getBoundingClientRect().bottom < 0;
    bar.hidden = !(past && !calcVisible && !closeVisible);
  };
  new IntersectionObserver(([en]) => { calcVisible = en.isIntersecting; update(); }).observe(calc);
  new IntersectionObserver(([en]) => { closeVisible = en.isIntersecting; update(); }).observe($('#kontakt'));

  /* ------------------------------------------------------------ motion: reveal + parallax (off with reduced motion) */
  const rv = $$('.rv');
  if ('IntersectionObserver' in window && !reduced.matches) {
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      const el = en.target;
      const sibs = [...el.parentElement.children].filter(x => x.classList.contains('rv'));
      el.style.transitionDelay = Math.min(sibs.indexOf(el), 4) * 90 + 'ms';
      el.classList.add('is-in');
      io.unobserve(el);
    }), { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    rv.forEach(el => io.observe(el));
  } else {
    rv.forEach(el => el.classList.add('is-in'));
  }

  const par = $$('[data-parallax]');
  let ticking = false;
  function parallax() {
    ticking = false;
    if (reduced.matches) return;
    const vh = innerHeight;
    par.forEach(img => {
      const box = img.closest('figure, .hero__photo').getBoundingClientRect();
      if (box.bottom < 0 || box.top > vh) return;
      const k = Number(img.dataset.parallax) || 0.16;
      const shift = img.dataset.parallax ? (box.top + box.height / 2 - vh / 2) * -k : Math.max(0, -box.top) * k;
      img.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
    });
  }
  const onScroll = () => { update(); if (!ticking) { ticking = true; requestAnimationFrame(parallax); } };
  addEventListener('scroll', onScroll, { passive: true });

  render();
  placeInk();
  parallax();
})();
