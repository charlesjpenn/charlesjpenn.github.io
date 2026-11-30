/* Section pages: index list, screenshot preview that follows the cursor, status filter, and the Explore panel. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const list = document.getElementById('index'), items = [...list.querySelectorAll('li')];
  const preview = document.getElementById('preview'), empty = document.getElementById('empty');
  const shotFor = id => document.getElementById('d-' + id)?.content.querySelector('.shot')?.cloneNode(true);

  /* number each visible row so the count stays right after filtering */
  const renumber = () => items.filter(li => !li.hidden).forEach((li, i) => { li.querySelector('.num').textContent = String(i + 1).padStart(2, '0'); });

  /* preview: the hovered project's screenshot eases after the cursor */
  let current = null;
  const place = (x, y, instant) => {
    const w = preview.offsetWidth, h = preview.offsetHeight;
    const px = Math.min(innerWidth - w - 16, x + 28), py = Math.min(innerHeight - h - 16, Math.max(16, y - h / 2));
    if (!window.gsap) { preview.style.transform = `translate(${px}px, ${py}px)`; return; }
    if (reduce || instant) gsap.set(preview, { x: px, y: py });
    else gsap.to(preview, { x: px, y: py, duration: .5, ease: 'power3.out', overwrite: 'auto' });
  };
  const show = (btn, x, y, instant) => {
    if (current !== btn) {
      current = btn;
      const s = shotFor(btn.dataset.id);
      const inner = document.createElement('div'); inner.className = 'pvi'; if (s) inner.append(s);
      preview.replaceChildren(inner);
    }
    place(x, y, instant);
    preview.classList.add('on');
  };
  const hide = () => { current = null; preview.classList.remove('on'); };

  if (canHover) {
    list.addEventListener('pointermove', e => {
      const btn = e.target.closest('.rowbtn');
      if (btn) show(btn, e.clientX, e.clientY, !preview.classList.contains('on')); else hide();
    });
    list.addEventListener('pointerleave', hide);
    addEventListener('wheel', hide, { passive: true });   // hide while the page scrolls under a still cursor
    /* keyboard: the preview sits beside the focused row */
    list.addEventListener('focusin', e => {
      const btn = e.target.closest('.rowbtn'); if (!btn || !btn.matches(':focus-visible')) return;
      const r = btn.getBoundingClientRect();
      show(btn, r.left + r.width * .55, r.top + r.height / 2, true);
    });
    list.addEventListener('focusout', e => { if (!list.contains(e.relatedTarget)) hide(); });
  }

  /* status filter */
  const btns = [...document.querySelectorAll('#filters button')];
  btns.forEach(b => b.addEventListener('click', () => {
    btns.forEach(x => x.setAttribute('aria-pressed', x === b));
    let n = 0;
    items.forEach(li => { const on = b.dataset.f === 'all' || li.dataset.status === b.dataset.f; li.hidden = !on; if (on) n++; });
    empty.hidden = n > 0;
    renumber();
  }));
  renumber();

  /* live demos inside the Explore panel */
  function initDemos(scope) {
    scope.querySelectorAll('[data-demo="rateintel"]').forEach(initRateIntel);
    scope.querySelectorAll('[data-demo="saybuild"]').forEach(root => {
      const db = root.querySelector('.db'), insight = root.querySelector('.insight'), tabs = [...root.querySelectorAll('.sv-tabs button')];
      const firms = ['Firm A', 'Firm B', 'Firm C', 'Firm D', 'Firm E'];
      const sets = {   // real scores, firms anonymised (research/say-vs-build/results), 0-100 shown on a 50-100 axis
        funds: { say: [89.6, 96.7, 83.8, 87.4, 92.5], built: [91.8, 85.5, 85.1, 95.6, 96.8], note: 'Firm B says more about funds than it has built so far. Firms D and E have built more than they talk about.' },
        restructuring: { say: [88.2, 80.2, 86.9, 80.1, 73.7], built: [91.6, 56.4, 79.7, 93.8, 68.5], note: 'Firm B talks about restructuring far more than it has hired for it. Firm D has quietly built more than it says.' }
      };
      db.innerHTML = firms.map(f => `<div class="db-row"><span>${f}</span><div class="db-track"><i class="db-line"></i><i class="db-dot said"></i><i class="db-dot built"></i></div></div>`).join('');
      const rows = [...db.querySelectorAll('.db-row')];
      const show = k => {
        const d = sets[k];
        rows.forEach((r, i) => {
          const pos = v => Math.max(0, Math.min(100, (v - 50) * 2)), a = pos(d.say[i]), b = pos(d.built[i]), line = r.querySelector('.db-line');
          r.querySelector('.said').style.left = a + '%'; r.querySelector('.built').style.left = b + '%';
          line.style.left = Math.min(a, b) + '%'; line.style.width = Math.abs(a - b) + '%';
        });
        insight.textContent = d.note;
        tabs.forEach(t => t.setAttribute('aria-pressed', t.dataset.k === k));
      };
      tabs.forEach(t => t.addEventListener('click', () => show(t.dataset.k)));
      show('funds');
    });
  }

  /* RateIntel: highlight a sample filing, extract partners and rates, then estimate billings (sample data) */
  function initRateIntel(root) {
    const q = sel => root.querySelector(sel), qa = sel => [...root.querySelectorAll(sel)];
    const sleep = ms => new Promise(r => setTimeout(r, reduce ? 0 : ms));
    const WEEKS = [10, 16, 26], ASSOC_RATE = 1050, ASSOC_HRS = 40;
    const recs = [
      { n: 'R. Halvorsen', rate: 1895, client: 'Meridian Freight Holdings', matter: 'DIP financing', size: '$750m', b: 1 },
      { n: 'L. Achebe', rate: 1650, client: 'Meridian Freight Holdings', matter: 'Sale process', size: '$750m', b: 1 }
    ];
    const state = { rec: 0, b: 1, assoc: 3 };
    const money = v => v >= 1e6 ? `$${(v / 1e6).toFixed(2)}m` : `$${Math.round(v / 1000)}k`;
    const full = v => '$' + Math.round(v).toLocaleString('en-US');
    const partnerHrs = a => Math.max(12, 36 - 4 * a);
    qa('.hx').forEach(x => x.classList.add(x.dataset.f[0]));
    function calc() {
      const r = recs[state.rec], w = WEEKS[state.b], h = partnerHrs(state.assoc);
      const partner = r.rate * h * w, assoc = state.assoc * ASSOC_RATE * ASSOC_HRS * w, total = partner + assoc;
      qa('.ri-seg button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.b === state.b));
      q('.ri-detect').textContent = state.b === r.b ? `Detected: ${r.size}` : 'Changed from filing';
      q('.ri-team').textContent = `${state.assoc} associate${state.assoc > 1 ? 's' : ''}`;
      q('.ri-minus').disabled = state.assoc <= 1; q('.ri-plus').disabled = state.assoc >= 6;
      q('.ri-weeks').textContent = `${w} weeks`; q('.ri-hrs').textContent = h; q('.ri-rate').textContent = full(r.rate);
      q('.ri-who').textContent = r.n; q('.ri-big').textContent = full(partner);
      q('.ri-formula').textContent = `${full(r.rate)}/hr x ${h} hrs/wk x ${w} wks`;
      q('.ri-total').textContent = money(total);
      q('.ri-split i').style.width = (partner / total * 100) + '%';
      q('.ri-ps').textContent = money(partner); q('.ri-as').textContent = money(assoc);
    }
    const recsEl = q('.ri-recs'), btn = q('.ri-btn'); let done = false;
    recsEl.addEventListener('click', e => { const b = e.target.closest('.ri-rec'); if (!b) return; state.rec = +b.dataset.i; state.b = recs[state.rec].b; qa('.ri-rec').forEach(x => x.setAttribute('aria-pressed', x === b)); calc(); });
    qa('.ri-seg button').forEach(b => b.addEventListener('click', () => { state.b = +b.dataset.b; calc(); }));
    q('.ri-minus').addEventListener('click', () => { state.assoc = Math.max(1, state.assoc - 1); calc(); });
    q('.ri-plus').addEventListener('click', () => { state.assoc = Math.min(6, state.assoc + 1); calc(); });
    btn.addEventListener('click', async () => {
      if (done) {
        qa('.hx').forEach(x => x.classList.remove('hl'));
        recsEl.innerHTML = '<div class="ri-empty">Run the extraction to pull partners, rates and deal details from the filing.</div>';
        q('.ri-count').textContent = '0 found'; q('.ri-est').classList.add('locked'); q('.ri-big').textContent = '$0';
        Object.assign(state, { rec: 0, b: 1, assoc: 3 }); btn.textContent = 'Extract from filing'; done = false; return;
      }
      btn.disabled = true; btn.textContent = 'Reading filing...';
      for (const k of ['p1', 'r1', 'c1', 'd1', 'p2', 'r2']) { q(`[data-f="${k}"]`).classList.add('hl'); await sleep(280); }
      recsEl.innerHTML = recs.map((r, i) => `<button type="button" class="ri-rec" aria-pressed="${i === state.rec}" data-i="${i}" style="animation-delay:${i * .12}s"><span class="r1"><b>${r.n}</b><span class="rate">${full(r.rate)}/hr</span></span><dl><dt>Client</dt><dd>${r.client}</dd><dt>Matter</dt><dd>${r.matter}, ${r.size}</dd></dl></button>`).join('');
      q('.ri-count').textContent = '2 partners found';
      await sleep(250);
      q('.ri-est').classList.remove('locked'); calc();
      btn.textContent = 'Reset'; btn.disabled = false; done = true;
    });
    /* mode switch: sample filing or the partner's own figures */
    const tabs = qa('.ri-tabs button'), filingMode = q('.ri-filing-mode'), own = q('.ri-own');
    tabs.forEach(t => t.addEventListener('click', () => {
      tabs.forEach(x => x.setAttribute('aria-selected', x === t));
      const isOwn = t.dataset.mode === 'own';
      filingMode.hidden = isOwn; own.hidden = !isOwn; btn.hidden = isOwn;
      if (isOwn && !own.dataset.ready) { own.dataset.ready = '1'; addRow(); calcOwn(); }
    }));

    /* partner's own data: matters table and live estimate (stays in the page; nothing is sent or saved) */
    const tbody = own.querySelector('tbody'), WEIGHT = { high: 1, medium: .5, low: 0 };
    const num = el => { const v = parseFloat(el.value); return Number.isFinite(v) && v >= 0 ? v : null; };
    function addRow(m = {}) {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td data-label="Client"><input type="text" data-c="client" aria-label="Client" autocomplete="off"></td>
        <td data-label="Matter"><input type="text" data-c="matter" aria-label="Matter" autocomplete="off"></td>
        <td class="rmc"><button type="button" class="rm" aria-label="Remove matter">×</button></td>
        <td data-label="Weeks"><input type="number" min="0" step="1" data-c="weeks" aria-label="Weeks" inputmode="numeric"></td>
        <td data-label="Partner hrs/wk"><input type="number" min="0" step="1" data-c="hrs" aria-label="Partner hours per week" inputmode="numeric"></td>
        <td data-label="Associates"><input type="number" min="0" step="1" data-c="assoc" aria-label="Associates" inputmode="numeric"></td>
        <td data-label="Portability"><select data-c="port" aria-label="Portability"><option value="high">High</option><option value="medium" selected>Medium</option><option value="low">Low</option></select></td>`;
      const set = (c, v) => { if (v !== undefined) tr.querySelector(`[data-c="${c}"]`).value = v; };
      set('client', m.client); set('matter', m.matter); set('weeks', m.weeks ?? 12); set('hrs', m.hrs ?? 20); set('assoc', m.assoc ?? 2); set('port', m.port);
      tbody.append(tr);
    }
    function calcOwn() {
      const rate = num(own.querySelector('[data-k="rate"]')), arate = num(own.querySelector('[data-k="arate"]')) ?? 0, ahrs = num(own.querySelector('[data-k="ahrs"]')) ?? 0;
      const name = own.querySelector('[data-k="name"]').value.trim();
      own.querySelector('.ri-own-who').textContent = name || 'Partner';
      own.querySelector('[data-err="rate"]').hidden = rate !== null;
      let partner = 0, team = 0, port = 0, n = 0;
      [...tbody.rows].forEach(tr => {
        const g = c => tr.querySelector(`[data-c="${c}"]`);
        const w = num(g('weeks')) ?? 0, h = num(g('hrs')) ?? 0, a = num(g('assoc')) ?? 0;
        if (rate === null || !w) return;
        const p = rate * h * w; partner += p; team += p + a * arate * ahrs * w; port += p * WEIGHT[g('port').value]; n++;
      });
      const has = rate !== null && n > 0;
      own.querySelector('.ri-own-partner').textContent = has ? full(partner) : '-';
      own.querySelector('.ri-own-sub').textContent = has ? `${n} matter${n > 1 ? 's' : ''} at ${full(rate)}/hr` : 'Add the rate and at least one matter with weeks.';
      own.querySelector('.ri-own-team').textContent = has ? money(team) : '';
      own.querySelector('.ri-own-port').textContent = has ? full(port) : '-';
      own.querySelector('.ri-own-pct').textContent = has && partner ? `${Math.round(port / partner * 100)}% of partner billings` : '';
      own.querySelector('.ri-own-bar').style.width = has && partner ? (port / partner * 100) + '%' : '0';
    }
    own.addEventListener('input', calcOwn);
    own.addEventListener('change', calcOwn);
    tbody.addEventListener('click', e => { const r = e.target.closest('.rm'); if (!r) return; r.closest('tr').remove(); if (!tbody.rows.length) addRow(); calcOwn(); });
    q('.ri-add').addEventListener('click', () => { addRow(); calcOwn(); tbody.lastElementChild.querySelector('input').focus(); });
    q('.ri-clear').addEventListener('click', () => {
      own.querySelectorAll('.ri-own-head input').forEach(i => { i.value = i.dataset.k === 'arate' ? 1050 : i.dataset.k === 'ahrs' ? 40 : ''; });
      tbody.replaceChildren(); addRow(); calcOwn();
    });
    q('.ri-example').addEventListener('click', () => {   // made-up example figures
      const v = { name: 'J. Morgan (example)', rate: 1850, arate: 1050, ahrs: 40 };
      own.querySelectorAll('.ri-own-head input').forEach(i => { i.value = v[i.dataset.k]; });
      tbody.replaceChildren();
      [{ client: 'Harbourline Logistics', matter: 'Chapter 11 restructuring', weeks: 26, hrs: 22, assoc: 3, port: 'high' },
       { client: 'Calder Retail Group', matter: 'Liability management', weeks: 12, hrs: 18, assoc: 2, port: 'medium' },
       { client: 'Northgate Infrastructure', matter: 'Creditor negotiations', weeks: 8, hrs: 10, assoc: 1, port: 'low' }].forEach(addRow);
      calcOwn();
    });
  }

  /* Explore: click a row to open the slide-in panel with the project's full details */
  const sheet = document.getElementById('sheet'), sheetBody = document.getElementById('sheetBody');
  let opener = null;
  list.addEventListener('click', e => {
    const b = e.target.closest('.rowbtn'); if (!b) return;
    const tpl = document.getElementById('d-' + b.dataset.id); if (!tpl) return;
    opener = b; hide();
    sheetBody.replaceChildren(tpl.content.cloneNode(true));
    sheet.scrollTop = 0;
    initDemos(sheetBody);
    sheet.showModal();
    document.body.classList.add('locked');
  });
  sheet.querySelector('.x').addEventListener('click', () => sheet.close());
  sheet.addEventListener('click', e => {   // only a click on the dimmed backdrop, outside the panel, closes it
    const r = sheet.getBoundingClientRect();
    if (e.target === sheet && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) sheet.close();
  });
  sheet.addEventListener('close', () => { document.body.classList.remove('locked'); opener?.focus(); });
})();

// open a project straight from a link such as stratalegal.html#nexus
(() => {
  const open = () => { const id = decodeURIComponent(location.hash.slice(1)); if (!id) return;
    const b = document.querySelector(`.rowbtn[data-id="${CSS.escape(id)}"]`); if (b) { b.scrollIntoView({block: 'center'}); b.click(); } };
  if (document.readyState === 'complete') open(); else addEventListener('load', open);
})();
