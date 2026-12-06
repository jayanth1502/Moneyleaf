/*
 * Moneyleaf
 * Monthly salary, spending and savings, kept on your phone.
 * All data lives in the browser's localStorage. Nothing is sent to a server.
 *
 * Copyright (c) 2026 SJ. All rights reserved.
 */

{
  // ---- Theme ----
  const applyTheme = (t) => {
    const R = document.documentElement;
    if (t === 'light' || t === 'dark') R.dataset.theme = t;
    else delete R.dataset.theme;
    const dark =
      t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.querySelector('meta[name=theme-color]').content = dark ? '#0f1214' : '#e8f1ee';
  };
  let theme = 'auto';
  try {
    theme = localStorage.getItem('moneyleaf-theme') || 'auto';
  } catch (e) {}
  applyTheme(theme);
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => applyTheme(theme));

  // ---- Helpers ----
  const $ = (s) => document.querySelector(s);
  const escapeHtml = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const pad = (n) => String(n).padStart(2, '0');
  const today = () => {
    const d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const DEF = {
    exp: ['Food', 'Groceries', 'Rent', 'Bills', 'Travel', 'Shopping', 'Health', 'Fun', 'Other'],
    inc: ['Bonus', 'Gift', 'Refund', 'Freelance', 'Other'],
  };
  const DEFLIST = {
    exp: ['Withdrawal', 'Emergency', 'Other'],
    inc: ['Savings', 'FD', 'SIP', 'Gold', 'Other'],
  };
  const DEFPAY = ['UPI', 'Cash', 'Card', 'Net banking'];
  const newSpace = (name, type) => ({
    id: newId(),
    name,
    type,
    months: {},
    settings: {
      cats: clone(type === 'list' ? DEFLIST : DEF),
      pays: [...DEFPAY],
      budgets: {},
      goal: null,
      target: null,
    },
  });

  /* appData holds every space; activeSpace is the space on screen */
  let appData = {
    v: 2,
    cur: '₹',
    active: 'main',
    spaces: [Object.assign(newSpace('Monthly', 'month'), { id: 'main' })],
  };
  let activeSpace = appData.spaces[0];
  let cur = today().slice(0, 7);
  const isList = () => activeSpace.type === 'list';
  const monthOf = (k) => activeSpace.months[k] || { salary: null, entries: [] };
  const ensureMonth = (k) =>
    activeSpace.months[k] || (activeSpace.months[k] = { salary: null, entries: [] });
  const nf = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
  const money = (n) => (n < 0 ? '−' : '') + (appData.cur || '') + nf.format(Math.abs(n || 0));
  const mLabel = (k) => {
    const [y, m] = k.split('-');
    return new Date(+y, +m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  };
  const mShort = (k) => mLabel(k).split(' ')[0].slice(0, 3);
  const shift = (k, d) => {
    const [y, m] = k.split('-').map(Number);
    const t = new Date(y, m - 1 + d, 1);
    return t.getFullYear() + '-' + pad(t.getMonth() + 1);
  };
  const dLabel = (s) => {
    const [y, m, d] = s.split('-').map(Number);
    const t = new Date(y, m - 1, d);
    return t.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  };
  const sum = (m, t) => m.entries.filter((e) => e.type === t).reduce((a, e) => a + e.amt, 0);
  const catTotals = (m, t) => {
    const o = {};
    m.entries.filter((e) => e.type === t).forEach((e) => (o[e.cat] = (o[e.cat] || 0) + e.amt));
    return o;
  };
  const allTotal = () =>
    Object.values(activeSpace.months).reduce((a, m) => a + sum(m, 'inc') - sum(m, 'exp'), 0);
  const totalUpTo = (k) =>
    Object.entries(activeSpace.months)
      .filter(([x]) => x <= k)
      .reduce((a, [, m]) => a + sum(m, 'inc') - sum(m, 'exp'), 0);
  const labels = () =>
    isList()
      ? {
          plus: 'Add',
          minus: 'Take out',
          inT: 'Add to ' + activeSpace.name,
          outT: 'Take out of ' + activeSpace.name,
          inV: 'Added',
          outV: 'Taken out',
        }
      : {
          plus: 'Add',
          minus: 'Spent',
          inT: 'Money in',
          outT: 'Money spent',
          inV: 'Added',
          outV: 'Spent',
        };

  // ---- Drawing the screen ----
  function renderSpaces() {
    $('#spaces').innerHTML =
      appData.spaces
        .map(
          (s) =>
            `<button aria-pressed="${s.id === activeSpace.id}" data-sp="${escapeHtml(s.id)}">${escapeHtml(s.name)}</button>`,
        )
        .join('') + '<button class="new" id="spNew">+ New space</button>';
  }
  function render() {
    renderSpaces();
    const m = monthOf(cur),
      inc = sum(m, 'inc'),
      exp = sum(m, 'exp'),
      lb = labels();
    $('#mlabel').textContent = mLabel(cur);
    $('#mlab').textContent = lb.minus;
    $('#plab').textContent = lb.plus;
    $('#minus').setAttribute('aria-label', lb.outT);
    $('#plus').setAttribute('aria-label', lb.inT);
    const big = $('#left'),
      G = $('#goal');
    if (isList()) {
      const tot = totalUpTo(cur),
        tg = activeSpace.settings.target;
      $('#hlbl').textContent =
        `Total in ${activeSpace.name}` +
        (cur < today().slice(0, 7) ? ` (end of ${mShort(cur)})` : '');
      big.textContent = money(tot);
      big.classList.toggle('neg', tot < 0);
      $('#t1').textContent = 'Target';
      $('#sal').textContent = tg ? money(tg) : 'Set target';
      $('#sal').classList.toggle('set', !tg);
      $('#t2').textContent = 'Added +';
      $('#inc').textContent = money(inc);
      $('#t3').textContent = 'Taken out −';
      $('#exp').textContent = money(exp);
      $('#meter').style.width = (tg ? Math.max(0, Math.min(100, (tot / tg) * 100)) : 0) + '%';
      $('#mtxt').textContent = tg
        ? tot >= tg
          ? 'Target reached!'
          : `${Math.round((Math.max(0, tot) / tg) * 100)}% of your ${money(tg)} target · ${money(tg - tot)} to go`
        : 'Tap “Set target” to track a goal';
      G.classList.add('hide');
    } else {
      const sal = m.salary || 0,
        left = sal + inc - exp,
        pot = sal + inc;
      $('#hlbl').textContent = 'Left this month';
      big.textContent = money(left);
      big.classList.toggle('neg', left < 0);
      $('#t1').textContent = 'Salary';
      $('#sal').textContent = m.salary == null ? 'Set salary' : money(sal);
      $('#sal').classList.toggle('set', m.salary == null);
      $('#t2').textContent = 'Added +';
      $('#inc').textContent = money(inc);
      $('#t3').textContent = 'Spent −';
      $('#exp').textContent = money(exp);
      $('#meter').style.width =
        (pot > 0 ? Math.min(100, (exp / pot) * 100) : exp > 0 ? 100 : 0) + '%';
      $('#mtxt').textContent =
        pot > 0
          ? `${Math.round((exp / pot) * 100)}% of this month's money spent`
          : exp > 0
            ? 'Spending with no salary set yet'
            : 'Nothing spent yet';
      const g = activeSpace.settings.goal;
      G.classList.remove('hide');
      if (g > 0) {
        const ok = left >= g;
        G.className = 'goal';
        G.innerHTML = `<div class="gt"><span>Savings goal</span><b>${escapeHtml(money(Math.max(0, left)))} / ${escapeHtml(money(g))}</b></div><div class="gb"><i style="width:${Math.max(0, Math.min(100, (left / g) * 100))}%"></i></div><small>${ok ? `On track · ${escapeHtml(money(left - g))} above your goal` : `${escapeHtml(money(g - left))} short of your goal — spend less to catch up`}</small>`;
      } else {
        G.className = 'goal plain';
        G.textContent = '+ Set a monthly savings goal';
      }
    }
    renderBreakdown(m, exp, inc);
    renderList(m);
  }

  // ---- Charts: bars or pie, with tap-to-expand details ----
  const PALETTE = [
    '#0a8a5c',
    '#2f6fdb',
    '#d99a2b',
    '#c8423b',
    '#7b5cd6',
    '#1aa3b8',
    '#e0679a',
    '#6b8e23',
    '#8a6d55',
    '#5c6b73',
  ];
  let chartMode = 'bars';
  try {
    chartMode = localStorage.getItem('moneyleaf-chart') === 'pie' ? 'pie' : 'bars';
  } catch (e) {}
  let openSel = null; // e.g. "cat:Food" or "pay:UPI" — the row that is expanded

  // Which entries belong to a section row
  function entriesFor(m, sec, key) {
    return m.entries.filter((e) => {
      if (sec === 'cat') return e.type === 'exp' && e.cat === key;
      if (sec === 'pay') return e.type === 'exp' && (e.pay || 'Not set') === key;
      if (sec === 'lcat') return e.type === 'inc' && e.cat === key;
      return false;
    });
  }

  function detailsPanel(m, sec, key, value, total, extra) {
    const list = entriesFor(m, sec, key).sort((a, b) => b.amt - a.amt);
    if (!list.length)
      return `<div class="det"><p class="note" style="margin:0">No entries in ${escapeHtml(mLabel(cur))} yet.${extra ? '<br>' + extra : ''}</p></div>`;
    const top = list[0];
    const byDate = [...list].sort((a, b) => b.date.localeCompare(a.date));
    return `<div class="det">
      <div class="dstats">
        <div><small>Entries</small><b>${list.length}</b></div>
        <div><small>Total</small><b>${escapeHtml(money(value))}</b></div>
        <div><small>Share</small><b>${total ? Math.round((value / total) * 100) : 0}%</b></div>
      </div>
      <p class="note" style="margin:8px 0 0">Biggest: ${escapeHtml(top.reason || top.cat)} · ${escapeHtml(money(top.amt))} on ${escapeHtml(dLabel(top.date))}</p>
      ${extra ? `<p class="note" style="margin:4px 0 0">${extra}</p>` : ''}
      <div class="dlist">${byDate
        .slice(0, 30)
        .map(
          (e) =>
            `<button class="drow" data-id="${escapeHtml(e.id)}"><span>${escapeHtml(dLabel(e.date))}</span><span class="dr">${escapeHtml(e.reason || e.cat)}${sec === 'pay' ? ' · ' + escapeHtml(e.cat) : e.pay && sec !== 'lcat' ? ' · ' + escapeHtml(e.pay) : ''}</span><b>${escapeHtml(money(e.amt))}</b></button>`,
        )
        .join('')}</div>
      ${byDate.length > 30 ? `<p class="note">Showing the latest 30 of ${byDate.length}.</p>` : ''}
    </div>`;
  }

  // rows: [{ key, value, right, barWidth, barClass, sub, extra }]
  function chartSection(m, sec, rows, total) {
    const visible = rows.filter((r) => r.value > 0);
    const colorOf = {};
    visible.forEach((r, i) => (colorOf[r.key] = PALETTE[i % PALETTE.length]));
    const isOpen = (k) => openSel === sec + ':' + k;

    const rowHtml = (r) => {
      const open = isOpen(r.key);
      const dot =
        chartMode === 'pie'
          ? `<i class="sw" style="background:${colorOf[r.key] || 'var(--line)'}"></i>`
          : '';
      const bar =
        chartMode === 'bars'
          ? `<div class="t"><i class="${r.barClass || ''}" style="width:${r.barWidth}%"></i></div>`
          : '';
      return `<button class="bar tap" data-sel="${sec}:${escapeHtml(r.key)}" aria-expanded="${open}">
          <span>${dot}${escapeHtml(r.key)}</span><span>${r.right}<i class="chev">›</i></span>${bar}${r.sub ? `<span class="cmp">${r.sub}</span>` : ''}
        </button>${open ? detailsPanel(m, sec, r.key, r.value, total, r.extra) : ''}`;
    };

    if (chartMode === 'bars') return `<div class="bars">${rows.map(rowHtml).join('')}</div>`;

    // Pie (donut) made from stacked circle strokes. Each circle is one slice.
    let offset = 25; // start at 12 o'clock
    const selKey = openSel && openSel.startsWith(sec + ':') ? openSel.slice(sec.length + 1) : null;
    const slices = visible
      .map((r) => {
        const pct = total ? (r.value / total) * 100 : 0;
        const len = Math.max(0, pct - (visible.length > 1 ? 0.6 : 0));
        const dim = selKey && selKey !== r.key ? ' dim' : '';
        const on = selKey === r.key ? ' on' : '';
        const c = `<circle class="sl${dim}${on}" data-sel="${sec}:${escapeHtml(r.key)}" cx="21" cy="21" r="15.915" stroke="${colorOf[r.key]}" stroke-dasharray="${len} ${100 - len}" stroke-dashoffset="${offset}"><title>${escapeHtml(r.key)}</title></circle>`;
        offset -= pct;
        return c;
      })
      .join('');
    const sel = selKey ? rows.find((r) => r.key === selKey) : null;
    const center = sel
      ? `<small>${escapeHtml(sel.key)}</small><b>${escapeHtml(money(sel.value))}</b><small>${total ? Math.round((sel.value / total) * 100) : 0}%</small>`
      : `<small>Total</small><b>${escapeHtml(money(total))}</b><small>tap a slice</small>`;
    return `<div class="pie"><svg viewBox="0 0 42 42" role="img" aria-label="Pie chart"><circle cx="21" cy="21" r="15.915" class="ring"></circle>${slices}</svg><div class="pc">${center}</div></div>
      <div class="bars legend">${rows.map(rowHtml).join('')}</div>`;
  }

  function chartHead(title, withBudgets) {
    return `<div class="hh"><h2>${title}</h2><div class="hctl">
      <div class="mini" role="group" aria-label="Chart type"><button data-mode="bars" aria-pressed="${chartMode === 'bars'}">Bars</button><button data-mode="pie" aria-pressed="${chartMode === 'pie'}">Pie</button></div>
      ${withBudgets ? '<button id="budBtn">Budgets</button>' : ''}</div></div>`;
  }

  function renderBreakdown(m, exp, inc) {
    const B = $('#brk');

    if (isList()) {
      const by = Object.entries(catTotals(m, 'inc')).sort((a, b) => b[1] - a[1]);
      const mx = by[0]?.[1] || 1;
      B.innerHTML = by.length
        ? chartHead('Added by category', false) +
          chartSection(
            m,
            'lcat',
            by.map(([c, v]) => ({
              key: c,
              value: v,
              right: escapeHtml(money(v)),
              barWidth: (v / mx) * 100,
              barClass: 'ok',
            })),
            inc,
          )
        : '';
      return;
    }

    const bud = activeSpace.settings.budgets || {};
    const by = catTotals(m, 'exp');
    Object.keys(bud).forEach((c) => {
      if (bud[c] > 0 && !(c in by)) by[c] = 0;
    });
    const cats = Object.entries(by).sort((a, b) => b[1] - a[1]);
    const mx = Math.max(1, ...cats.map((r) => r[1]));

    if (!cats.length) {
      B.innerHTML =
        chartHead('Where it went', true) +
        '<p class="note" style="margin-top:0">Nothing spent yet this month.</p>';
      return;
    }

    let h = chartHead('Where it went', true);

    const catRows = cats.map(([c, v]) => {
      const b = bud[c] > 0 ? bud[c] : 0;
      let barClass = '';
      if (b) barClass = v >= b * 0.85 ? 'over' : v >= b * 0.7 ? 'near' : 'ok';
      const budgetText = b
        ? v > b
          ? `<span class="up">${escapeHtml(money(v - b))} over budget</span>`
          : `${escapeHtml(money(b - v))} left of ${escapeHtml(money(b))} budget`
        : '';
      return {
        key: c,
        value: v,
        right: b
          ? `${escapeHtml(money(v))} / ${escapeHtml(money(b))}`
          : `${escapeHtml(money(v))} · ${exp ? Math.round((v / exp) * 100) : 0}%`,
        barWidth: b ? Math.min(100, (v / b) * 100) : (v / mx) * 100,
        barClass,
        sub: budgetText,
        extra: budgetText,
      };
    });
    h += chartSection(m, 'cat', catRows, exp);

    const bp = {};
    m.entries
      .filter((e) => e.type === 'exp')
      .forEach((e) => {
        const p = e.pay || 'Not set';
        bp[p] = (bp[p] || 0) + e.amt;
      });
    const pays = Object.entries(bp).sort((a, b) => b[1] - a[1]);
    const pmx = pays[0]?.[1] || 1;
    if (pays.length) {
      h += '<h2>How you paid</h2>';
      h += chartSection(
        m,
        'pay',
        pays.map(([c, v]) => ({
          key: c,
          value: v,
          right: `${escapeHtml(money(v))} · ${Math.round((v / exp) * 100)}%`,
          barWidth: (v / pmx) * 100,
        })),
        exp,
      );
    }
    B.innerHTML = h;
  }
  function renderList(m) {
    const es = [...m.entries].sort(
      (a, b) => b.date.localeCompare(a.date) || (b.t || 0) - (a.t || 0),
    );
    if (!es.length) {
      $('#list').innerHTML =
        `<div class="empty">No entries in ${escapeHtml(mLabel(cur))} yet.<br>${isList() ? `Tap <b>+</b> to add to ${escapeHtml(activeSpace.name)}.` : 'Tap <b>−</b> when you spend, <b>+</b> when money comes in.'}</div>`;
      return;
    }
    let h = '',
      last = '';
    es.forEach((e) => {
      if (e.date !== last) {
        if (last) h += '</div>';
        h += `<div class="day">${escapeHtml(dLabel(e.date))}</div><div class="list">`;
        last = e.date;
      }
      const i = e.type === 'inc';
      h += `<button class="row" data-id="${escapeHtml(e.id)}"><span class="dot ${i ? 'in' : ''}">${i ? '+' : '−'}</span><span class="r"><b>${escapeHtml(e.reason || e.cat)}</b><small>${escapeHtml(e.cat)}${e.pay ? ' · ' + escapeHtml(e.pay) : ''}</small></span><span class="a ${i ? 'in' : ''}">${i ? '+' : '−'}${escapeHtml(money(e.amt))}</span></button>`;
    });
    $('#list').innerHTML = h + '</div>';
  }

  // ---- Saving ----
  function saveLocal() {
    try {
      appData.active = activeSpace.id;
      localStorage.setItem('moneyleaf', JSON.stringify(appData));
    } catch (e) {
      toast("Couldn't save. Phone storage may be full.");
    }
  }
  const persist = () => saveLocal();
  function status(t) {
    $('#status').textContent = t;
  }
  function switchSpace(id) {
    const s = appData.spaces.find((x) => x.id === id);
    if (!s) return;
    activeSpace = s;
    appData.active = id;
    saveLocal();
    render();
    scrollTo(0, 0);
  }

  // ---- Cleaning data (used on load and restore) ----
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const strList = (a, n) => [
    ...new Set(
      (Array.isArray(a) ? a : []).map((c) => String(c).trim().slice(0, n)).filter(Boolean),
    ),
  ];
  const num = (v) => {
    const x = parseFloat(v);
    return isFinite(x) && x > 0 ? Math.round(x * 100) / 100 : null;
  };
  function cleanE(e, k) {
    const amt = Math.abs(parseFloat(e.amt ?? e.amount));
    if (!(amt > 0)) return null;
    const date = isDate(e.date) ? e.date : k + '-01';
    return {
      id: String(e.id || newId()).slice(0, 60),
      type: e.type === 'inc' ? 'inc' : 'exp',
      amt: Math.round(amt * 100) / 100,
      reason: String(e.reason || '').slice(0, 200),
      cat: String(e.cat || 'Other').slice(0, 40),
      pay: String(e.pay || '').slice(0, 30),
      date,
      t: +e.t || 0,
    };
  }
  function cleanSpace(s) {
    const type = s.type === 'list' ? 'list' : 'month',
      o = newSpace(
        String(s.name || 'Space')
          .trim()
          .slice(0, 30) || 'Space',
        type,
      );
    if (s.id) o.id = String(s.id).slice(0, 60);
    const st = s.settings || {};
    if (st.cats)
      ['exp', 'inc'].forEach((t) => {
        if (Array.isArray(st.cats[t])) o.settings.cats[t] = strList(st.cats[t], 40);
      });
    if (Array.isArray(st.pays)) o.settings.pays = strList(st.pays, 30);
    if (st.budgets && typeof st.budgets === 'object')
      for (const [c, v] of Object.entries(st.budgets)) {
        const n = num(v);
        if (n) o.settings.budgets[String(c).slice(0, 40)] = n;
      }
    o.settings.goal = num(st.goal);
    o.settings.target = num(st.target);
    for (const [k, m] of Object.entries(s.months || {})) {
      if (!/^\d{4}-\d{2}$/.test(k) || !m) continue;
      const sal = parseFloat(m.salary);
      o.months[k] = {
        salary: type === 'month' && isFinite(sal) ? sal : null,
        entries: (Array.isArray(m.entries) ? m.entries : [])
          .map((e) => cleanE(e, k))
          .filter(Boolean),
      };
    }
    return o;
  }
  // Works with the old single-book format (v1) and the newer spaces format (v2)
  function cleanDB(d) {
    if (d && d.data && d.data.spaces) d = d.data;
    let spaces,
      curr = '₹';
    if (Array.isArray(d.spaces)) {
      spaces = d.spaces.slice(0, 50).map(cleanSpace);
      if (typeof d.cur === 'string') curr = d.cur.slice(0, 4);
    } else {
      const s = cleanSpace({
        id: 'main',
        name: 'Monthly',
        type: 'month',
        months: d.months,
        settings: d.settings,
      });
      spaces = [s];
      if (d.settings && typeof d.settings.cur === 'string') curr = d.settings.cur.slice(0, 4);
    }
    const seen = new Set();
    spaces.forEach((s) => {
      while (seen.has(s.id)) s.id = newId();
      seen.add(s.id);
    });
    if (!spaces.length) spaces = [Object.assign(newSpace('Monthly', 'month'), { id: 'main' })];
    return {
      v: 2,
      cur: curr,
      active: spaces.some((s) => s.id === d.active) ? d.active : spaces[0].id,
      spaces,
    };
  }
  function load() {
    try {
      const v = JSON.parse(localStorage.getItem('moneyleaf') || 'null');
      if (v) appData = cleanDB(v);
    } catch (e) {}
    activeSpace = appData.spaces.find((s) => s.id === appData.active) || appData.spaces[0];
  }

  // ---- Bottom sheets ----
  const scrim = $('#scrim'),
    sheet = $('#sheet');
  function open(html) {
    sheet.innerHTML = html;
    scrim.classList.add('on');
    sheet.scrollTop = 0;
    setTimeout(() => {
      const f = sheet.querySelector('[autofocus]');
      f && f.focus();
    }, 60);
  }
  function close() {
    scrim.classList.remove('on');
    sheet.innerHTML = '';
  }
  scrim.addEventListener('click', (e) => {
    if (e.target === scrim) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && scrim.classList.contains('on')) close();
  });
  const head = (t) => `<h3>${t} <button class="btn gh" data-x>Close</button></h3>`;
  const wireClose = () => {
    $('[data-x]').onclick = close;
  };

  function chipPicker(el, list, get, set, ph, n) {
    const draw = () => {
      const items = [...list];
      const v = get();
      if (v && !items.includes(v)) items.push(v);
      el.innerHTML =
        items
          .map(
            (c) =>
              `<button class="chip" aria-pressed="${c === v}" data-c="${escapeHtml(c)}">${escapeHtml(c)}</button>`,
          )
          .join('') + '<button class="chip add" data-new="1">+ New</button>';
    };
    draw();
    el.addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.new) {
        b.outerHTML = `<span class="addrow" style="width:100%"><input maxlength="${n}" placeholder="${escapeHtml(ph)}"><button class="btn">Add</button></span>`;
        const inp = el.querySelector('.addrow input'),
          ok = el.querySelector('.addrow .btn');
        inp.focus();
        const add = () => {
          const v = inp.value.trim().slice(0, n);
          if (v) {
            if (!list.includes(v)) {
              list.push(v);
              persist();
            }
            set(v);
          }
          draw();
        };
        ok.onclick = add;
        inp.onkeydown = (k) => {
          if (k.key === 'Enter') add();
        };
        return;
      }
      set(get() === b.dataset.c && el.id === 'pchips' ? '' : b.dataset.c);
      draw();
    });
  }

  function entrySheet(type, e) {
    const isIn = type === 'inc',
      lb = labels(),
      cats = activeSpace.settings.cats[type];
    let sel = e ? e.cat : cats[0] || 'Other',
      psel = e ? e.pay || '' : isList() ? '' : lastPay() || activeSpace.settings.pays[0] || '';
    const t = today(),
      def = e ? e.date : isList() || t.slice(0, 7) === cur ? t : cur + '-01';
    open(`${head(e ? 'Edit entry' : escapeHtml(isIn ? lb.inT : lb.outT))}
  <label for="fa">Amount (${escapeHtml(appData.cur)})</label><input id="fa" class="amt" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0" value="${e ? e.amt : ''}" autofocus>
  <label for="fr">${isList() ? 'Note' : isIn ? 'From / reason' : 'What for'}</label><input id="fr" type="text" maxlength="200" placeholder="${isList() ? (isIn ? 'e.g. Monthly saving' : 'e.g. Laptop repair') : isIn ? 'e.g. Diwali bonus' : 'e.g. Dinner at Toit'}" value="${escapeHtml(e ? e.reason : '')}">
  <label>Category</label><div class="chips" id="chips"></div>
  <label>${isIn ? 'Received via' : 'Paid via'}${isList() ? ' (optional)' : ''}</label><div class="chips" id="pchips"></div>
  <label for="fd">Date</label><input id="fd" type="date" value="${escapeHtml(def)}">
  <div class="acts">${e ? '<button class="btn del" id="fdel">Delete</button>' : ''}<button class="btn ${isIn ? 'pk' : ''}" id="fsave">${e ? 'Save changes' : isIn ? (isList() ? 'Add' : 'Add money in') : isList() ? 'Take out' : 'Add expense'}</button></div>`);
    chipPicker(
      $('#chips'),
      cats,
      () => sel,
      (v) => (sel = v),
      'New category',
      40,
    );
    chipPicker(
      $('#pchips'),
      activeSpace.settings.pays,
      () => psel,
      (v) => (psel = v),
      'e.g. Credit card, Paytm',
      30,
    );
    wireClose();
    $('#fsave').onclick = () => {
      const amt = parseFloat($('#fa').value);
      if (!(amt > 0)) {
        $('#fa').focus();
        toast('Enter an amount');
        return;
      }
      const date = isDate($('#fd').value) ? $('#fd').value : def,
        k = date.slice(0, 7);
      const ne = {
        id: e ? e.id : newId(),
        type,
        amt: Math.round(amt * 100) / 100,
        reason: $('#fr').value.trim().slice(0, 200),
        cat: sel || 'Other',
        pay: psel,
        date,
        t: e ? e.t : Date.now(),
      };
      if (e) {
        const om = ensureMonth(e.date.slice(0, 7));
        om.entries = om.entries.filter((x) => x.id !== e.id);
      }
      ensureMonth(k).entries.push(ne);
      persist();
      cur = k;
      close();
      render();
      toast(e ? 'Saved' : `${isIn ? lb.inV : lb.outV} ${money(ne.amt)}`);
    };
    if (e)
      $('#fdel').onclick = () => {
        const k = e.date.slice(0, 7),
          m = ensureMonth(k);
        m.entries = m.entries.filter((x) => x.id !== e.id);
        persist();
        close();
        render();
        toast('Entry deleted', () => {
          ensureMonth(k).entries.push(e);
          persist();
          render();
        });
      };
    $('#fr').onkeydown = (k) => {
      if (k.key === 'Enter') $('#fsave').click();
    };
  }
  function lastPay() {
    let best = null;
    for (const m of Object.values(activeSpace.months))
      for (const e of m.entries) if (e.pay && (!best || (e.t || 0) > (best.t || 0))) best = e;
    return best ? best.pay : '';
  }

  function amountSheet(title, label, val, hint, onSave, onClear) {
    open(`${head(title)}<label for="sa">${label} (${escapeHtml(appData.cur)})</label><input id="sa" class="amt" type="number" inputmode="decimal" step="0.01" min="0" value="${val ?? ''}" autofocus>
  ${hint ? `<p class="note">${hint}</p>` : ''}<div class="acts">${onClear ? '<button class="btn del" id="sclr">Clear</button>' : ''}<button class="btn" id="ssave">Save</button></div>`);
    wireClose();
    $('#ssave').onclick = () => {
      const v = parseFloat($('#sa').value);
      if (!(v >= 0)) {
        $('#sa').focus();
        return;
      }
      onSave(Math.round(v * 100) / 100);
      persist();
      close();
      render();
      toast('Saved');
    };
    $('#sa').onkeydown = (k) => {
      if (k.key === 'Enter') $('#ssave').click();
    };
    if (onClear)
      $('#sclr').onclick = () => {
        onClear();
        persist();
        close();
        render();
      };
  }
  function salarySheet() {
    if (isList()) {
      const tg = activeSpace.settings.target;
      return amountSheet(
        `Target · ${escapeHtml(activeSpace.name)}`,
        'Total you want to reach',
        tg,
        'The bar on the card fills up as your total grows.',
        (v) => (activeSpace.settings.target = v || null),
        tg ? () => (activeSpace.settings.target = null) : null,
      );
    }
    const m = monthOf(cur);
    let prev = null;
    for (let i = 1, k = shift(cur, -1); i <= 24; i++, k = shift(k, -1)) {
      if (activeSpace.months[k] && activeSpace.months[k].salary != null) {
        prev = activeSpace.months[k].salary;
        break;
      }
    }
    amountSheet(
      `Salary · ${escapeHtml(mLabel(cur))}`,
      'Salary for this month',
      m.salary ?? prev,
      prev != null && m.salary == null
        ? `Filled in from your last salary, ${escapeHtml(money(prev))}.`
        : '',
      (v) => (ensureMonth(cur).salary = v),
      m.salary != null ? () => (ensureMonth(cur).salary = null) : null,
    );
  }
  function goalSheet() {
    const g = activeSpace.settings.goal;
    amountSheet(
      'Monthly savings goal',
      'How much you want to save each month',
      g,
      'The goal card compares this with what’s left this month (salary + money in − spent). It applies to every month.',
      (v) => (activeSpace.settings.goal = v || null),
      g ? () => (activeSpace.settings.goal = null) : null,
    );
  }
  function budgetSheet() {
    const bud = activeSpace.settings.budgets || (activeSpace.settings.budgets = {});
    open(`${head('Monthly budgets')}<p class="note" style="margin-top:0">Set a limit for any category. Leave blank for no limit. Bars turn amber at 70% and red at 85%.</p>
  <div id="blist" style="margin-top:12px">${activeSpace.settings.cats.exp.map((c, i) => `<div class="bud"><label for="b${i}" style="margin:0;color:var(--ink);font-size:15px">${escapeHtml(c)}</label><input id="b${i}" data-c="${escapeHtml(c)}" type="number" inputmode="decimal" min="0" step="1" placeholder="No limit" value="${bud[c] ?? ''}"></div>`).join('')}</div>
  <div class="acts"><button class="btn" id="bsave">Save budgets</button></div>`);
    wireClose();
    $('#bsave').onclick = () => {
      const nb = {};
      sheet.querySelectorAll('[data-c]').forEach((i) => {
        const n = num(i.value);
        if (n) nb[i.dataset.c] = n;
      });
      Object.keys(bud).forEach((c) => {
        if (!activeSpace.settings.cats.exp.includes(c)) nb[c] = bud[c];
      });
      activeSpace.settings.budgets = nb;
      persist();
      close();
      render();
      toast('Budgets saved');
    };
  }

  // ---- Spaces ----
  function newSpaceSheet() {
    let type = 'list';
    open(`${head('New space')}<label for="sn">Name</label><input id="sn" type="text" maxlength="30" placeholder="e.g. Savings, Trip to Goa, Wedding" autofocus>
  <label>Kind</label><div class="seg" id="sk"><button aria-pressed="true" data-k="list">Simple list</button><button aria-pressed="false" data-k="month">Monthly budget</button></div>
  <p class="note" id="skn"></p><div class="acts"><button class="btn pk" id="screate">Create space</button></div>`);
    const note = () =>
      ($('#skn').textContent =
        type === 'list'
          ? 'A running total. Tap + to add money, − to take some out, each with a note and date. Good for savings, a trip fund, or money lent.'
          : 'Like your main book: salary each month, spending, budgets and a savings goal.');
    note();
    wireClose();
    $('#sk').onclick = (ev) => {
      const b = ev.target.closest('[data-k]');
      if (!b) return;
      type = b.dataset.k;
      $('#sk')
        .querySelectorAll('button')
        .forEach((x) => x.setAttribute('aria-pressed', x === b));
      note();
    };
    $('#screate').onclick = () => {
      const n = $('#sn').value.trim().slice(0, 30);
      if (!n) {
        $('#sn').focus();
        toast('Give it a name');
        return;
      }
      if (appData.spaces.length >= 50) {
        toast('That’s a lot of spaces! Delete one first.');
        return;
      }
      const s = newSpace(n, type);
      appData.spaces.push(s);
      close();
      cur = today().slice(0, 7);
      switchSpace(s.id);
      toast(`Created “${n}”`);
      setTimeout(() => {
        const b = document.querySelector(`[data-sp="${CSS.escape(s.id)}"]`);
        b && b.scrollIntoView({ inline: 'center', block: 'nearest' });
      }, 50);
    };
    $('#sn').onkeydown = (k) => {
      if (k.key === 'Enter') $('#screate').click();
    };
  }

  function settingsSheet(tab = 'exp') {
    const isPay = tab === 'pay',
      cats = isPay ? activeSpace.settings.pays : activeSpace.settings.cats[tab];
    const tl = isList() ? { exp: 'Take out', inc: 'Add' } : { exp: 'Spending', inc: 'Money in' };
    open(`${head('Settings')}
  <label for="spn">This space</label><div class="addrow"><input id="spn" maxlength="30" value="${escapeHtml(activeSpace.name)}"><button class="btn gh" id="spdel" ${appData.spaces.length < 2 ? 'disabled style="opacity:.4"' : ''}>Delete</button></div>
  <p class="note" id="spdn">${isList() ? 'Simple list' : 'Monthly budget'} · ${Object.values(activeSpace.months).reduce((a, m) => a + m.entries.length, 0)} entries</p>
  <label>Look</label>
  <div class="seg">${['auto', 'light', 'dark'].map((t) => `<button aria-pressed="${theme === t}" data-th="${t}">${t === 'auto' ? 'Match phone' : t === 'light' ? 'Light' : 'Dark'}</button>`).join('')}</div>
  <label>Edit lists for ${escapeHtml(activeSpace.name)}</label>
  <div class="seg"><button aria-pressed="${tab === 'exp'}" data-t="exp">${tl.exp}</button><button aria-pressed="${tab === 'inc'}" data-t="inc">${tl.inc}</button><button aria-pressed="${tab === 'pay'}" data-t="pay">Paid via</button></div>
  <div id="clist" style="margin-top:10px">${cats.map((c, i) => `<div class="cat"><input data-i="${i}" value="${escapeHtml(c)}" maxlength="40" aria-label="Category name"><button data-del="${i}" aria-label="Remove ${escapeHtml(c)}">✕</button></div>`).join('') || '<p class="note">Nothing here yet.</p>'}</div>
  <div class="addrow"><input id="cnew" maxlength="40" placeholder="${isPay ? 'Add a payment method' : 'Add a category'}"><button class="btn" id="cadd">Add</button></div>
  ${isList() ? '' : '<div class="stack2" style="margin-top:14px"><button class="btn gh" style="flex:1" id="sbud">Category budgets</button><button class="btn gh" style="flex:1" id="sgoal">Monthly savings goal</button></div>'}
  <label for="ccur">Currency symbol</label><input id="ccur" maxlength="4" value="${escapeHtml(appData.cur)}" style="max-width:120px">
  <h2>Backup &amp; restore</h2>
  <div class="stack2">
    <button class="btn" id="bpdf">Export PDF report</button>
    <button class="btn pk" id="bzip">Download backup (.zip)</button>
    <button class="btn" id="bcsv">Download as spreadsheet (.csv)</button>
    <button class="btn ${navigator.canShare ? '' : 'hide'}" id="bshare">Share backup to WhatsApp / Drive</button>
    <button class="btn gh" style="flex:1" id="brest">Restore from a backup file</button>
  </div>
  <div class="box">Backups include <b>all ${appData.spaces.length} space${appData.spaces.length > 1 ? 's' : ''}</b>: entries, salaries, categories, budgets and goals. Restore accepts the .zip, or the .csv if you edited it in Excel or Sheets.<br><br>Everything is stored on this phone only. Keep a recent backup somewhere safe (Drive, WhatsApp to yourself). On a new phone: install the app, then Restore.${lastB()}</div>
  <p class="note" style="text-align:center;margin-top:18px">Moneyleaf · © 2026 SJ</p>`);
    wireClose();
    $('#spn').onchange = (ev) => {
      const v = ev.target.value.trim().slice(0, 30);
      if (!v) {
        ev.target.value = activeSpace.name;
        return;
      }
      activeSpace.name = v;
      persist();
      render();
      toast('Renamed to ' + v);
    };
    let armed = false;
    $('#spdel').onclick = (ev) => {
      if (appData.spaces.length < 2) return;
      if (!armed) {
        armed = true;
        ev.target.textContent = 'Tap again';
        ev.target.classList.add('warnbtn');
        $('#spdn').textContent = `This deletes “${activeSpace.name}” and all its entries.`;
        return;
      }
      const i = appData.spaces.indexOf(activeSpace),
        gone = activeSpace;
      appData.spaces.splice(i, 1);
      close();
      switchSpace(appData.spaces[Math.max(0, i - 1)].id);
      toast(`Deleted “${gone.name}”`, () => {
        appData.spaces.splice(i, 0, gone);
        switchSpace(gone.id);
      });
    };
    sheet.querySelectorAll('[data-th]').forEach(
      (b) =>
        (b.onclick = () => {
          theme = b.dataset.th;
          try {
            localStorage.setItem('moneyleaf-theme', theme);
          } catch (e) {}
          applyTheme(theme);
          sheet
            .querySelectorAll('[data-th]')
            .forEach((x) => x.setAttribute('aria-pressed', x === b));
        }),
    );
    sheet
      .querySelectorAll('[data-t]')
      .forEach((b) => (b.onclick = () => settingsSheet(b.dataset.t)));
    $('#clist').addEventListener('change', (ev) => {
      const i = ev.target.dataset.i;
      if (i == null) return;
      const old = cats[i],
        nv = ev.target.value.trim().slice(0, 40);
      if (!nv || nv === old) {
        ev.target.value = old;
        return;
      }
      cats[i] = nv;
      for (const m of Object.values(activeSpace.months))
        m.entries.forEach((e) => {
          if (isPay) {
            if (e.pay === old) e.pay = nv;
          } else if (e.type === tab && e.cat === old) e.cat = nv;
        });
      if (tab === 'exp' && activeSpace.settings.budgets[old]) {
        activeSpace.settings.budgets[nv] = activeSpace.settings.budgets[old];
        delete activeSpace.settings.budgets[old];
      }
      persist();
      render();
      toast('Renamed to ' + nv);
    });
    $('#clist').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-del]');
      if (!b) return;
      const i = +b.dataset.del,
        c = cats[i];
      cats.splice(i, 1);
      persist();
      settingsSheet(tab);
      toast(`Removed “${c}”. Old entries keep it.`, () => {
        cats.splice(i, 0, c);
        persist();
        settingsSheet(tab);
      });
    });
    const add = () => {
      const v = $('#cnew').value.trim().slice(0, 40);
      if (!v) return;
      if (!cats.includes(v)) {
        cats.push(v);
        persist();
      }
      settingsSheet(tab);
    };
    $('#cadd').onclick = add;
    $('#cnew').onkeydown = (k) => {
      if (k.key === 'Enter') add();
    };
    if (!isList()) {
      $('#sbud').onclick = budgetSheet;
      $('#sgoal').onclick = goalSheet;
    }
    $('#ccur').onchange = (ev) => {
      appData.cur = ev.target.value.trim().slice(0, 4);
      persist();
      render();
    };
    $('#bzip').onclick = downloadZip;
    $('#bpdf').onclick = exportSheet;
    $('#bcsv').onclick = downloadCSV;
    $('#brest').onclick = () => $('#file').click();
    $('#bshare').onclick = shareZip;
  }

  // ---- Year view ----
  function yearSheet(y) {
    y = y || +cur.slice(0, 4);
    const lb = labels(),
      lst = isList();
    const ms = [...Array(12)].map((_, i) => {
      const k = y + '-' + pad(i + 1),
        m = activeSpace.months[k];
      if (!m) return { k, has: false, earn: 0, spent: 0 };
      const earn = (lst ? 0 : m.salary || 0) + sum(m, 'inc'),
        spent = sum(m, 'exp');
      return { k, has: m.salary != null || m.entries.length > 0, earn, spent };
    });
    const E = ms.reduce((a, m) => a + m.earn, 0),
      Sp = ms.reduce((a, m) => a + m.spent, 0),
      sv = E - Sp,
      mx = Math.max(1, ...ms.map((m) => Math.max(m.earn, m.spent)));
    const used = ms.filter((m) => m.has),
      heavy = used.filter((m) => m.spent > 0).sort((a, b) => b.spent - a.spent)[0];
    const n1 = lst ? 'Added' : 'Earned',
      n2 = lst ? 'Taken out' : 'Spent',
      n3 = lst ? 'Net' : 'Saved';
    open(`<h3><span style="display:flex;align-items:center;gap:4px"><button class="icon" id="yp" aria-label="Previous year" style="border:0;background:none">‹</button>${y}<button class="icon" id="yn" aria-label="Next year" style="border:0;background:none">›</button></span><button class="btn gh" data-x>Close</button></h3>
  <p class="note" style="margin-top:-6px">${escapeHtml(activeSpace.name)}</p>
  <div class="sum3"><div><small>${n1}</small><b>${escapeHtml(money(E))}</b></div><div><small>${n2}</small><b>${escapeHtml(money(Sp))}</b></div><div><small>${n3}</small><b class="${sv >= 0 ? 'pos' : ''}">${escapeHtml(money(sv))}</b></div></div>
  <p class="note">${used.length ? (lst ? `${escapeHtml(money(E))} added this year.` : `${E > 0 ? `You kept ${Math.round((sv / E) * 100)}% of what came in.` : ''} ${heavy ? `Heaviest month: ${escapeHtml(mLabel(heavy.k).split(' ')[0])} (${escapeHtml(money(heavy.spent))}).` : ''}`) : 'No entries in this year yet.'}</p>
  <div class="ych" role="img" aria-label="Money in and out per month">${ms.map((m) => `<div class="ym ${m.k === cur ? 'cur' : ''}"><i class="e" style="height:${(m.earn / mx) * 100}%"></i><i class="s ${!lst && m.spent > m.earn && m.has ? 'over' : ''}" style="height:${(m.spent / mx) * 100}%"></i></div>`).join('')}</div>
  <div class="ylab">${[...'JFMAMJJASOND'].map((c) => `<span>${c}</span>`).join('')}</div>
  <div class="key"><span style="--c:var(--inbar)">${lst ? 'Added' : 'Salary + money in'}</span><span style="--c:var(--ink)">${n2}</span>${lst ? '' : '<span style="--c:var(--warn)">Spent more than came in</span>'}</div>
  <table class="ytab"><thead><tr><th>Month</th><th>In</th><th>${lst ? 'Out' : 'Spent'}</th><th>${n3}</th></tr></thead><tbody>
  ${ms
    .map((m) => {
      const s = m.earn - m.spent;
      return `<tr class="${m.has ? '' : 'empty-m'}"><td><button data-k="${m.k}">${escapeHtml(mShort(m.k))}</button></td><td><button data-k="${m.k}">${m.has ? escapeHtml(money(m.earn)) : '–'}</button></td><td><button data-k="${m.k}">${m.has ? escapeHtml(money(m.spent)) : '–'}</button></td><td><button data-k="${m.k}" class="${s < 0 ? 'neg2' : ''}">${m.has ? escapeHtml(money(s)) : '–'}</button></td></tr>`;
    })
    .join('')}
  </tbody></table><p class="note">Tap a month to open it.</p>`);
    wireClose();
    $('#yp').onclick = () => yearSheet(y - 1);
    $('#yn').onclick = () => yearSheet(y + 1);
    sheet.querySelector('.ytab').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-k]');
      if (!b) return;
      cur = b.dataset.k;
      close();
      render();
      scrollTo(0, 0);
    });
  }

  // ---- Search ----
  let sq = '',
    st = 'all';
  function searchSheet() {
    const lb = labels();
    open(`${head('Search · ' + escapeHtml(activeSpace.name))}
  <input id="sq" type="text" placeholder="Swiggy, rent, UPI, Food…" value="${escapeHtml(sq)}" autofocus enterkeyhint="search">
  <div class="seg" style="margin-top:10px">${[
    ['all', 'All'],
    ['exp', lb.outV],
    ['inc', lb.inV],
  ]
    .map(([v, l]) => `<button aria-pressed="${st === v}" data-st="${v}">${escapeHtml(l)}</button>`)
    .join('')}</div>
  <div id="sres" class="sres"></div>`);
    wireClose();
    const run = () => {
      sq = $('#sq').value;
      const w = sq.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const R = $('#sres');
      if (!w.length) {
        R.innerHTML = `<p class="note">Type a shop, reason, category or payment method. Searches every month in ${escapeHtml(activeSpace.name)}.</p>`;
        return;
      }
      const hits = [];
      for (const m of Object.values(activeSpace.months))
        for (const e of m.entries) {
          if (st !== 'all' && e.type !== st) continue;
          const hay = (e.reason + ' ' + e.cat + ' ' + (e.pay || '')).toLowerCase();
          if (w.every((x) => hay.includes(x))) hits.push(e);
        }
      hits.sort((a, b) => b.date.localeCompare(a.date));
      const out = hits.filter((e) => e.type === 'exp').reduce((a, e) => a + e.amt, 0),
        inn = hits.filter((e) => e.type === 'inc').reduce((a, e) => a + e.amt, 0);
      if (!hits.length) {
        R.innerHTML = '<p class="note">Nothing matches that.</p>';
        return;
      }
      R.innerHTML = `<div class="sum3" style="margin-top:0"><div><small>Found</small><b>${hits.length}</b></div><div><small>${escapeHtml(lb.outV)}</small><b>${escapeHtml(money(out))}</b></div><div><small>${escapeHtml(lb.inV)}</small><b class="pos">${escapeHtml(money(inn))}</b></div></div>
    <div class="list" style="margin-top:12px">${hits
      .slice(0, 200)
      .map((e) => {
        const i = e.type === 'inc';
        return `<button class="row" data-sid="${escapeHtml(e.id)}" data-sk="${escapeHtml(e.date.slice(0, 7))}"><span class="dot ${i ? 'in' : ''}">${i ? '+' : '−'}</span><span class="r"><b>${escapeHtml(e.reason || e.cat)}</b><small>${escapeHtml(dLabel(e.date))} ${escapeHtml(e.date.slice(0, 4))} · ${escapeHtml(e.cat)}${e.pay ? ' · ' + escapeHtml(e.pay) : ''}</small></span><span class="a ${i ? 'in' : ''}">${i ? '+' : '−'}${escapeHtml(money(e.amt))}</span></button>`;
      })
      .join('')}</div>
    ${hits.length > 200 ? '<p class="note">Showing the latest 200.</p>' : ''}`;
    };
    $('#sq').addEventListener('input', run);
    sheet.querySelectorAll('[data-st]').forEach(
      (b) =>
        (b.onclick = () => {
          st = b.dataset.st;
          sheet
            .querySelectorAll('[data-st]')
            .forEach((x) => x.setAttribute('aria-pressed', x === b));
          run();
        }),
    );
    $('#sres').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-sid]');
      if (!b) return;
      const k = b.dataset.sk,
        e = monthOf(k).entries.find((x) => x.id === b.dataset.sid);
      if (e) {
        cur = k;
        render();
        entrySheet(e.type, e);
      }
    });
    run();
  }

  // ---- PDF report ----
  // The PDF tools are only loaded when someone exports, so the app stays fast.
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[data-src="${src}"]`)) return resolve();
      const el = document.createElement('script');
      el.src = src;
      el.dataset.src = src;
      el.onload = resolve;
      el.onerror = () => reject(new Error('Could not load ' + src));
      document.head.appendChild(el);
    });
  }
  async function loadPdfTools() {
    await loadScript('jspdf.min.js');
    await loadScript('jspdf-autotable.min.js');
    await loadScript('pdf-fonts.js');
  }

  // Entries (and salaries) of the active space between two dates, both included
  function collectRange(from, to) {
    const entries = [];
    let salary = 0;
    let salaryMonths = 0;
    for (const [k, m] of Object.entries(activeSpace.months)) {
      if (!isList() && m.salary != null && k >= from.slice(0, 7) && k <= to.slice(0, 7)) {
        salary += m.salary;
        salaryMonths++;
      }
      m.entries.forEach((e) => {
        if (e.date >= from && e.date <= to) entries.push(e);
      });
    }
    entries.sort((a, b) => a.date.localeCompare(b.date) || (a.t || 0) - (b.t || 0));
    const inc = entries.filter((e) => e.type === 'inc').reduce((a, e) => a + e.amt, 0);
    const exp = entries.filter((e) => e.type === 'exp').reduce((a, e) => a + e.amt, 0);
    return { entries, salary, salaryMonths, inc, exp };
  }

  const fullDate = (s) => {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };
  function lastDayOf(k) {
    const [y, m] = k.split('-').map(Number);
    return k + '-' + pad(new Date(y, m, 0).getDate());
  }

  function exportSheet() {
    let mode = 'month';
    const t = today();
    let from = cur + '-01';
    let to = cur === t.slice(0, 7) ? t : lastDayOf(cur);
    open(`${head('Export PDF report')}
      <p class="note" style="margin-top:0">Space: <b>${escapeHtml(activeSpace.name)}</b></p>
      <div class="seg" id="xmode"><button aria-pressed="true" data-m="month">${escapeHtml(mLabel(cur))}</button><button aria-pressed="false" data-m="custom">Custom dates</button></div>
      <div id="xcustom" class="hide">
        <div class="xdates"><div><label for="xfrom">From</label><input id="xfrom" type="date" value="${from}"></div>
        <div><label for="xto">To</label><input id="xto" type="date" value="${to}"></div></div>
        <div class="chips" style="margin-top:10px" id="xquick">
          <button class="chip" data-q="last">Last month</button><button class="chip" data-q="3m">Last 3 months</button><button class="chip" data-q="year">This year</button>
        </div>
      </div>
      <div class="box" id="xprev"></div>
      <div class="acts"><button class="btn pk" id="xgo">Download PDF</button></div>`);
    wireClose();

    const preview = () => {
      if (mode === 'month') {
        from = cur + '-01';
        to = lastDayOf(cur);
      } else {
        from = $('#xfrom').value || from;
        to = $('#xto').value || to;
      }
      const bad = from > to;
      const r = bad ? null : collectRange(from, to);
      $('#xprev').innerHTML = bad
        ? '<b>“From” must be before “To”.</b>'
        : `<b>${escapeHtml(fullDate(from))} – ${escapeHtml(fullDate(to))}</b><br>${r.entries.length} entr${r.entries.length === 1 ? 'y' : 'ies'} · ${escapeHtml(labels().outV)} ${escapeHtml(money(r.exp))} · ${escapeHtml(labels().inV)} ${escapeHtml(money(r.inc))}`;
      $('#xgo').disabled = bad || (!r.entries.length && !r.salary);
      $('#xgo').style.opacity = $('#xgo').disabled ? 0.5 : 1;
    };
    preview();

    $('#xmode').onclick = (ev) => {
      const b = ev.target.closest('[data-m]');
      if (!b) return;
      mode = b.dataset.m;
      $('#xmode')
        .querySelectorAll('button')
        .forEach((x) => x.setAttribute('aria-pressed', x === b));
      $('#xcustom').classList.toggle('hide', mode !== 'custom');
      preview();
    };
    $('#xfrom').onchange = preview;
    $('#xto').onchange = preview;
    $('#xquick').onclick = (ev) => {
      const b = ev.target.closest('[data-q]');
      if (!b) return;
      const nowK = t.slice(0, 7);
      if (b.dataset.q === 'last') {
        const k = shift(nowK, -1);
        $('#xfrom').value = k + '-01';
        $('#xto').value = lastDayOf(k);
      } else if (b.dataset.q === '3m') {
        $('#xfrom').value = shift(nowK, -2) + '-01';
        $('#xto').value = t;
      } else {
        $('#xfrom').value = t.slice(0, 4) + '-01-01';
        $('#xto').value = t;
      }
      preview();
    };
    $('#xgo').onclick = async () => {
      const btn = $('#xgo');
      btn.textContent = 'Making your PDF…';
      btn.disabled = true;
      try {
        await loadPdfTools();
        const { blob, filename } = buildPdf(from, to, mode === 'month' ? mLabel(cur) : null);
        downloadFile(filename, blob);
        close();
        toast('Saved ' + filename);
      } catch (e) {
        btn.textContent = 'Download PDF';
        btn.disabled = false;
        toast('Couldn’t make the PDF. Check your internet once, then try again.');
      }
    };
  }

  // The PDF font has Latin letters and ₹ only, so other characters are dropped
  const pdfText = (s) =>
    String(s ?? '')
      .replace(/[^\x20-\x7E\xA0-\xFF₹€–—‘-”•…−]/g, '')
      .trim();

  function buildPdf(from, to, monthTitle) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const F = window.MONEYLEAF_FONTS;
    doc.addFileToVFS('DejaVu.ttf', F.regular);
    doc.addFont('DejaVu.ttf', 'DejaVu', 'normal');
    doc.addFileToVFS('DejaVu-Bold.ttf', F.bold);
    doc.addFont('DejaVu-Bold.ttf', 'DejaVu', 'bold');
    doc.setFont('DejaVu', 'normal');

    const W = doc.internal.pageSize.getWidth();
    const M = 40;
    const INK = [13, 31, 26];
    const DARK = [13, 42, 35];
    const GREEN = [10, 138, 92];
    const RED = [200, 66, 59];
    const MUTE = [90, 110, 104];
    const list = isList();
    const lb = labels();
    const r = collectRange(from, to);
    const period = monthTitle || `${fullDate(from)} – ${fullDate(to)}`;

    // Header band
    doc.setFillColor(...DARK);
    doc.rect(0, 0, W, 96, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('DejaVu', 'bold');
    doc.setFontSize(22);
    doc.text('Moneyleaf', M, 44);
    doc.setFont('DejaVu', 'normal');
    doc.setFontSize(11);
    doc.text(pdfText(`${activeSpace.name} · ${period}`), M, 68);
    doc.setFontSize(9);
    doc.setTextColor(190, 214, 205);
    doc.text('Generated ' + fullDate(today()), W - M, 44, { align: 'right' });

    // Summary boxes
    const boxes = list
      ? [
          ['Added', r.inc, GREEN],
          ['Taken out', r.exp, INK],
          ['Net', r.inc - r.exp, r.inc - r.exp < 0 ? RED : GREEN],
        ]
      : [
          [`Salary${r.salaryMonths > 1 ? ` (${r.salaryMonths} months)` : ''}`, r.salary, INK],
          ['Money in', r.inc, GREEN],
          ['Spent', r.exp, INK],
          ['Left', r.salary + r.inc - r.exp, r.salary + r.inc - r.exp < 0 ? RED : GREEN],
        ];
    const gap = 10;
    const bw = (W - 2 * M - gap * (boxes.length - 1)) / boxes.length;
    let y = 120;
    boxes.forEach(([label, val, col], i) => {
      const x = M + i * (bw + gap);
      doc.setFillColor(238, 246, 242);
      doc.roundedRect(x, y, bw, 58, 8, 8, 'F');
      doc.setFontSize(9);
      doc.setTextColor(...MUTE);
      doc.text(pdfText(label), x + 12, y + 20);
      doc.setFont('DejaVu', 'bold');
      doc.setFontSize(15);
      doc.setTextColor(...col);
      doc.text(pdfText(money(val)), x + 12, y + 42);
      doc.setFont('DejaVu', 'normal');
    });
    y += 82;

    const tableBase = {
      margin: { left: M, right: M, bottom: 50 },
      styles: {
        font: 'DejaVu',
        fontSize: 9.5,
        cellPadding: 6,
        textColor: INK,
        lineColor: [211, 227, 221],
        lineWidth: 0.5,
      },
      headStyles: { fillColor: DARK, textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [246, 250, 248] },
    };
    const heading = (title) => {
      if (y > doc.internal.pageSize.getHeight() - 120) {
        doc.addPage();
        y = 50;
      }
      doc.setFont('DejaVu', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(...INK);
      doc.text(title, M, y);
      doc.setFont('DejaVu', 'normal');
      y += 10;
    };
    const groupBy = (type, keyFn) => {
      const o = {};
      r.entries
        .filter((e) => e.type === type)
        .forEach((e) => {
          const k = keyFn(e);
          if (!o[k]) o[k] = { total: 0, count: 0 };
          o[k].total += e.amt;
          o[k].count++;
        });
      return Object.entries(o).sort((a, b) => b[1].total - a[1].total);
    };
    const pct = (v, t) => (t ? Math.round((v / t) * 100) + '%' : '–');
    const groupTable = (title, rows, total) => {
      if (!rows.length) return;
      heading(title);
      doc.autoTable({
        ...tableBase,
        startY: y,
        head: [['Name', 'Entries', 'Amount', 'Share']],
        body: rows.map(([k, v]) => [
          pdfText(k),
          v.count,
          pdfText(money(v.total)),
          pct(v.total, total),
        ]),
        foot: [['Total', rows.reduce((a, [, v]) => a + v.count, 0), pdfText(money(total)), '100%']],
        footStyles: { fillColor: [238, 246, 242], textColor: INK, fontStyle: 'bold' },
        didParseCell: (d) => {
          if (d.section === 'foot' && d.column.index > 0) d.cell.styles.halign = 'right';
        },
        columnStyles: {
          1: { halign: 'right', cellWidth: 60 },
          2: { halign: 'right', cellWidth: 100 },
          3: { halign: 'right', cellWidth: 60 },
        },
      });
      y = doc.lastAutoTable.finalY + 26;
    };

    if (list) {
      groupTable(
        'Added by category',
        groupBy('inc', (e) => e.cat),
        r.inc,
      );
      groupTable(
        'Taken out by category',
        groupBy('exp', (e) => e.cat),
        r.exp,
      );
    } else {
      groupTable(
        'Where it went',
        groupBy('exp', (e) => e.cat),
        r.exp,
      );
      groupTable(
        'How you paid',
        groupBy('exp', (e) => e.pay || 'Not set'),
        r.exp,
      );
    }

    const showPay = r.entries.some((e) => e.pay);
    const amountCol = showPay ? 5 : 4;
    heading(`All entries (${r.entries.length})`);
    doc.autoTable({
      ...tableBase,
      startY: y,
      head: [
        showPay
          ? ['Date', 'Type', 'Category', 'Note', 'Paid via', 'Amount']
          : ['Date', 'Type', 'Category', 'Note', 'Amount'],
      ],
      body: r.entries.map((e) => [
        fullDate(e.date),
        e.type === 'inc' ? lb.inV : lb.outV,
        pdfText(e.cat),
        pdfText(e.reason),
        ...(showPay ? [pdfText(e.pay || '')] : []),
        (e.type === 'inc' ? '+' : '−') + pdfText(money(e.amt)),
      ]),
      columnStyles: {
        0: { cellWidth: 78 },
        1: { cellWidth: 58 },
        5: { halign: 'right', cellWidth: 82 },
      },
      didParseCell: (d) => {
        if (d.section === 'body' && d.column.index === amountCol) {
          d.cell.styles.textColor = r.entries[d.row.index].type === 'inc' ? GREEN : INK;
          d.cell.styles.fontStyle = 'bold';
        }
      },
    });

    // Footer on every page
    const pages = doc.internal.getNumberOfPages();
    const H = doc.internal.pageSize.getHeight();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(...MUTE);
      doc.text('Moneyleaf · © 2026 SJ', M, H - 24);
      doc.text(`Page ${i} of ${pages}`, W - M, H - 24, { align: 'right' });
    }

    const slug = (s) =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'space';
    const filename = `moneyleaf-${slug(activeSpace.name)}-${monthTitle ? from.slice(0, 7) : from + '-to-' + to}.pdf`;
    return { blob: doc.output('blob'), filename };
  }

  function downloadFile(filename, blob) {
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
  }

  // ---- Backup and restore ----
  const backupObj = () => ({
    app: 'moneyleaf',
    version: 2,
    exported: new Date().toISOString(),
    data: appData,
  });
  const HEAD = [
    'Space',
    'Kind',
    'ID',
    'Date',
    'Month',
    'Type',
    'Amount',
    'Category',
    'Reason',
    'Payment',
  ];
  function toCSV() {
    const rows = [HEAD];
    for (const s of appData.spaces) {
      const kind = s.type === 'list' ? 'List' : 'Monthly';
      for (const k of Object.keys(s.months).sort()) {
        const m = s.months[k];
        if (m.salary != null)
          rows.push([
            s.name,
            kind,
            'salary-' + k,
            k + '-01',
            k,
            'Salary',
            m.salary,
            '',
            'Salary',
            '',
          ]);
        [...m.entries]
          .sort((a, b) => a.date.localeCompare(b.date))
          .forEach((e) =>
            rows.push([
              s.name,
              kind,
              e.id,
              e.date,
              k,
              e.type === 'inc' ? 'Income' : 'Expense',
              e.amt,
              e.cat,
              e.reason,
              e.pay || '',
            ]),
          );
      }
    }
    const cell = (c, i) => {
      c = String(c ?? '');
      if ((i === 0 || i >= 7) && /^[=+\-@]/.test(c)) c = "'" + c;
      return /[",\r\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c;
    };
    return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
  }
  function lastB() {
    try {
      const t = localStorage.getItem('moneyleaf-lastbackup');
      return t
        ? '<br><br>Last backup: ' +
            escapeHtml(
              new Date(+t).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }),
            )
        : '<br><br>No backup made yet.';
    } catch (e) {
      return '';
    }
  }
  function markB() {
    try {
      localStorage.setItem('moneyleaf-lastbackup', String(Date.now()));
    } catch (e) {}
  }
  function save(filename, data) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: 'text/csv;charset=utf-8' });
    const u = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = u;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
    markB();
    toast('Saved ' + filename + ' to Downloads');
  }
  async function zipBlob() {
    const z = new JSZip();
    z.file('backup.json', JSON.stringify(backupObj(), null, 1));
    z.file('entries.csv', toCSV());
    z.file(
      'README.txt',
      'Moneyleaf backup made ' +
        new Date().toLocaleString('en-IN') +
        '.\nTo restore: open Moneyleaf > settings > Restore from a backup file, and pick this .zip.\n',
    );
    return z.generateAsync({ type: 'blob' });
  }
  async function shareZip() {
    if (!window.JSZip) {
      toast("Zip tool didn't load.");
      return;
    }
    const f = new File([await zipBlob()], `moneyleaf-backup-${today()}.zip`, {
      type: 'application/zip',
    });
    if (!navigator.canShare || !navigator.canShare({ files: [f] })) {
      save(f.name, f);
      return;
    }
    try {
      await navigator.share({ files: [f], title: 'Moneyleaf backup' });
      markB();
    } catch (e) {
      if (e.name !== 'AbortError') save(f.name, f);
    }
  }
  async function downloadZip() {
    if (!window.JSZip) {
      toast("Zip tool didn't load. Use the .csv download instead.");
      return;
    }
    save(`moneyleaf-backup-${today()}.zip`, await zipBlob());
  }
  function downloadCSV() {
    save(`moneyleaf-${today()}.csv`, toCSV());
  }

  function parseCSV(t) {
    const rows = [];
    let r = [],
      c = '',
      q = false;
    t = t.replace(/^﻿/, '');
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (q) {
        if (ch === '"') {
          if (t[i + 1] === '"') {
            c += '"';
            i++;
          } else q = false;
        } else c += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') {
        r.push(c);
        c = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && t[i + 1] === '\n') i++;
        r.push(c);
        rows.push(r);
        r = [];
        c = '';
      } else c += ch;
    }
    if (c || r.length) {
      r.push(c);
      rows.push(r);
    }
    return rows.filter((x) => x.some((v) => v.trim()));
  }
  function fromCSV(t) {
    const rows = parseCSV(t),
      h = (rows.shift() || []).map((x) => x.trim().toLowerCase()),
      ix = (n) => h.indexOf(n);
    if (ix('amount') < 0 || ix('type') < 0) throw new Error("This CSV isn't a Moneyleaf export.");
    const byName = {},
      un = (s) => s.replace(/^'/, '');
    rows.forEach((r) => {
      const g = (n) => (ix(n) < 0 ? '' : (r[ix(n)] ?? '').trim()),
        type = g('type').toLowerCase(),
        date = g('date');
      const k = /^\d{4}-\d{2}$/.test(g('month')) ? g('month') : date.slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(k)) return;
      const name = un(g('space')) || (ix('space') < 0 ? 'Monthly' : 'Space'),
        kind = g('kind').toLowerCase();
      const sp =
        byName[name] ||
        (byName[name] = {
          name,
          type: kind === 'list' ? 'list' : 'month',
          months: {},
          settings: {},
          id: ix('space') < 0 ? 'main' : undefined,
        });
      if (kind === 'list') sp.type = 'list';
      const m = sp.months[k] || (sp.months[k] = { salary: null, entries: [] });
      if (type === 'salary') {
        m.salary = parseFloat(g('amount'));
        sp.type = 'month';
        return;
      }
      m.entries.push({
        id: g('id') || newId(),
        type: type === 'income' ? 'inc' : 'exp',
        amt: g('amount'),
        cat: un(g('category')),
        reason: un(g('reason')),
        pay: un(g('payment')),
        date,
      });
    });
    const spaces = Object.values(byName);
    spaces.forEach((s) => {
      const cat = { exp: new Set(), inc: new Set() },
        pays = new Set();
      Object.values(s.months).forEach((m) =>
        m.entries.forEach((e) => {
          if (e.cat) cat[e.type].add(e.cat);
          if (e.pay) pays.add(e.pay);
        }),
      );
      const d = s.type === 'list' ? DEFLIST : DEF;
      s.settings = {
        cats: {
          exp: [...new Set([...d.exp, ...cat.exp])],
          inc: [...new Set([...d.inc, ...cat.inc])],
        },
        pays: [...new Set([...DEFPAY, ...pays])],
      };
    });
    return { spaces, _csv: true };
  }
  let pending = null;
  $('#file').addEventListener('change', async (ev) => {
    const f = ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) {
      toast('That file is too big to be a Moneyleaf backup.');
      return;
    }
    try {
      let d;
      const n = f.name.toLowerCase();
      if (n.endsWith('.zip')) {
        if (!window.JSZip) throw new Error("Zip tool didn't load. Try the .csv file.");
        const z = await JSZip.loadAsync(f);
        const j = z.file('backup.json');
        if (j) d = JSON.parse(await j.async('string'));
        else {
          const c = z.file(/\.csv$/i)[0];
          if (!c) throw new Error('No backup found inside that zip.');
          d = fromCSV(await c.async('string'));
        }
      } else if (n.endsWith('.csv')) d = fromCSV(await f.text());
      else d = JSON.parse(await f.text());
      const csv = !!d._csv;
      d = cleanDB(d);
      d._csv = csv;
      const cnt = d.spaces.reduce(
        (a, s) => a + Object.values(s.months).reduce((b, m) => b + m.entries.length, 0),
        0,
      );
      if (!cnt && !d.spaces.some((s) => Object.values(s.months).some((m) => m.salary != null)))
        throw new Error('That file has no entries in it.');
      pending = d;
      open(`${head('Restore backup')}
    <p>Found <b>${cnt}</b> entries in <b>${d.spaces.length}</b> space${d.spaces.length > 1 ? 's' : ''}: ${d.spaces.map((s) => '<b>' + escapeHtml(s.name) + '</b>').join(', ')}.</p>
    <div class="stack2"><button class="btn pk" id="rmerge">Add to what's here</button><button class="btn" id="rrep">Replace everything with the backup</button></div>
    <p class="note">“Add” matches spaces by name, skips entries you already have, and creates any space you don’t have yet. Restoring the same file twice is safe.</p>`);
      wireClose();
      $('#rmerge').onclick = () => restore(false);
      $('#rrep').onclick = () => restore(true);
    } catch (e) {
      toast(e.message && e.message.length < 90 ? e.message : "Couldn't read that file.");
    }
  });
  function mergeSpace(dst, src) {
    ['exp', 'inc'].forEach((t) =>
      src.settings.cats[t].forEach((c) => {
        if (!dst.settings.cats[t].includes(c)) dst.settings.cats[t].push(c);
      }),
    );
    src.settings.pays.forEach((c) => {
      if (!dst.settings.pays.includes(c)) dst.settings.pays.push(c);
    });
    for (const [c, v] of Object.entries(src.settings.budgets))
      if (!dst.settings.budgets[c]) dst.settings.budgets[c] = v;
    if (!dst.settings.goal) dst.settings.goal = src.settings.goal;
    if (!dst.settings.target) dst.settings.target = src.settings.target;
    for (const [k, m] of Object.entries(src.months)) {
      const t = dst.months[k] || (dst.months[k] = { salary: null, entries: [] });
      if (t.salary == null && dst.type === 'month') t.salary = m.salary;
      const have = new Set(t.entries.map((e) => e.id));
      m.entries.forEach((e) => {
        if (!have.has(e.id)) t.entries.push(e);
      });
    }
  }
  function restore(replace) {
    const d = pending;
    if (!d) return;
    pending = null;
    if (replace) {
      const keep = d._csv ? appData.cur : d.cur;
      appData = { v: 2, cur: keep, active: d.active, spaces: d.spaces };
    } else
      d.spaces.forEach((s) => {
        const dst =
          appData.spaces.find((x) => x.id === s.id) ||
          appData.spaces.find((x) => x.name.toLowerCase() === s.name.toLowerCase());
        if (dst) mergeSpace(dst, s);
        else {
          if (appData.spaces.some((x) => x.id === s.id)) s.id = newId();
          appData.spaces.push(s);
        }
      });
    activeSpace = appData.spaces.find((s) => s.id === appData.active) || appData.spaces[0];
    const ks = Object.keys(activeSpace.months).sort();
    if (ks.length && !(activeSpace.months[cur] && activeSpace.months[cur].entries.length))
      cur = ks[ks.length - 1];
    saveLocal();
    close();
    render();
    toast('Backup restored');
  }

  // ---- Little pop-up messages ----
  let tt = null,
    undoFn = null;
  function toast(m, undo) {
    $('#tmsg').textContent = m;
    undoFn = undo || null;
    $('#tundo').classList.toggle('hide', !undo);
    $('#toast').classList.add('on');
    clearTimeout(tt);
    tt = setTimeout(() => $('#toast').classList.remove('on'), undo ? 6000 : 2600);
  }
  $('#tundo').onclick = () => {
    undoFn && undoFn();
    undoFn = null;
    $('#toast').classList.remove('on');
  };

  // ---- Buttons and start-up ----
  $('#prev').onclick = () => {
    cur = shift(cur, -1);
    render();
  };
  $('#next').onclick = () => {
    cur = shift(cur, 1);
    render();
  };
  $('#minus').onclick = () => entrySheet('exp');
  $('#plus').onclick = () => entrySheet('inc');
  $('#salBtn').onclick = salarySheet;
  $('#goal').onclick = goalSheet;
  $('#gear').onclick = () => settingsSheet();
  $('#yearBtn').onclick = () => yearSheet();
  $('#srch').onclick = searchSheet;
  $('#pdfBtn').onclick = exportSheet;
  $('#spaces').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.id === 'spNew') return newSpaceSheet();
    if (b.dataset.sp && b.dataset.sp !== activeSpace.id) switchSpace(b.dataset.sp);
  });
  $('#brk').addEventListener('click', (ev) => {
    if (ev.target.closest('#budBtn')) return budgetSheet();
    const modeBtn = ev.target.closest('[data-mode]');
    if (modeBtn) {
      chartMode = modeBtn.dataset.mode;
      try {
        localStorage.setItem('moneyleaf-chart', chartMode);
      } catch (e) {}
      return render();
    }
    const entry = ev.target.closest('[data-id]');
    if (entry) {
      const e = monthOf(cur).entries.find((x) => x.id === entry.dataset.id);
      if (e) entrySheet(e.type, e);
      return;
    }
    const row = ev.target.closest('[data-sel]');
    if (row) {
      openSel = openSel === row.dataset.sel ? null : row.dataset.sel;
      render();
    }
  });
  $('#list').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-id]');
    if (!b) return;
    const e = monthOf(cur).entries.find((x) => x.id === b.dataset.id);
    if (e) entrySheet(e.type, e);
  });
  let sx = null;
  document.querySelector('.hero').addEventListener(
    'touchstart',
    (e) => {
      sx = e.touches[0].clientX;
    },
    { passive: true },
  );
  document.querySelector('.hero').addEventListener('touchend', (e) => {
    if (sx == null) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 60) {
      cur = shift(cur, dx < 0 ? 1 : -1);
      render();
    }
    sx = null;
  });

  load();
  render();
  status('Saved on this phone · back up from ⚙ now and then');
  try {
    navigator.storage && navigator.storage.persist && navigator.storage.persist();
  } catch (e) {}
  if ('serviceWorker' in navigator && location.protocol === 'https:')
    navigator.serviceWorker.register('sw.js').catch(() => {});
}
