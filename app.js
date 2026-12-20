/* Моите пари - десктоп версия */
const KEY = 'mymoney_state_v2';
const COLL = ['wallets', 'categories', 'transactions', 'planned', 'history', 'budgets'];
const MONTHS = ['Януари', 'Февруари', 'Март', 'Април', 'Май', 'Юни', 'Юли', 'Август', 'Септември', 'Октомври', 'Ноември', 'Декември'];
const DAYS = ['пон', 'вт', 'ср', 'чт', 'пет', 'съб', 'нед'];
const COLORS = ['#ef4444', '#f97316', '#eab308', '#84cc16', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#be185d', '#b91c1c', '#78716c', '#374151', '#0f766e'];

/* ---------- помощни ---------- */
const $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const fmt = n => new Intl.NumberFormat('bg-BG', { style: 'currency', currency: 'EUR' }).format(n || 0);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const dstr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayStr = () => dstr(new Date());
const isMobile = () => innerWidth <= 760;
const fmtDate = s => { const [y, m, d] = s.split('-'); return isMobile() ? `${d}.${m}.${y.slice(2)}` : `${d}.${m}.${y}`; };
const fmtDateFull = s => { const [y, m, d] = s.split('-'); return `${d}.${m}.${y}`; };
const IS = () => isMobile() ? 18 : 26;
const ic = (name, color, size) => window.iconSVG(name, color, size);
const r2 = n => Math.round(n * 100) / 100;

/* ---------- състояние ---------- */
function seed() {
  const t = Date.now();
  const mk = o => ({ id: uid(), updatedAt: t, ...o });
  return {
    wallets: [
      mk({ name: 'Кеш', type: 'normal', start: 0, icon: 'cash', color: '#16a34a' }),
      mk({ name: 'ДСК дебитна карта', type: 'normal', start: 0, icon: 'card', color: '#2563eb' }),
      mk({ name: 'UpTombou ваучер', type: 'normal', start: 0, icon: 'ticket', color: '#a855f7' }),
      mk({ name: 'ДСК кредитна карта', type: 'credit', start: 0, limit: 1000, icon: 'card', color: '#be185d' }),
    ],
    categories: [
      ...[['болничен', 'cross', '#0f766e'], ['ваучери за храна', 'ticket', '#f97316'], ['други', 'euro', '#6366f1'], ['заплата', 'work', '#be185d']]
        .map(([name, icon, color]) => mk({ name, kind: 'income', icon, color })),
      ...[['алкохолни напитки', 'beer', '#b91c1c'], ['вноска по кредита', 'bank', '#f97316'], ['върнати в кредитна карта', 'back', '#d97706'], ['други', 'box', '#2563eb'],
        ['електроника', 'plug', '#0f766e'], ['за дома', 'home', '#be185d'], ['кафе', 'coffee', '#65a30d'], ['козметика', 'makeup', '#a21caf'], ['лекарства', 'pills', '#dc2626'],
        ['на работа', 'work', '#374151'], ['облекло', 'shirt', '#f59e0b'], ['почистващи препарати', 'spray', '#ea580c'], ['развлечения', 'movie', '#4338ca'],
        ['сметка ВИВАКОМ', 'phone', '#a3a30f'], ['сметка ВиК', 'drop', '#3b82f6'], ['сметка ЧЕЗ', 'bulb', '#eab308'], ['спестяване', 'piggy', '#0d9488'],
        ['телевизия', 'tv', '#16a34a'], ['храна', 'food', '#e11d48'], ['цигари', 'smoke', '#78716c']]
        .map(([name, icon, color]) => mk({ name, kind: 'expense', icon, color })),
    ],
    transactions: [],
    planned: [],
    history: [],
    budgets: [],
    isSeed: true,          // нов празен профил: при първо влизане в синхронизацията приема данните от облака
  };
}
let state;
try { state = JSON.parse(localStorage.getItem(KEY)); } catch { state = null; }
if (state && !Array.isArray(state.history)) state.history = [];
if (state && !Array.isArray(state.budgets)) state.budgets = [];
if (!state || !COLL.every(c => Array.isArray(state[c]))) state = seed();

const live = c => state[c].filter(x => !x.deleted);
const byId = (c, id) => state[c].find(x => x.id === id);
const persist = () => localStorage.setItem(KEY, JSON.stringify(state));
function set(c, obj) {
  obj.updatedAt = Date.now();
  const i = state[c].findIndex(x => x.id === obj.id);
  if (i >= 0) state[c][i] = obj; else state[c].push(obj);
}
function del(c, id) { const o = byId(c, id); if (o) { o.deleted = true; o.updatedAt = Date.now(); } }
function changed() { persist(); pushSoon(); render(); }
/* портфейл „Спестявания“ се добавя автоматично, ако липсва */
(function migrate() {
  if (!state.wallets.some(w => !w.deleted && w.type === 'savings')) {
    state.wallets.push({ id: 'w-savings', name: 'Спестявания', type: 'savings', start: 0, icon: 'piggy', color: '#0d9488', updatedAt: Date.now() });
    persist();
  }
})();

/* спестявания: категориите „спестяване“ (+) и „взети от спестявания“ (−) движат портфейла само от 1.1.2027;
   по-старите записи не се броят, а началната сума се въвежда ръчно */
const SAV_FROM = '2027-01-01';
function savDir(t) {
  if (t.date < SAV_FROM) return 0;
  const c = byId('categories', t.categoryId); if (!c) return 0;
  const n = String(c.name).trim().toLowerCase();
  if (t.kind === 'expense' && (n === 'спестяване' || n === 'спестявания')) return 1;
  if (t.kind === 'income' && (n === 'взети от спестявания' || n === 'от спестявания')) return -1;
  return 0;
}
const isExcluded = w => w.type === 'credit' || w.type === 'savings';
function balance(w) {
  let b = +w.start || 0;
  for (const t of live('transactions')) {
    if (w.type === 'savings') { const d = savDir(t); if (d && t.walletId !== w.id) b += d * t.amount; }
    if (t.kind === 'income' && t.walletId === w.id) b += t.amount;
    else if (t.kind === 'expense' && t.walletId === w.id) b -= t.amount;
    else if (t.kind === 'transfer') { if (t.walletId === w.id) b -= t.amount; if (t.toWalletId === w.id) b += t.amount; }
  }
  return r2(b);
}
const totalBalance = () => r2(live('wallets').filter(w => !isExcluded(w)).reduce((s, w) => s + balance(w), 0));
function creditError() {
  for (const w of live('wallets')) if (w.type === 'credit') {
    const b = balance(w);
    if (b > 0.004) return `„${w.name}“ не може да е на плюс. Прехвърли най-много колкото е дългът.`;
    if (b < -(w.limit || 0) - 0.004) return `Лимитът на „${w.name}“ (${fmt(w.limit)}) се надвишава.`;
  }
  return '';
}
/* прилага промяна и я връща назад, ако наруши правилата за кредитната карта */
function commit(fn) {
  const snap = JSON.stringify(state);
  fn();
  const e = creditError();
  if (e) { state = JSON.parse(snap); alert(e); return false; }
  changed();
  return true;
}
const txSorted = () => live('transactions').slice().sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt);

function pieData(from, to, kind) {
  const m = new Map();
  for (const t of live('transactions')) {
    if (t.kind !== kind || t.date < from || t.date > to) continue;
    m.set(t.categoryId, (m.get(t.categoryId) || 0) + t.amount);
  }
  return [...m].map(([id, v]) => {
    const c = byId('categories', id);
    return { id, name: c ? c.name : 'Без категория', value: r2(v), color: c ? c.color : '#9ca3af', icon: c ? c.icon : 'star' };
  }).sort((a, b) => b.value - a.value);
}
/* внос на записите 2023-2025 (в евро) - еднократно */
const CAT_ALIAS = { 'развлечение': 'развлечения', 'сметка vivacom': 'сметка ВИВАКОМ', 'елекроника': 'електроника', 'болнични ной': 'болничен', 'болнични нои': 'болничен', 'вноска по кредит': 'вноска по кредита' };
const normS = x => String(x).trim().toLowerCase();
function findCat(raw, kind) {
  const find = n => live('categories').find(x => x.kind === kind && normS(x.name) === normS(n));
  const alias = CAT_ALIAS[normS(raw)] || raw.trim();
  let c = find(raw) || find(alias);
  if (!c) { c = { id: uid(), name: alias.charAt(0).toLowerCase() + alias.slice(1), kind, icon: kind === 'income' ? 'bank' : 'star', color: kind === 'income' ? '#0d9488' : '#78716c', updatedAt: 1 }; state.categories.push(c); }
  return c;
}
const debitWallet = () => live('wallets').find(w => normS(w.name) === normS('ДСК дебитна карта')) || live('wallets').find(w => /дебит|дск/i.test(w.name) && !isExcluded(w)) || live('wallets').find(w => !isExcluded(w));
function importLedger() {
  const rows = window.IMPORT_2023_2025;
  if (!rows || localStorage.getItem('mm_import_2023_2025')) return;
  const exists = new Set(state.transactions.map(t => t.id));
  const wallet = debitWallet();
  rows.forEach(([date, cat, amt, note], i) => {
    const id = 'imp-' + i; if (exists.has(id)) return;
    const kind = amt > 0 ? 'income' : 'expense';
    state.transactions.push({ id, kind, date, amount: Math.abs(amt), categoryId: findCat(cat, kind).id, walletId: wallet.id, note: note || '', updatedAt: i + 1 });
  });
  if (wallet) { wallet.start = 495.13; wallet.updatedAt = Date.now(); }        // начално салдо към 1.1.2023 (968,39 лв)
  for (const h of live('history')) del('history', h.id);                          // годишните суми от преди отпадат
  persist();
  localStorage.setItem('mm_import_2023_2025', '1');
}
/* внос на записите за 2026 (в евро) - еднократно; всички са на дебитната карта до 31.12.2026 */
function importLedger2026() {
  const rows = window.IMPORT_2026;
  if (!rows || localStorage.getItem('mm_import_2026')) return;
  const exists = new Set(state.transactions.map(t => t.id));
  const wallet = debitWallet(), credit = live('wallets').find(w => w.type === 'credit');
  rows.forEach(([date, cat, amt, note], i) => {
    const id = 'imp26-' + i; if (exists.has(id)) return;
    const kind = amt > 0 ? 'income' : 'expense';
    state.transactions.push({ id, kind, date, amount: Math.abs(amt), categoryId: findCat(cat, kind).id, walletId: wallet.id, note: note || '', updatedAt: i + 1 });
  });
  if (credit && wallet && !exists.has('imp26-credit')) {            // кредитната карта е била на −111,71 € и е върната с трансфер на 15.12.2026
    credit.start = -111.71; credit.updatedAt = Date.now();
    state.transactions.push({ id: 'imp26-credit', kind: 'transfer', date: '2026-12-15', amount: 111.71, walletId: wallet.id, toWalletId: credit.id, note: 'Възстановени в кредитна карта', updatedAt: 1 });
  }
  persist();
  localStorage.setItem('mm_import_2026', '1');
}
function yearData(y) { return pieData(`${y}-01-01`, `${y}-12-31`, 'expense'); }
const yearIncome = y => sumKind(`${y}-01-01`, `${y}-12-31`, 'income');
const sumKind = (from, to, kind) => r2(live('transactions').filter(t => t.kind === kind && t.date >= from && t.date <= to).reduce((s, t) => s + t.amount, 0));

/* ---------- изглед ---------- */
let tab = null;               // отворен таб
let anKind = 'expense';       // месечен анализ (дашборд)
let anYear = new Date().getFullYear(), anMode = 'pie', anUnit = 'eur';
let flt = { from: '', to: '', cat: '', wallet: '' };
let rYear = new Date().getFullYear();

function donutSVG(data, size, centerLabel) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const R = 90, C = 100;
  if (!total) return `<svg viewBox="0 0 200 200" width="${size}" height="${size}"><circle cx="100" cy="100" r="90" fill="rgba(255,255,255,.6)"/><circle cx="100" cy="100" r="52" fill="#eef3fc"/><text x="100" y="105" text-anchor="middle" font-size="13" fill="#5d6b86">Няма данни</text></svg>`;
  let a0 = -Math.PI / 2, paths = '';
  if (data.length === 1) paths = `<circle cx="${C}" cy="${C}" r="${R}" fill="${data[0].color}"/>`;
  else for (const d of data) {
    const a1 = a0 + (d.value / total) * Math.PI * 2;
    const x0 = C + R * Math.cos(a0), y0 = C + R * Math.sin(a0), x1 = C + R * Math.cos(a1), y1 = C + R * Math.sin(a1);
    paths += `<path d="M${C} ${C}L${x0.toFixed(2)} ${y0.toFixed(2)}A${R} ${R} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z" fill="${d.color}" stroke="#fff" stroke-width="1.5"/>`;
    a0 = a1;
  }
  return `<svg viewBox="0 0 200 200" width="${size}" height="${size}">${paths}<circle cx="${C}" cy="${C}" r="52" fill="#eef3fc"/><text x="${C}" y="${C - 3}" text-anchor="middle" font-size="12" fill="#5d6b86">${centerLabel}</text><text x="${C}" y="${C + 15}" text-anchor="middle" font-size="15" font-weight="700" fill="#1b2a47">${fmt(total)}</text></svg>`;
}

function dueList() { return live('planned').filter(p => p.date <= todayStr()); }

function txRow(t, withDots) {
  const w = byId('wallets', t.walletId);
  const dots = withDots ? `<td class="dots"><button class="dotbtn" data-act="menu-tx" data-id="${t.id}">⋮</button></td>` : '';
  if (t.kind === 'transfer') {
    const w2 = byId('wallets', t.toWalletId);
    return `<tr><td>${fmtDate(t.date)}</td><td><div class="cell">${ic('transfer', '#0284c7', IS())}<span class="n">Трансфер</span></div></td><td class="amt">${fmt(t.amount)}</td><td><div class="cell"><span class="n">${esc(w?.name)} → ${esc(w2?.name)}</span></div></td><td>${esc(t.note)}</td>${dots}</tr>`;
  }
  const c = byId('categories', t.categoryId), inc = t.kind === 'income';
  return `<tr><td>${fmtDate(t.date)}</td><td><div class="cell">${c ? ic(c.icon, c.color, IS()) : ''}<span class="n">${esc(c ? c.name : 'Изтрита категория')}</span></div></td><td class="amt ${inc ? 'inc' : 'exp'}">${inc ? '+' : '−'}${fmt(t.amount)}</td><td><div class="cell">${w && !isMobile() ? ic(w.icon, w.color, 22) : ''}<span class="n">${esc(w?.name)}</span></div></td><td>${esc(t.note)}</td>${dots}</tr>`;
}
const THEAD = dots => `<thead><tr>${['дата', 'категория', 'сума', 'портфейл', 'забележка'].map((n, i) => `<th>${n}${i < 4 ? `<span class="rz" data-i="${i}"></span>` : ''}</th>`).join('')}${dots ? '<th style="width:34px"></th>' : ''}</tr></thead>`;

/* ширини на колоните (подвижни разделители, помнят се) */
const COLKEY = 'mm_cols_v1', DEFCOLS = [.15, .22, .14, .19, .30], MDEFCOLS = [.16, .21, .21, .14, .28];
function colFr(key) {
  try { const a = JSON.parse(localStorage.getItem(COLKEY + '_' + key)); if (Array.isArray(a) && a.length === 5 && Math.abs(a.reduce((x, y) => x + y, 0) - 1) < .01) return a; } catch { }
  return (key[0] === 'm' ? MDEFCOLS : DEFCOLS).slice();
}
const colPool = tb => tb.clientWidth - (tb.querySelectorAll('thead th').length > 5 ? (isMobile() ? 30 : 34) : 0);
function applyCols(tb, fr) {
  fr = fr || colFr(tb.dataset.rs); const ths = [...tb.querySelectorAll('thead th')], W = colPool(tb);
  ths.slice(0, 5).forEach((th, i) => { th.style.width = (fr[i] * W) + 'px'; });
  if (ths.length > 5) ths[5].style.width = (isMobile() ? 30 : 34) + 'px';
}
let drag = null;
document.addEventListener('mousedown', e => {
  const h = e.target.closest('.rz'); if (!h) return; e.preventDefault();
  const tb = h.closest('table'); drag = { key: tb.dataset.rs, i: +h.dataset.i, x: e.clientX, fr: colFr(tb.dataset.rs), W: colPool(tb), cur: null };
  document.body.style.cursor = 'col-resize';
});
document.addEventListener('mousemove', e => {
  if (!drag) return; const MIN = .07, f = drag.fr.slice(), i = drag.i;
  const d = Math.max(-(f[i] - MIN), Math.min(f[i + 1] - MIN, (e.clientX - drag.x) / drag.W));
  f[i] += d; f[i + 1] -= d; drag.cur = f;
  document.querySelectorAll(`table.t[data-rs="${drag.key}"]`).forEach(tb => applyCols(tb, f));
});
document.addEventListener('mouseup', () => {
  if (!drag) return; if (drag.cur) localStorage.setItem(COLKEY + '_' + drag.key, JSON.stringify(drag.cur));
  drag = null; document.body.style.cursor = '';
});

/* ---------- бюджет за месеца ---------- */
const liveCat = id => { const c = byId('categories', id); return c && !c.deleted ? c : null; };
const curYM = () => todayStr().slice(0, 7);
const spentIn = (catId, ym) => r2(live('transactions').filter(t => t.kind === 'expense' && t.categoryId === catId && t.date.startsWith(ym + '-')).reduce((s, t) => s + t.amount, 0));
function budgetItems() {
  const ym = curYM();
  return live('budgets').filter(b => b.month === ym && liveCat(b.categoryId)).map(b => ({ b, c: liveCat(b.categoryId), spent: spentIn(b.categoryId, ym) }))
    .sort((x, y) => x.c.name.localeCompare(y.c.name, 'bg'));
}
function budgetHTML() {
  const items = budgetItems(), tot = r2(items.reduce((s, i) => s + i.b.limit, 0)), sp = r2(items.reduce((s, i) => s + i.spent, 0));
  const list = items.map(({ b, c, spent }) => {
    const over = spent > b.limit + 0.004, left = Math.max(0, r2(b.limit - spent)), pct = Math.min(100, b.limit ? spent / b.limit * 100 : 100);
    return `<div class="bi"><div class="bh">${ic(c.icon, c.color, 26)}<b class="n">${esc(c.name)}</b><button class="dotbtn" data-act="menu-b" data-id="${b.id}">⋮</button></div>
      <div class="br"><span>Лимит <b>${fmt(b.limit)}</b></span><span>Изхарчено <b class="${over ? 'exp' : 'inc'}">${fmt(spent)}</b></span></div>
      <div class="br"><span>Остава <b class="${over ? 'exp' : 'inc'}">${fmt(left)}</b></span></div>
      <div class="bar bb"><i style="width:${pct}%;background:${over ? '#dc2626' : '#16a34a'}"></i></div>${over ? '<div class="lim">Лимитът е надвишен</div>' : ''}</div>`;
  }).join('');
  return `<h3 class="ph">Бюджет за месеца</h3>${budgetBody(items, tot, sp, list)}<button class="fab" data-act="addbud" title="Нов бюджет">+</button>`;
}
function budgetBody(items, tot, sp, list) {
  return `<div class="wbox bwrap"><div class="bsum"><div>ОБЩ БЮДЖЕТ<b>${fmt(tot)}</b></div><div>ИЗХАРЧЕНО<b class="${sp > tot + 0.004 ? 'exp' : ''}">${fmt(sp)}</b></div></div><div class="blist">${list || '<div class="empty" style="padding:14px 4px;font-size:12.5px">Няма бюджети за месеца. Натисни „+“.</div>'}</div></div>`;
}
let BD = null;
function drawBudget() {
  const c = liveCat(BD.categoryId);
  layer(`<div class="box sm glass2"><div class="mh"><button data-act="bdcancel">✕ Отказ</button><button data-act="bdsave">✓ Запази</button></div>
    <div style="display:flex;align-items:center;gap:10px;margin:6px 0">${c ? ic(c.icon, c.color, 34) : ''}<b>${esc(c ? c.name : '')}</b></div>
    <label class="mute" style="font-size:12px">Бюджет за месеца (€)</label>
    <input class="fld" data-bd inputmode="decimal" style="width:100%;margin:4px 0;font-size:18px" value="${esc(BD.limit)}">
    <div class="err">${esc(BD.err || '')}</div></div>`);
  setTimeout(() => { const i = document.querySelector('[data-bd]'); if (i) { i.focus(); i.select(); } });
}
function saveBudget() {
  const v = parseFloat(String(BD.limit).replace(',', '.'));
  if (!(v > 0)) { BD.err = 'Въведи сума над 0.'; return drawBudget(); }
  set('budgets', { id: BD.id, month: BD.month, categoryId: BD.categoryId, limit: r2(v) });
  BD = null; closeLayer(); changed();
}

/* ---------- нотификации ---------- */
function notifications() {
  const out = [], t = todayStr();
  for (const p of live('planned').filter(p => p.date <= t).sort((a, b) => a.date.localeCompare(b.date))) {
    const c = byId('categories', p.categoryId), what = `${c ? c.name : ''} ${fmt(p.amount)}`.trim();
    out.push({ icon: '📅', text: p.date === t ? `Днес има планирано плащане: ${what}` : `Просрочено планирано плащане от ${fmtDate(p.date)}: ${what}` });
  }
  for (const { b, c, spent } of budgetItems()) if (spent > b.limit + 0.004) out.push({ icon: '⚠️', text: `Надвишен е бюджетът за „${c.name}“: изхарчени ${fmt(spent)} от ${fmt(b.limit)}` });
  return out;
}
function openNotifs() {
  const n = notifications();
  layer(`<div class="box sm glass2"><div class="mh"><b>Нотификации</b><button data-act="pickcancel2">Затвори</button></div><div class="nl">${n.map(x => `<div><span>${x.icon}</span><span>${esc(x.text)}</span></div>`).join('') || '<div class="empty">Няма нотификации</div>'}</div></div>`);
}

function calendarHTML() {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7, start = new Date(y, m, 1 - lead);
  let cells = DAYS.map(d => `<div class="h">${d}</div>`).join('');
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    if (i >= 35 && d.getMonth() !== m) break;
    cells += `<div class="d ${d.getMonth() !== m ? 'o' : ''} ${dstr(d) === todayStr() ? 'today' : ''}">${d.getDate()}</div>`;
  }
  return `<h3 class="ph">${MONTHS[m]} ${y}</h3><div class="cg">${cells}</div>`;
}

const NAVI = {
  house: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  pie: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="16" cy="13.5" r="1.2"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
};
const NAV = [[null, 'house', 'начало'], ['records', 'list', 'записи'], ['analysis', 'pie', 'анализ'], ['planned', 'cal', 'планирани'], ['wallets', 'wallet', 'портфейли'], ['cats', 'tag', 'категории'], ['budget', 'target', 'бюджет']];
function mobileDash() {
  const wtile = w => { const b = balance(w); return `<div class="wt m">${ic(w.icon, w.color, 22)}<div class="wn"><small>${esc(w.name)}</small><b class="${b < 0 ? 'exp' : ''}">${fmt(b)}</b></div></div>`; };
  const all = live('wallets'), normals = all.filter(w => !isExcluded(w)), debit = normals.find(w => /дебит|дск/i.test(w.name));
  const main = [...normals.filter(w => w !== debit), ...(debit ? [debit] : [])];
  const extras = [...all.filter(w => w.type === 'savings'), ...all.filter(w => w.type === 'credit')];
  const nn = notifications().length;
  const rows = txSorted().filter(t => t.kind !== 'transfer').slice(0, 80).map(t => txRow(t, false)).join('');
  return `<div class="mshell">
    <header class="glass mhdr">
      <div class="mtop"><div class="total"><small>Обща наличност</small><b>${fmt(totalBalance())}</b></div>
        <div class="hbtns2"><button class="rb ${nn ? '' : 'off'}" data-act="bell" title="Нотификации">🔔${nn ? `<i>${nn}</i>` : ''}</button>${window.FIREBASE_CONFIG ? '<button class="rb" data-act="cloud" id="cloudBtn">🌐<span class="dot"></span></button>' : ''}</div></div>
      <div class="mw">${main.map(wtile).join('')}</div>
      <div class="mw ex2">${extras.map(wtile).join('')}</div>
    </header>
    <section class="glass panel tx"><h3 class="ph">Последни записи</h3><div class="tbox scroll"><table class="t" data-rs="mdash">${THEAD(false)}<tbody>${rows}</tbody></table>${rows ? '' : '<div class="empty">Още няма записи. Натисни „+“.</div>'}</div><button class="fab" data-act="add" title="Нов запис">+</button></section>
    <nav class="glass mnav">${NAV.map(([k, i, n]) => `<button data-act="tab" data-id="${k || ''}" class="${(tab || '') === (k || '') ? 'on' : ''}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${NAVI[i]}</svg><span>${n}</span></button>`).join('')}</nav>
  </div>`;
}
function dashHTML() { return isMobile() ? mobileDash() : desktopDash(); }
function desktopDash() {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth();
  const mFrom = `${y}-${pad(m + 1)}-01`, mTo = `${y}-${pad(m + 1)}-31`;
  const inc = sumKind(mFrom, mTo, 'income'), exp = sumKind(mFrom, mTo, 'expense');
  const data = pieData(mFrom, mTo, anKind), total = data.reduce((s, d) => s + d.value, 0);
  const wtile = w => { const b = balance(w); return `<div class="wt">${ic(w.icon, w.color, 26)}<span>${esc(w.name)}</span><b class="${b < 0 ? 'exp' : ''}">${fmt(b)}</b></div>`; };
  const all = live('wallets'), normals = all.filter(w => !isExcluded(w)), debit = normals.find(w => /дебит|дск/i.test(w.name));
  const extras = [...all.filter(w => w.type === 'savings'), ...all.filter(w => w.type === 'credit')];
  const wt = `<div class="wcol">${normals.filter(w => w !== debit).map(wtile).join('')}</div><div class="wcol">${debit ? wtile(debit) : ''}</div><div class="wcol ex">${extras.map(wtile).join('')}</div>`;
  const nn = notifications().length;
  const cl = data.map(d => `<div class="cl">${ic(d.icon, d.color, 28)}<div class="nm"><div>${esc(d.name)}</div><div class="bar"><i style="width:${d.value / total * 100}%;background:${d.color}"></i></div></div><div class="v"><b class="${anKind === 'expense' ? 'exp' : 'inc'}">${fmt(d.value)}</b>${(d.value / total * 100).toFixed(2)}%</div></div>`).join('');
  const rows = txSorted().filter(t => t.kind !== 'transfer').slice(0, 40).map(t => txRow(t, false)).join('');
  return `<div class="shell">
    <header class="glass hdr">
      <div class="total"><small>Обща наличност</small><b>${fmt(totalBalance())}</b></div>
      <div class="wtiles">${wt}</div>
      <div class="hbtns"><button class="rb ${nn ? '' : 'off'}" data-act="bell" title="Нотификации">🔔${nn ? `<i>${nn}</i>` : ''}</button>${window.FIREBASE_CONFIG ? '<button class="rb" data-act="cloud" id="cloudBtn" title="Синхронизация">🌐<span class="dot"></span></button>' : ''}</div>
    </header>
    <section class="board">
      <div class="glass panel tx"><h3 class="ph">Последни записи</h3><div class="tbox" id="dashbox"><table class="t" data-rs="dash">${THEAD(false)}<tbody>${rows || ''}</tbody></table>${rows ? '' : '<div class="empty">Още няма записи. Натисни „+“.</div>'}</div><button class="fab" data-act="add" title="Нов запис">+</button></div>
      <div class="glass panel an">
        <h3 class="ph">${MONTHS[m]} ${y}</h3><div class="wbox">
        <div class="sum"><div>РАЗХОДИ<b class="exp">${fmt(exp)}</b></div><div>ПРИХОДИ<b class="inc">${fmt(inc)}</b></div><div>ОБЩО<b class="${inc - exp < 0 ? 'exp' : 'inc'}">${fmt(r2(inc - exp))}</b></div></div>
        <select data-act="ankind"><option value="expense" ${anKind === 'expense' ? 'selected' : ''}>Разходи</option><option value="income" ${anKind === 'income' ? 'selected' : ''}>Приходи</option></select>
        <div class="donut">${donutSVG(data, 190, anKind === 'expense' ? 'Разходи' : 'Приходи')}</div>
        <div class="catlist">${cl || '<div class="empty">Няма данни за месеца</div>'}</div>
      </div></div>
      <div class="side"><div class="glass panel cal">${calendarHTML()}</div><div class="glass panel bud">${budgetHTML()}</div></div>
    </section>
    <nav class="glass tabs">${[['records', 'записи'], ['analysis', 'анализ'], ['planned', 'планирани'], ['wallets', 'портфейли'], ['cats', 'категории']].map(([k, n]) => `<button data-act="tab" data-id="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</nav>
  </div>`;
}

/* ---------- прозорци на табовете ---------- */
function recordsWin() {
  let list = txSorted().filter(t => t.date.startsWith(rYear + '-'));
  if (flt.from) list = list.filter(t => t.date >= flt.from);
  if (flt.to) list = list.filter(t => t.date <= flt.to);
  if (flt.cat) list = list.filter(t => t.categoryId === flt.cat);
  if (flt.wallet) list = list.filter(t => t.walletId === flt.wallet || t.toWalletId === flt.wallet);
  const inc = r2(list.filter(t => t.kind === 'income').reduce((s, t) => s + t.amount, 0)), exp = r2(list.filter(t => t.kind === 'expense').reduce((s, t) => s + t.amount, 0));
  const cats = live('categories').slice().sort((a, b) => a.name.localeCompare(b.name, 'bg'));
  return `<h2 class="h2c"><span>Записи</span><span class="yr"><button class="btn ghost" data-act="ryear" data-id="-1">‹</button><b>${rYear}</b><button class="btn ghost" data-act="ryear" data-id="1">›</button></span><span class="mute" style="font-size:13px;font-weight:400;text-align:right">${list.length} записа</span></h2>
    <div class="wbar">
      <label>От дата<input type="date" data-flt="from" value="${flt.from}" min="${rYear}-01-01" max="${rYear}-12-31"></label>
      <label>До дата<input type="date" data-flt="to" value="${flt.to}" min="${rYear}-01-01" max="${rYear}-12-31"></label>
      <label>Категория<select data-flt="cat"><option value="">Всички</option>${cats.map(c => `<option value="${c.id}" ${flt.cat === c.id ? 'selected' : ''}>${esc(c.name)}${c.kind === 'income' ? ' (приход)' : ''}</option>`).join('')}</select></label>
      <label>Портфейл<select data-flt="wallet"><option value="">Всички</option>${live('wallets').map(w => `<option value="${w.id}" ${flt.wallet === w.id ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}</select></label>
      <button class="btn ghost" data-act="clearflt" style="align-self:flex-end">Изчисти</button>
    </div>
    <div class="wsum"><span>Приходи: <b class="inc">${fmt(inc)}</b></span><span>Разходи: <b class="exp">${fmt(exp)}</b></span><span>Общо: <b>${fmt(r2(inc - exp))}</b></span></div>
    <div class="tbox scroll"><table class="t" data-rs="${isMobile() ? 'mwin' : 'win'}">${THEAD(true)}<tbody>${list.map(t => txRow(t, true)).join('')}</tbody></table>${list.length ? '' : '<div class="empty">Няма записи</div>'}</div>`;
}

function analysisWin() {
  const from = `${anYear}-01-01`, to = `${anYear}-12-31`;
  const data = yearData(anYear), total = r2(data.reduce((s, d) => s + d.value, 0));
  const val = d => anUnit === 'pct' ? (total ? (d.value / total * 100).toFixed(1) + '%' : '0%') : fmt(d.value);
  let chart;
  if (anMode === 'pie') {
    chart = `<div class="pieflex"><div class="donut">${donutSVG(data, isMobile() ? 230 : 250, 'Разходи ' + anYear)}</div>
      <div class="list" style="padding:4px 10px">${data.map(d => `<div class="li">${ic(d.icon, d.color, 28)}<div class="nm">${esc(d.name)}</div><b>${val(d)}</b></div>`).join('') || '<div class="empty">Няма разходи за годината</div>'}</div></div>`;
  } else {
    const max = Math.max(1, ...data.map(d => d.value)), bw = 74, H = 280, W = Math.max(640, data.length * bw + 20);
    const bars = data.map((d, i) => { const h = Math.max(3, d.value / max * (H - 70)), x = 14 + i * bw; return `<rect x="${x + 10}" y="${H - 34 - h}" width="${bw - 24}" height="${h}" rx="4" fill="${d.color}"/><text x="${x + bw / 2 - 2}" y="${H - 40 - h}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#1b2a47">${anUnit === 'pct' ? (total ? (d.value / total * 100).toFixed(1) + '%' : '0%') : '€' + Math.round(d.value)}</text><text x="${x + bw / 2 - 2}" y="${H - 16}" text-anchor="middle" font-size="11" fill="#1b2a47">${esc(d.name.length > 11 ? d.name.slice(0, 10) + '…' : d.name)}</text>`; }).join('');
    chart = `<div class="list" style="padding:8px">${data.length ? `<svg width="${W}" height="${H}">${bars}</svg>` : '<div class="empty">Няма разходи за годината</div>'}</div>`;
  }
  return `<h2>Анализ</h2>
    <div class="wbar" style="justify-content:space-between">
      <div style="display:flex;gap:8px;align-items:center"><button class="btn ghost" data-act="year" data-id="-1">‹</button><b style="font-size:18px">${anYear}</b><button class="btn ghost" data-act="year" data-id="1">›</button></div>
      <div class="toggle"><button data-act="anmode" data-id="pie" class="${anMode === 'pie' ? 'on' : ''}">Кръгова</button><button data-act="anmode" data-id="bar" class="${anMode === 'bar' ? 'on' : ''}">Стълбчета</button></div>
      <div class="toggle"><button data-act="anunit" data-id="pct" class="${anUnit === 'pct' ? 'on' : ''}">%</button><button data-act="anunit" data-id="eur" class="${anUnit === 'eur' ? 'on' : ''}">€</button></div>
    </div>
    <div class="wsum"><span>Приходи за годината: <b class="inc">${fmt(yearIncome(anYear))}</b></span><span>Разходи за годината: <b class="exp">${fmt(total)}</b></span></div>${chart}`;
}

function plannedWin() {
  const list = live('planned').slice().sort((a, b) => a.date.localeCompare(b.date));
  const rows = list.map(p => {
    const c = byId('categories', p.categoryId), w = byId('wallets', p.walletId), late = p.date <= todayStr();
    return `<tr><td ${late ? 'class="exp" style="font-weight:700"' : ''}>${fmtDate(p.date)}</td><td><div class="cell">${c ? ic(c.icon, c.color, IS()) : ''}<span class="n">${esc(c ? c.name : '')}</span></div></td><td class="amt exp">−${fmt(p.amount)}</td><td><div class="cell">${w && !isMobile() ? ic(w.icon, w.color, 22) : ''}<span class="n">${esc(w?.name)}</span></div></td><td>${esc(p.note)}</td><td class="dots"><button class="dotbtn" data-act="menu-pl" data-id="${p.id}">⋮</button></td></tr>`;
  }).join('');
  return `<h2>Планирани плащания</h2><div class="tbox scroll"><table class="t" data-rs="${isMobile() ? 'mwin' : 'win'}">${THEAD(true)}<tbody>${rows}</tbody></table>${list.length ? '' : '<div class="empty">Няма планирани плащания. Натисни „+“.</div>'}</div><button class="fab wfab" data-act="addplanned">+</button>`;
}

function walletsWin() {
  const rows = live('wallets').map(w => { const b = balance(w); return `<div class="li">${ic(w.icon, w.color, 40)}<div class="nm"><b>${esc(w.name)}</b><div class="mute small" style="font-size:12px">${w.type === 'credit' ? 'Кредитна карта · лимит ' + fmt(w.limit) + ' · не влиза в общата наличност' : w.type === 'savings' ? 'Спестявания · не влиза в общата наличност' : 'Портфейл'}</div></div><b class="${b < 0 ? 'exp' : ''}">${fmt(b)}</b><button class="dotbtn" data-act="menu-w" data-id="${w.id}">⋮</button></div>`; }).join('');
  return `<h2>Портфейли</h2><div class="list">${rows}</div><button class="fab wfab" data-act="addw">+</button>`;
}

function catsWin() {
  const sec = (kind, title) => `<h4>${title}</h4>` + live('categories').filter(c => c.kind === kind).map(c => `<div class="li">${ic(c.icon, c.color, 36)}<div class="nm">${esc(c.name)}</div><button class="dotbtn" data-act="menu-c" data-id="${c.id}">⋮</button></div>`).join('');
  return `<h2>Категории</h2><div class="list">${sec('income', 'Категории приходи')}${sec('expense', 'Категории разходи')}</div><button class="fab wfab" data-act="addc">+</button>`;
}

function budgetWin() {
  const items = budgetItems(), tot = r2(items.reduce((s, i) => s + i.b.limit, 0)), sp = r2(items.reduce((s, i) => s + i.spent, 0));
  const now = new Date();
  const list = document.createElement('div'); list.innerHTML = budgetHTML();
  const inner = list.querySelector('.wbox'); 
  return `<h2>Бюджет за месеца <span class="mute" style="font-size:13px;font-weight:400">${MONTHS[now.getMonth()]} ${now.getFullYear()}</span></h2>${inner.outerHTML}<button class="fab wfab" data-act="addbud">+</button>`;
}
function winHTML() {
  const body = { records: recordsWin, analysis: analysisWin, planned: plannedWin, wallets: walletsWin, cats: catsWin, budget: budgetWin }[tab]();
  return `<div class="window glass2">${body}</div>`;
}

function render() {
  document.body.classList.toggle('mob', isMobile());
  const keep = document.querySelector('#win .scroll, #win .list');
  const st = keep ? keep.scrollTop : 0;
  $('#app').innerHTML = dashHTML();
  const w = $('#win');
  if (tab) { w.classList.remove('hidden'); w.innerHTML = winHTML(); const k = document.querySelector('#win .scroll, #win .list'); if (k) k.scrollTop = st; }
  else { w.classList.add('hidden'); w.innerHTML = ''; }
  document.querySelectorAll('table.t[data-rs]').forEach(tb => applyCols(tb));
  if (!isMobile()) fitRows();
  renderSync();
  try { if (window.AndroidBridge) window.AndroidBridge.setTotal(fmt(totalBalance())); } catch { }
}
function fitRows() {
  const box = $('#dashbox'); if (!box) return;
  const rows = [...box.querySelectorAll('tbody tr')]; if (!rows.length) return;
  const head = box.querySelector('thead').offsetHeight, rh = rows[0].offsetHeight || 36;
  const n = Math.max(3, Math.floor((box.clientHeight - head) / rh));
  rows.slice(n).forEach(r => r.remove());
}
let wasMobile = isMobile();
window.addEventListener('resize', () => {
  if (isMobile() !== wasMobile) { wasMobile = isMobile(); return render(); }
  document.querySelectorAll('table.t[data-rs]').forEach(tb => applyCols(tb)); if (!isMobile()) fitRows();
});

/* ---------- помощни прозорци ---------- */
function layer(html, id = 'layer') { const l = $('#' + id); l.innerHTML = html; l.classList.remove('hidden'); }
function closeLayer(id = 'layer') { const l = $('#' + id); l.innerHTML = ''; l.classList.add('hidden'); }

function pickList(title, items, cb) {
  layer(`<div class="box sm glass2"><div class="mh"><b>${esc(title)}</b><button data-act="pickcancel">Отказ</button></div><div class="pl">${items.map((it, i) => `<button data-pk="${i}">${it.icon ? ic(it.icon, it.color, 34) : ''}${esc(it.name)}</button>`).join('') || '<div class="empty">Няма възможности</div>'}</div></div>`, 'layer2');
  $('#layer2').onclick = e => { const b = e.target.closest('[data-pk]'); if (b) { closeLayer('layer2'); cb(items[b.dataset.pk]); } };
}
function pickDate(cur, cb) {
  let [y, m] = cur.split('-').map(Number); m -= 1; let sel = cur;
  const draw = () => {
    const lead = (new Date(y, m, 1).getDay() + 6) % 7, start = new Date(y, m, 1 - lead);
    let cells = DAYS.map(d => `<div class="h">${d}</div>`).join('');
    for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); if (i >= 35 && d.getMonth() !== m) break; const s = dstr(d); cells += `<button data-d="${s}" class="${d.getMonth() !== m ? 'o' : ''} ${s === sel ? 'sel' : ''}">${d.getDate()}</button>`; }
    layer(`<div class="box sm glass2"><div class="mh"><button data-pd="-1">‹</button><b>${MONTHS[m]} ${y}</b><button data-pd="1">›</button></div><div class="mini">${cells}</div><div class="mh" style="margin-top:8px"><button data-act="pickcancel">Отказ</button><button data-d="${todayStr()}">Днес</button></div></div>`, 'layer2');
  };
  draw();
  $('#layer2').onclick = e => {
    const n = e.target.closest('[data-pd]'); if (n) { m += +n.dataset.pd; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } return draw(); }
    const b = e.target.closest('[data-d]'); if (b) { closeLayer('layer2'); cb(b.dataset.d); }
  };
}
let menuEl = null;
function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
function openMenu(btn, items) {
  closeMenu();
  const r = btn.getBoundingClientRect(), m = document.createElement('div');
  m.className = 'menu glass2';
  m.innerHTML = items.map((it, i) => `<button data-mi="${i}">${it.label}</button>`).join('');
  document.body.appendChild(m);
  m.style.left = Math.max(8, r.right - m.offsetWidth) + 'px';
  m.style.top = Math.min(innerHeight - m.offsetHeight - 8, r.bottom + 2) + 'px';
  m.onclick = e => { const b = e.target.closest('[data-mi]'); if (b) { closeMenu(); items[b.dataset.mi].fn(); } };
  menuEl = m;
}

/* ---------- прозорец за добавяне (с калкулатор) ---------- */
let M = null; // текущ модел
function evalExpr(expr) {
  let s = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/[+\-*/.]+$/, '');
  if (!s || !/^[0-9+\-*/.]+$/.test(s)) return NaN;
  try { const v = Function('"use strict";return (' + s + ')')(); return isFinite(v) ? r2(v) : NaN; } catch { return NaN; }
}
function openTxModal(opts = {}) {
  const t = opts.tx;
  M = { planned: !!opts.planned, id: t?.id, kind: opts.planned ? 'expense' : (t?.kind || opts.kind || 'expense'), walletId: t?.walletId || null, toWalletId: t?.toWalletId || null, categoryId: t?.categoryId || null, note: t?.note || '', expr: t ? String(t.amount) : '', date: t?.date || todayStr(), err: '' };
  drawTx();
}
function drawTx() {
  const m = M, wBtn = (id, field) => { const w = byId('wallets', id); return `<button class="pick" data-act="pickw" data-f="${field}">${w ? ic(w.icon, w.color, 30) + esc(w.name) : '<span class="ph">Портфейл</span>'}</button>`; };
  const c = byId('categories', m.categoryId);
  const keys = [['+', '7', '8', '9'], ['−', '4', '5', '6'], ['×', '1', '2', '3'], ['÷', '0', '.', '=']].map(r => r.map(k => `<button data-k="${k}" class="${'+−×÷='.includes(k) ? 'op' : ''}">${k}</button>`).join('')).join('');
  const labels = m.kind === 'transfer' ? ['От', 'Към'] : ['Портфейл', 'Категория'];
  layer(`<div class="box glass2">
    <div class="mh"><button data-act="txcancel">✕ Отказ</button><button data-act="txsave">✓ Запази</button></div>
    ${m.planned ? '<div class="seg"><button class="on">Планирано плащане (разход)</button></div>' : `<div class="seg">${[['income', 'Приход'], ['expense', 'Разход'], ['transfer', 'Трансфер']].map(([k, n]) => `<button data-act="txkind" data-id="${k}" class="${m.kind === k ? 'on' : ''}">${m.kind === k ? '✔ ' : ''}${n}</button>`).join('')}</div>`}
    <div class="pr"><div>${labels[0]}${wBtn(m.walletId, 'walletId')}</div><div>${labels[1]}${m.kind === 'transfer' ? wBtn(m.toWalletId, 'toWalletId') : `<button class="pick" data-act="pickc">${c ? ic(c.icon, c.color, 30) + esc(c.name) : '<span class="ph">Категория</span>'}</button>`}</div></div>
    <textarea class="notes" data-note placeholder="Забележка">${esc(m.note)}</textarea>
    <div class="disp"><b>${esc(m.expr || '0')}</b><button data-k="⌫">⌫</button></div>
    <div class="keys">${keys}</div>
    <div class="err">${esc(m.err)}</div>
    <div class="dt"><button data-act="pickdate">${fmtDateFull(m.date)}</button><span></span></div></div>`);
}
function saveTx() {
  const m = M, amt = evalExpr(m.expr);
  const fail = s => { m.err = s; drawTx(); };
  if (!(amt > 0)) return fail('Въведи сума над 0.');
  if (m.kind === 'transfer') { if (!m.walletId || !m.toWalletId) return fail('Избери портфейлите.'); if (m.walletId === m.toWalletId) return fail('Избери два различни портфейла.'); }
  else { if (!m.walletId) return fail('Избери портфейл.'); if (!m.categoryId) return fail('Избери категория.'); }
  const o = { id: m.id || uid(), kind: m.kind, date: m.date, amount: amt, walletId: m.walletId, note: m.note.trim() };
  if (m.kind === 'transfer') o.toWalletId = m.toWalletId; else o.categoryId = m.categoryId;
  if (m.planned) { set('planned', o); changed(); M = null; return closeLayer(); }
  if (commit(() => set('transactions', o))) { M = null; closeLayer(); }
}
function keyPress(k) {
  let e = M.expr; const last = e.slice(-1), isOp = x => '+−×÷'.includes(x);
  if (k === '⌫') e = e.slice(0, -1);
  else if (k === '=') { const v = evalExpr(e); if (!isNaN(v)) e = String(v); }
  else if (isOp(k)) { if (!e) return; e = isOp(last) ? e.slice(0, -1) + k : e + k; }
  else if (k === '.') { const cur = e.split(/[+−×÷]/).pop(); if (cur.includes('.')) return; e += cur ? '.' : '0.'; }
  else e += k;
  M.expr = e; M.err = ''; drawTx();
}

/* ---------- редакция на категории и портфейли ---------- */
let E = null;
function openEdit(coll, o) {
  const isW = coll === 'wallets';
  E = o ? { ...o, coll, isNew: false } : { coll, isNew: true, id: uid(), name: '', icon: isW ? 'wallet' : 'star', color: COLORS[7], type: 'normal', limit: 1000, kind: 'expense' };
  drawEdit();
}
function drawEdit() {
  const e = E, isW = e.coll === 'wallets';
  layer(`<div class="box glass2"><div class="mh"><button data-act="edcancel">✕ Отказ</button><button data-act="edsave">✓ Запази</button></div>
    <b>${isW ? 'Портфейл' : 'Категория'}</b>
    <input class="fld" data-ed="name" style="width:100%;margin:6px 0" placeholder="Име" value="${esc(e.name)}">
    ${e.isNew && !isW ? `<select class="fld" data-ed="kind" style="width:100%;margin-bottom:6px"><option value="expense" ${e.kind === 'expense' ? 'selected' : ''}>Категория за разходи</option><option value="income" ${e.kind === 'income' ? 'selected' : ''}>Категория за приходи</option></select>` : ''}
    ${e.isNew && isW ? `<select class="fld" data-ed="type" style="width:100%;margin-bottom:6px"><option value="normal" ${e.type === 'normal' ? 'selected' : ''}>Обикновен портфейл</option><option value="credit" ${e.type === 'credit' ? 'selected' : ''}>Кредитна карта</option><option value="savings" ${e.type === 'savings' ? 'selected' : ''}>Спестявания (без лимит, не влиза в общата наличност)</option></select>` : ''}
    ${isW && e.type === 'savings' ? `<label class="mute" style="font-size:12px">Начално салдо (€) – важи за записите от 1.1.2027</label><input class="fld" data-ed="start" inputmode="decimal" style="width:100%;margin-bottom:6px" value="${e.start || ''}">` : ''}
    ${isW && e.type === 'credit' ? `<label class="mute" style="font-size:12px">Лимит (€)</label><input class="fld" data-ed="limit" style="width:100%;margin-bottom:6px" value="${e.limit}">` : ''}
    <div class="mute" style="font-size:12px">Иконка</div><div class="igrid">${Object.keys(window.ICONS).map(k => `<button data-act="edicon" data-id="${k}" class="${e.icon === k ? 'on' : ''}">${ic(k, e.color, 34)}</button>`).join('')}</div>
    <div class="mute" style="font-size:12px">Цвят</div><div class="sw">${COLORS.map(c => `<button data-act="edcolor" data-id="${c}" class="${e.color === c ? 'on' : ''}" style="background:${c}"></button>`).join('')}</div>
    <div class="err">${esc(e.err || '')}</div></div>`);
}
function saveEdit() {
  const e = E; if (!e.name.trim()) { e.err = 'Въведи име.'; return drawEdit(); }
  const isW = e.coll === 'wallets', { coll, isNew, err, ...o } = e; o.name = o.name.trim();
  if (isW) { o.limit = o.type === 'credit' ? (parseFloat(String(o.limit).replace(',', '.')) || 0) : 0; o.start = parseFloat(String(o.start).replace(',', '.')) || 0; }
  if (commit(() => set(coll, o))) { E = null; closeLayer(); }
}
function deleteItem(coll, id) {
  const isW = coll === 'wallets', o = byId(coll, id);
  const dropBud = () => { if (!isW) live('budgets').filter(b => b.categoryId === id).forEach(b => del('budgets', b.id)); };
  const used = live('transactions').filter(t => isW ? (t.walletId === id || t.toWalletId === id) : t.categoryId === id);
  const usedP = live('planned').filter(p => isW ? p.walletId === id : p.categoryId === id);
  if (!used.length && !usedP.length) { if (confirm(`Да изтрия ли „${o.name}“?`)) commit(() => { del(coll, id); dropBud(); }); return; }
  const targets = live(coll).filter(x => x.id !== id && (isW || x.kind === o.kind));
  pickList(`Към коя ${isW ? 'портфейл' : 'категория'} да прехвърля ${used.length + usedP.length} записа?`, targets, tg => {
    commit(() => {
      for (const t of used) {
        const n = { ...t };
        if (isW) { if (n.walletId === id) n.walletId = tg.id; if (n.toWalletId === id) n.toWalletId = tg.id; } else n.categoryId = tg.id;
        if (n.kind === 'transfer' && n.walletId === n.toWalletId) del('transactions', n.id); else set('transactions', n);
      }
      for (const p of usedP) set('planned', { ...p, [isW ? 'walletId' : 'categoryId']: tg.id });
      del(coll, id); dropBud();
    });
  });
}

/* ---------- планирани: плащане и известия ---------- */
function markPaid(id) {
  const p = byId('planned', id); if (!p || p.deleted) return;
  commit(() => { set('transactions', { id: uid(), kind: 'expense', date: todayStr(), amount: p.amount, categoryId: p.categoryId, walletId: p.walletId, note: p.note || '' }); del('planned', id); });
}
function showToast() {
  const n = notifications().length; if (!n) return;
  const el = $('#toast'); el.className = 'glass2';
  el.innerHTML = `<b>🔔 Нотификации</b>Имаш ${n} ${n === 1 ? 'нотификация' : 'нотификации'}. Натисни, за да ги видиш.`;
  el.onclick = () => { el.className = 'hidden'; openNotifs(); };
  setTimeout(() => { el.className = 'hidden'; }, 12000);
}

/* ---------- синхронизация (Firebase) ---------- */
let fb = null, unsub = null, pushTimer = null, remoteStr = '', syncStatus = 'local';
function canon() {
  const s = {};
  for (const c of COLL) s[c] = state[c].slice().sort((a, b) => a.id < b.id ? -1 : 1);
  return JSON.stringify(s, (k, v) => (v && typeof v === 'object' && !Array.isArray(v)) ? Object.fromEntries(Object.keys(v).sort().map(x => [x, v[x]])) : v);
}
function mergeRemote(r) {
  const before = canon();
  for (const c of COLL) {
    const local = new Map(state[c].map(x => [x.id, x]));
    for (const it of (r[c] || [])) { const l = local.get(it.id); if (!l || (it.updatedAt || 0) > (l.updatedAt || 0)) local.set(it.id, it); }
    state[c] = [...local.values()];
  }
  return canon() !== before;
}
function renderSync() {
  const d = document.querySelector('#cloudBtn .dot'); if (d) d.className = 'dot ' + (syncStatus === 'ok' || syncStatus === 'syncing' ? 'ok' : 'bad');
}
function setSync(s) { syncStatus = s; renderSync(); }
function pushSoon() {
  clearTimeout(pushTimer);
  if (!fb || !fb.user || state.isSeed) return;
  pushTimer = setTimeout(async () => {
    const s = canon(); if (s === remoteStr) return setSync('ok');
    try { await fb.setDoc(fb.ref, { state: s, t: Date.now() }); remoteStr = s; setSync('ok'); } catch { setSync('error'); }
  }, 500);
}
async function initSync() {
  const cfg = window.FIREBASE_CONFIG;
  if (!cfg || !cfg.apiKey) return setSync('local');
  try {
    const base = 'https://www.gstatic.com/firebasejs/10.12.2/';
    const [A, Au, F] = await Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')]);
    const app = A.initializeApp(cfg), auth = Au.getAuth(app), db = F.getFirestore(app);
    fb = { auth, db, setDoc: F.setDoc, user: null, Au };
    Au.onAuthStateChanged(auth, user => {
      fb.user = user; if (unsub) { unsub(); unsub = null; }
      if (!user) return setSync('login');
      setSync('syncing'); fb.ref = F.doc(db, 'users', user.uid);
      unsub = F.onSnapshot(fb.ref, snap => {
        if (snap.exists()) {
          remoteStr = snap.data().state;
          try {
            const r = JSON.parse(remoteStr);
            if (state.isSeed) { for (const c of COLL) state[c] = r[c] || []; delete state.isSeed; persist(); render(); }
            else if (mergeRemote(r)) { persist(); render(); }
          } catch { }
        }
        setSync('ok'); pushSoon();
      }, () => setSync('error'));
    });
  } catch { setSync('error'); }
}
function accountModal() {
  let body;
  if (!window.FIREBASE_CONFIG) body = '<p class="mute">Синхронизацията още не е настроена (виж README.md). Данните са само на този компютър.</p>';
  else if (fb && fb.user) body = `<p>Влязъл си като <b>${esc(fb.user.email)}</b></p><button class="btn danger" data-act="logout">Изход</button>`;
  else body = `<input class="fld" id="aem" type="email" placeholder="Имейл" style="width:100%;margin:4px 0"><input class="fld" id="apw" type="password" placeholder="Парола" style="width:100%;margin:4px 0"><div style="display:flex;gap:8px;margin-top:6px"><button class="btn" data-act="login">Вход</button><button class="btn ghost" data-act="register">Регистрация</button></div><div id="aerr" class="err"></div>`;
  layer(`<div class="box sm glass2"><div class="mh"><b>Синхронизация</b><button data-act="pickcancel2">Затвори</button></div>${body}</div>`);
}
async function authAction(kind) {
  const em = $('#aem').value.trim(), pw = $('#apw').value, err = $('#aerr'); err.textContent = '';
  try { if (kind === 'login') await fb.Au.signInWithEmailAndPassword(fb.auth, em, pw); else await fb.Au.createUserWithEmailAndPassword(fb.auth, em, pw); closeLayer(); }
  catch (e) { const m = { 'auth/invalid-credential': 'Грешен имейл или парола.', 'auth/email-already-in-use': 'Този имейл вече е регистриран.', 'auth/weak-password': 'Паролата е твърде къса (мин. 6 знака).', 'auth/invalid-email': 'Невалиден имейл.' }; err.textContent = m[e.code] || 'Грешка: ' + (e.code || e.message); }
}

/* ---------- събития ---------- */
document.addEventListener('click', e => {
  if (menuEl && !e.target.closest('.menu')) closeMenu();
  const b = e.target.closest('[data-act],[data-k]'); if (!b) return;
  if (b.dataset.k) return M && keyPress(b.dataset.k);
  const id = b.dataset.id;
  switch (b.dataset.act) {
    case 'tab': tab = (isMobile() ? (id || null) : (tab === id ? null : id)); closeMenu(); return render();
    case 'add': return openTxModal();
    case 'addplanned': return openTxModal({ planned: true });
    case 'bell': return openNotifs();
    case 'addbud': return pickList('Категория за бюджет', live('categories').filter(c => c.kind === 'expense' && !budgetItems().some(i => i.c.id === c.id)).sort((a, b) => a.name.localeCompare(b.name, 'bg')), c => { BD = { id: uid(), month: curYM(), categoryId: c.id, limit: '', err: '' }; drawBudget(); });
    case 'menu-b': { const b = byId('budgets', id); return openMenu(b, [{ label: '✎ Редакция', fn: () => { BD = { id: b.id, month: b.month, categoryId: b.categoryId, limit: String(b.limit), err: '' }; drawBudget(); } }, { label: '🗑 Изтриване', fn: () => { if (confirm('Да изтрия ли бюджета?')) { del('budgets', id); changed(); } } }]); }
    case 'bdcancel': BD = null; return closeLayer();
    case 'bdsave': return saveBudget();
    case 'cloud': return accountModal();
    case 'txcancel': M = null; return closeLayer();
    case 'txsave': return saveTx();
    case 'txkind': M.kind = id; M.categoryId = null; M.err = ''; return drawTx();
    case 'pickw': { const f = b.dataset.f; return pickList(f === 'toWalletId' ? 'Към портфейл' : (M.kind === 'transfer' ? 'От портфейл' : 'Портфейл'), live('wallets'), w => { M[f] = w.id; drawTx(); }); }
    case 'pickc': return pickList('Категория', live('categories').filter(c => c.kind === M.kind), c => { M.categoryId = c.id; drawTx(); });
    case 'pickdate': return pickDate(M.date, d => { M.date = d; drawTx(); });
    case 'pickcancel': return closeLayer('layer2');
    case 'pickcancel2': return closeLayer();
    case 'menu-tx': { const t = byId('transactions', id); return openMenu(b, [{ label: '✎ Редакция', fn: () => openTxModal({ tx: t }) }, { label: '🗑 Изтриване', fn: () => { if (confirm('Да изтрия ли записа?')) commit(() => del('transactions', id)); } }]); }
    case 'menu-pl': { const p = byId('planned', id); return openMenu(b, [{ label: '✔ Платено', fn: () => markPaid(id) }, { label: '✎ Редакция', fn: () => openTxModal({ tx: p, planned: true }) }, { label: '🗑 Изтриване', fn: () => { if (confirm('Да изтрия ли планираното плащане?')) { del('planned', id); changed(); } } }]); }
    case 'menu-w': return openMenu(b, [{ label: '✎ Редакция', fn: () => openEdit('wallets', byId('wallets', id)) }, { label: '🗑 Изтриване', fn: () => deleteItem('wallets', id) }]);
    case 'menu-c': return openMenu(b, [{ label: '✎ Редакция', fn: () => openEdit('categories', byId('categories', id)) }, { label: '🗑 Изтриване', fn: () => deleteItem('categories', id) }]);
    case 'addw': return openEdit('wallets');
    case 'addc': return openEdit('categories');
    case 'edcancel': E = null; return closeLayer();
    case 'edsave': return saveEdit();
    case 'edicon': E.icon = id; return drawEdit();
    case 'edcolor': E.color = id; return drawEdit();
    case 'clearflt': flt = { from: '', to: '', cat: '', wallet: '' }; return render();
    case 'year': anYear += +id; return render();
    case 'ryear': rYear += +id; flt.from = ''; flt.to = ''; return render();
    case 'anmode': anMode = id; return render();
    case 'anunit': anUnit = id; return render();
    case 'login': return authAction('login');
    case 'register': return authAction('register');
    case 'logout': fb.Au.signOut(fb.auth); return closeLayer();
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.act === 'ankind') { anKind = t.value; return render(); }
  if (t.dataset.flt) { flt[t.dataset.flt] = t.value; return render(); }
  if (t.dataset.ed) { E[t.dataset.ed] = t.value; if (['type', 'kind'].includes(t.dataset.ed)) drawEdit(); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.note !== undefined && M) M.note = t.value;
  if (t.dataset.ed === 'name' && E) E.name = t.value;
  if (t.dataset.ed === 'limit' && E) E.limit = t.value;
  if (t.dataset.ed === 'start' && E) E.start = t.value;
  if (t.dataset.bd !== undefined && BD) BD.limit = t.value;
});
document.addEventListener('keydown', e => {
  if (BD && e.key === 'Enter' && e.target.matches('[data-bd]')) { e.preventDefault(); return saveBudget(); }
  if (!M || $('#layer').classList.contains('hidden') || !$('#layer2').classList.contains('hidden')) return;
  if (e.target.matches('textarea,input')) return;
  const map = { '*': '×', '/': '÷', '-': '−' };
  if (/^[0-9.+]$/.test(e.key) || map[e.key]) { e.preventDefault(); keyPress(map[e.key] || e.key); }
  else if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); keyPress('='); }
  else if (e.key === 'Backspace') { e.preventDefault(); keyPress('⌫'); }
});
window.addEventListener('online', pushSoon);

/* ---------- старт ---------- */
(async function start() {
  importLedger();
  importLedger2026();
  if (matchMedia('(display-mode: standalone)').matches && !localStorage.getItem('mm_sized')) {
    try { window.resizeTo(1280 + outerWidth - innerWidth, 720 + outerHeight - innerHeight); } catch { }
    localStorage.setItem('mm_sized', '1');
  }
  render();
  if ('serviceWorker' in navigator) { try { await navigator.serviceWorker.register('sw.js'); } catch { } }
  showToast();
  initSync();
  const q = new URLSearchParams(location.search).get('add');          // пряк път от иконата на телефона
  if (q === 'expense' || q === 'income') { openTxModal({ kind: q }); try { history.replaceState(null, '', location.pathname); } catch { } }
})();

window.__mm = { get state() { return state; }, notifications, budgetItems, balance, totalBalance, commit, set, del, canon, mergeRemote, evalExpr, openTxModal, markPaid };
