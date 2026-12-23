'use strict';
// Τα κλειδιά αυτά είναι δημόσια από σχεδιασμό. Τα δεδομένα προστατεύονται στη βάση:
// κάθε γραμμή τη διαβάζει και την αλλάζει μόνο ο λογαριασμός που την έγραψε.
const SUPABASE_URL = 'https://qhsauhjivgozpavufiak.supabase.co';
const SUPABASE_KEY = 'sb_publishable_Aove7h6ba35_Cyy2xgXZ3w_5KSdZJKF';
const DEMO = !!window.PERIOUSIA_DEMO || new URLSearchParams(location.search).has('demo');

const KINDS = { // τα ονόματα είναι κλειδιά μετάφρασης, βλ. lang.js
  etf: 'ETF', stock: 'Μετοχές', crypto: 'Κρυπτό', cash: 'Μετρητά' };
const DIVIDENDS = 'Τόκοι και μερίσματα';
const CATS = { // έτσι γράφονται στη βάση, σε κάθε γλώσσα. Μεταφράζονται μόνο στην οθόνη
 
  expense: ['Σούπερ μάρκετ', 'Σπίτι', 'Λογαριασμοί', 'Μετακινήσεις', 'Φαγητό έξω', 'Υγεία', 'Ψώνια', 'Διασκέδαση', 'Συνδρομές', 'Άλλο'],
  income: ['Μισθός', 'Ενοίκιο', DIVIDENDS, 'Πώληση', 'Δώρο', 'Άλλο'],
};
const TABLES = ['wealth_platforms', 'wealth_assets', 'wealth_trades', 'wealth_entries', 'wealth_transfers', 'wealth_snapshots'];

// ---------- Βοηθητικά ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n, o) => Number(n).toLocaleString(LOCALE(), o);
const eur = n => num(Math.abs(n) < .005 ? 0 : n, { style: 'currency', currency: 'EUR' });
const signed = n => (n >= .005 ? '+' : '') + eur(n);
const pct = n => (n > 0 ? '+' : '') + num(n, { maximumFractionDigits: 1 }) + '%';
const pct2 = n => (n > 0 ? '+' : '') + num(n, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
const qtyF = n => num(n, { maximumFractionDigits: 8 });
const tone = n => n >= .005 ? 'up' : n <= -.005 ? 'down' : 'soft';
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const thisMonth = () => today().slice(0, 7);
const addMonth = (m, k) => { const [y, mo] = m.split('-').map(Number); const i = y * 12 + mo - 1 + k; return `${Math.floor(i / 12)}-${pad(i % 12 + 1)}`; };
const monthName = (m, o = { month: 'long', year: 'numeric' }) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleDateString(LOCALE(), o); };
const shortMonth = m => lang === 'el' ? ['Ιαν', 'Φεβ', 'Μαρ', 'Απρ', 'Μάι', 'Ιούν', 'Ιούλ', 'Αύγ', 'Σεπ', 'Οκτ', 'Νοέ', 'Δεκ'][Number(m.slice(5)) - 1] : monthName(m, { month: 'short' }).replace('.', '');
// Μήνας μέσα σε πρόταση: «τον Νοέμβριο», «November», «novembre»
const ton = m => lang === 'el' ? 'τον ' + ['Ιανουάριο', 'Φεβρουάριο', 'Μάρτιο', 'Απρίλιο', 'Μάιο', 'Ιούνιο', 'Ιούλιο', 'Αύγουστο', 'Σεπτέμβριο', 'Οκτώβριο', 'Νοέμβριο', 'Δεκέμβριο'][Number(m.slice(5)) - 1] : monthName(m, { month: 'long' });
const when = t => new Date(t).toLocaleString(LOCALE(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const dayName = d => { const [y, m, x] = d.split('-').map(Number); return new Date(y, m - 1, x).toLocaleDateString(LOCALE(), { day: 'numeric', month: 'short', year: 'numeric' }); };
const inputNum = n => n == null ? '' : lang === 'en' ? String(n) : String(n).replace('.', ',');
const zero = () => num(0, { minimumFractionDigits: 2 });

// Δέχεται 1.234,56 και 1234.56. Σε ποσά, το «1.000» είναι χίλια (στα αγγλικά το «1,000»). Σε ποσότητες είναι 1.
function parseNum(text, money) {
  let s = String(text).replace(/[\s€]/g, '');
  const comma = s.lastIndexOf(','), dot = s.lastIndexOf('.');
  if (comma >= 0 && dot >= 0) s = comma > dot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (money && lang === 'en' && /^-?\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, '');
  else if (comma >= 0) s = s.replace(',', '.');
  else if (money && lang !== 'en' && /^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
}

const ICONS = {
  home: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  invest: '<path d="M3 17l6-6 4 4 8-9M15 6h6v6"/>',
  money: '<path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/>',
  places: '<path d="M3 10l9-6 9 6M5 10v8M12 10v8M19 10v8M3 21h18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  prev: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>',
};
const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;

// ---------- Δεδομένα ----------
// Σύνδεσμος από email: το διαβάζουμε πριν το σβήσει το supabase-js από τη διεύθυνση
let recovering = /type=recovery/.test(location.hash), badLink = /error_code=/.test(location.hash);
const sb = DEMO ? null : supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: 'periousia-auth' } });
const S = Object.fromEntries(TABLES.map(t => [t, []]));
const ok = ({ data, error }) => { if (error) throw error; return data; };
const keyOf = t => t === 'wealth_snapshots' ? 'month' : 'id';

// Στη δοκιμή κάνει ό,τι κάνουν στη βάση τα wealth_move_cash και wealth_move_transfer
function demoCash(t, row, sign) {
  if (t === 'wealth_transfers' && row) {
    for (const p of S.wealth_platforms) p.cash = Number(p.cash) + sign * Number(row.amount) * ((p.id === row.to_id) - (p.id === row.from_id));
    return;
  }
  const plus = t === 'wealth_entries' ? row?.kind === 'income' : row?.side === 'sell', n = Number(row?.amount ?? row?.total);
  if (!row || !(t === 'wealth_entries' ? row.platform_id : t === 'wealth_trades' && row.moves_cash)) return;
  const p = S.wealth_platforms.find(x => x.id === row.platform_id);
  if (p) p.cash = Number(p.cash) + sign * (plus ? n : -n);
}
const store = DEMO ? {
  async all() {},
  async save(t, row) {
    const old = S[t].find(r => r[keyOf(t)] === row[keyOf(t)]), now = { ...old, ...row, [keyOf(t)]: row[keyOf(t)] || crypto.randomUUID() };
    demoCash(t, old, -1); demoCash(t, now, 1);
    return now;
  },
  async remove(t, key) { demoCash(t, S[t].find(r => r[keyOf(t)] === key), -1); },
  async platforms() { return S.wealth_platforms; },
  async prices(symbols) {
    const day = { 'VWCE.DE': .85, 'BTC-EUR': 2.8, AAPL: -.6 }, list = S.wealth_assets.filter(a => symbols.includes(a.symbol)), at = Date.now() / 1000;
    return { prices: Object.fromEntries(list.map(a => [a.symbol, a.price])), quotes: Object.fromEntries(list.map(a => [a.symbol, { change: day[a.symbol] || 0, at }])), failed: [] };
  },
  async search(q) {
    return [{ symbol: 'VWCE.DE', name: 'Vanguard FTSE All-World', exchange: 'XETRA', kind: 'etf' }, { symbol: 'BTC-EUR', name: 'Bitcoin EUR', exchange: 'CCC', kind: 'crypto' }, { symbol: 'AAPL', name: 'Apple Inc.', exchange: 'NASDAQ', kind: 'stock' }]
      .filter(x => (x.name + x.symbol).toLowerCase().includes(q.toLowerCase()));
  },
} : {
  async all() {
    await Promise.all(TABLES.map(async t => {
      const rows = [];
      for (;;) { // το Supabase δίνει έως 1000 γραμμές τη φορά
        const part = ok(await sb.from(t).select('*').order(keyOf(t)).range(rows.length, rows.length + 999));
        rows.push(...part);
        if (part.length < 1000) break;
      }
      S[t] = rows;
    }));
  },
  async save(t, row) {
    if (t === 'wealth_snapshots') return ok(await sb.from(t).upsert(row, { onConflict: 'user_id,month' }).select().single());
    const { id, user_id, created_at, ...rest } = row;
    return ok(await (id ? sb.from(t).update(rest).eq('id', id) : sb.from(t).insert(rest)).select().single());
  },
  async remove(t, key) { ok(await sb.from(t).delete().eq(keyOf(t), key)); },
  async platforms() { return ok(await sb.from('wealth_platforms').select('*')); },
  async prices(symbols) { return ok(await sb.functions.invoke('prices', { body: { symbols } })); },
  async search(q) { return ok(await sb.functions.invoke('prices', { body: { search: q } })).results; },
};

async function save(t, row) {
  const saved = await store.save(t, row), k = keyOf(t);
  const i = S[t].findIndex(r => r[k] === saved[k]);
  if (i < 0) S[t].push(saved); else S[t][i] = saved;
  return saved;
}
async function remove(t, key) { await store.remove(t, key); S[t] = S[t].filter(r => r[keyOf(t)] !== key); }
// Τα υπόλοιπα τα αλλάζει η βάση, στην ίδια εγγραφή με την κίνηση. Εδώ τα ξαναδιαβάζουμε.
async function syncCash() {
  try { S.wealth_platforms = await store.platforms(); }
  catch (e) { console.error(e); toast(T`Η κίνηση γράφτηκε, αλλά δεν διαβάστηκαν τα νέα υπόλοιπα. Κλείσε και ξανάνοιξε την εφαρμογή.`); }
}

// ---------- Υπολογισμοί ----------
// Θέσεις ανά πλατφόρμα και προϊόν, με μέσο κόστος. Επιστρέφει null αν κάπου πουλιούνται περισσότερα από όσα υπάρχουν.
function positions(trades = S.wealth_trades) {
  const map = new Map();
  const sorted = [...trades].sort((a, b) => a.day.localeCompare(b.day) || (a.side === b.side ? 0 : a.side === 'buy' ? -1 : 1));
  for (const t of sorted) {
    const k = t.platform_id + '|' + t.asset_id;
    const p = map.get(k) || { platform_id: t.platform_id, asset_id: t.asset_id, qty: 0, cost: 0 };
    map.set(k, p);
    const q = Number(t.qty), total = Number(t.total);
    if (t.side === 'buy') { p.qty += q; p.cost += total; continue; }
    if (q > p.qty * (1 + 1e-9)) return null;
    p.cost -= p.cost * Math.min(1, q / p.qty);
    p.qty -= q;
    if (p.qty < 1e-9) { p.qty = 0; p.cost = 0; }
  }
  return [...map.values()].filter(p => p.qty > 0).map(p => {
    const asset = S.wealth_assets.find(a => a.id === p.asset_id);
    const priced = asset.price != null;
    return { ...p, asset, priced, value: priced ? p.qty * Number(asset.price) : p.cost };
  });
}
function summary() {
  const pos = positions() || [];
  const parts = { etf: 0, stock: 0, crypto: 0, cash: 0 };
  for (const p of pos) parts[p.asset.kind] += p.value;
  for (const p of S.wealth_platforms) parts.cash += Number(p.cash);
  const value = pos.reduce((s, p) => s + p.value, 0), cost = pos.reduce((s, p) => s + p.cost, 0);
  // όσα μπήκαν σε επενδύσεις μείον όσα βγήκαν. Αξία μείον αυτά = απόδοση από την αρχή, μαζί με όσα πουλήθηκαν
  const flow = S.wealth_trades.reduce((s, t) => s + (t.side === 'buy' ? 1 : -1) * Number(t.total), 0);
  return { pos, parts, value, cost, total: value + parts.cash, gain: value - flow };
}
// Τόκοι ενός χρόνου. Κάθε επιτόκιο μετράει μόνο για το κομμάτι του υπολοίπου που πέφτει στο κλιμάκιό του.
const TAX = .15; // φόρος τόκων στην Ελλάδα
function interest(cash, tiers) {
  let from = 0, gross = 0;
  for (const t of tiers || []) {
    const to = t.upto ?? Infinity;
    gross += Math.max(0, Math.min(cash, to) - from) * t.rate / 100;
    from = to;
  }
  return { gross, net: gross * (1 - TAX) };
}
const months = () => S.wealth_snapshots.map(s => ({ ...s, m: s.month.slice(0, 7), total: Number(s.total) })).sort((a, b) => a.m.localeCompare(b.m));

// Χωρίζει την αλλαγή ανάμεσα σε δύο μήνες: τι κέρδισαν οι επενδύσεις (και οι τόκοι) και τι έβαλες ή ξόδεψες εσύ.
function split(now, before) {
  if (now?.gain == null || before?.gain == null) return null;
  const extra = S.wealth_entries.filter(e => e.platform_id && e.kind === 'income' && e.category === DIVIDENDS && e.day.slice(0, 7) > before.m && e.day.slice(0, 7) <= now.m).reduce((s, e) => s + Number(e.amount), 0);
  const earned = Number(now.gain) - Number(before.gain) + extra;
  return { earned, added: now.total - before.total - earned };
}

// Κοιτάει μέσα στα ETF (funds.js) και μαζεύει χώρες και εταιρείες από όλα μαζί.
function lookThrough(pos) {
  const countries = {}, companies = {}, dates = new Set();
  let total = 0;
  const add = (o, k, v) => { o[k] = (o[k] || 0) + v; };
  for (const { asset, value } of pos) {
    if (asset.kind !== 'etf' && asset.kind !== 'stock') continue;
    total += value;
    const [root, suffix = ''] = (asset.symbol || '').split('.');
    if (asset.kind === 'stock') {
      add(countries, asset.symbol ? EXCHANGE_COUNTRY[suffix] || 'unknown' : 'unknown', value);
      add(companies, COMPANY[asset.symbol] || asset.name, value);
      continue;
    }
    const f = FUNDS[FUND_ALIAS[root] || root];
    if (!f) { add(countries, 'unknown', value); continue; }
    dates.add(f.date);
    let rest = 100;
    for (const [c, w] of Object.entries(f.countries)) { add(countries, c, value * w / 100); rest -= w; }
    if (rest > .05) add(countries, 'other', value * rest / 100);
    for (const [c, w] of Object.entries(f.top)) add(companies, c, value * w / 100);
  }
  const list = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
  return { total, countries: list(countries), companies: list(companies), date: [...dates].sort()[0] };
}

// Κρατά την αξία του τρέχοντα μήνα. Κάθε βράδυ κάνει το ίδιο και η βάση (wealth_close_month), ώστε ο μήνας να κλείνει και με κλειστή εφαρμογή.
async function snapshot() {
  const { total, parts, gain } = summary(), month = thisMonth() + '-01';
  const old = S.wealth_snapshots.find(s => s.month === month);
  if (!old && !total) return;
  if (old && old.gain != null && Math.abs(Number(old.total) - total) < .005 && Math.abs(Number(old.gain) - gain) < .005) return;
  await save('wealth_snapshots', { month, total: +total.toFixed(2), gain: +gain.toFixed(2), parts, manual: false, updated_at: new Date().toISOString() });
}

// Τιμές: στο άνοιγμα, μετά από κάθε αγορά, με το κουμπί, και κάθε λεπτό όσο η εφαρμογή φαίνεται στην οθόνη.
const EVERY = 60000;
let refreshing = false, again = false, checkedAt = 0;
const quotes = {}; // σύμβολο -> { change: % ημέρας, at: ώρα τιμής σε δευτερόλεπτα }
async function refreshPrices(mode) { // mode: 'loud' από το κουμπί, 'auto' από το ρολόι
  if (refreshing) { if (mode !== 'auto') again = true; return; }
  const held = new Set((positions() || []).map(p => p.asset_id));
  const assets = S.wealth_assets.filter(a => a.symbol && held.has(a.id));
  if (!assets.length) { await snapshot(); render(); if (mode === 'loud') toast(T`Δεν υπάρχουν τιμές για ενημέρωση.`); return; }
  refreshing = true; if (mode !== 'auto') render();
  try {
    const res = await store.prices(assets.map(a => a.symbol)), { prices, failed } = res;
    if (!ready) return; // έγινε αποσύνδεση στο μεταξύ
    const at = new Date().toISOString();
    Object.assign(quotes, res.quotes);
    await Promise.all(assets.filter(a => prices[a.symbol] > 0 && prices[a.symbol] !== Number(a.price)).map(a => save('wealth_assets', { ...a, price: prices[a.symbol], price_at: at })));
    if (failed.length < assets.length) checkedAt = Date.now();
    await snapshot();
    if (mode !== 'auto') {
      if (failed.length) toast(T`Δεν βρέθηκε νέα τιμή για: ${failed.join(', ')}. Κράτησα την προηγούμενη.`);
      else if (mode === 'loud') toast(T`Οι τιμές ενημερώθηκαν.`);
    }
  } catch (e) { console.error(e); if (mode !== 'auto') toast(T`Δεν ήρθαν νέες τιμές. Βλέπεις τις τελευταίες που είχαν έρθει.`); }
  finally { refreshing = false; render(); }
  if (again) { again = false; await refreshPrices(); }
}
const tick = () => { if (ready && !document.hidden && Date.now() - checkedAt >= EVERY - 1000) refreshPrices('auto').catch(console.error); };
setInterval(tick, EVERY);
document.addEventListener('visibilitychange', tick);

// Μεταβολή της ημέρας. Αν η αγορά δεν άνοιξε σήμερα, δείχνει την τελευταία μέρα που άνοιξε.
const localDay = sec => { const d = new Date(sec * 1000); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
function dayOf(asset) {
  const q = asset.symbol && quotes[asset.symbol];
  if (!q || !Number.isFinite(q.change) || !q.at) return null;
  const day = localDay(q.at);
  return { change: q.change, isToday: day === today(), label: day === today() ? T`σήμερα` : dayName(day).replace(/ \d{4}$/, '') };
}
// Κέρδος ή ζημιά της ημέρας σε ευρώ, χωρίς όσα αγοράστηκαν σήμερα
function dayGain(pos) {
  let sum = 0, any = false;
  for (const p of pos) {
    const d = dayOf(p.asset); if (!d?.isToday || d.change <= -100) continue;
    const bought = S.wealth_trades.filter(t => t.side === 'buy' && t.day === today() && t.asset_id === p.asset_id && t.platform_id === p.platform_id).reduce((n, t) => n + Number(t.qty), 0);
    const v = Math.max(0, p.qty - bought) * Number(p.asset.price);
    sum += v - v / (1 + d.change / 100); any = true;
  }
  return any ? sum : null;
}

// ---------- Οθόνες ----------
let view = 'home', month = thisMonth(), picked = null, ready = false;
const toast = msg => { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 4500); };

function render() {
  if (!ready) return;
  $('#app').innerHTML = { home, invest, money, places }[view]();
  $('#nav').hidden = false;
  const tab = (id, label) => `<button data-act="tab" data-id="${id}" ${view === id ? 'aria-current="page"' : ''}>${icon(id)}${label}</button>`;
  $('#nav div').innerHTML = tab('home', T`Σύνολο`) + tab('invest', T`Επενδύσεις`)
    + `<button class="plus" data-act="add" aria-label="${T`Προσθήκη`}">${icon('plus')}</button>` + tab('money', T`Έξοδα`) + tab('places', T`Πλατφόρμες`);
}

function chart(ms) {
  const W = 340, H = 170, L = 4, B = 22, TOP = 26, data = ms.slice(-12);
  const max = Math.max(...data.map(d => d.total), 1), slot = (W - L * 2) / Math.max(data.length, 6), w = Math.min(24, slot - 6);
  const sel = data.find(d => d.m === picked) || data[data.length - 1];
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="group" aria-label="${T`Περιουσία ανά μήνα`}">
    <line x1="0" x2="${W}" y1="${H - B}" y2="${H - B}" stroke="var(--line)"/>
    ${data.map((d, i) => {
      const x = L + slot * i + (slot - w) / 2, h = Math.max(2, Math.max(0, d.total) / max * (H - B - TOP)), y = H - B - h, r = Math.min(4, h), on = d === sel, cx = x + w / 2;
      return `<g data-act="pick" data-id="${d.m}" role="button" tabindex="0" aria-label="${monthName(d.m)}: ${eur(d.total)}"><title>${monthName(d.m)}: ${eur(d.total)}</title>
        <rect x="${L + slot * i}" y="0" width="${slot}" height="${H}" fill="transparent"/>
        <path d="M${x} ${H - B}V${y + r}q0-${r} ${r}-${r}H${x + w - r}q${r} 0 ${r} ${r}V${H - B}z" fill="var(${on ? '--bar' : '--bar-dim'})"/>
        <text x="${cx}" y="${H - 6}" text-anchor="middle">${shortMonth(d.m)}</text></g>`;
    }).join('')}</svg>`;
}

function home() {
  const s = summary(), ms = months(), cur = thisMonth(), prev = ms.filter(x => x.m < cur).pop();
  const d = prev ? s.total - prev.total : 0;
  const sel = ms.find(x => x.m === picked) || ms[ms.length - 1], before = sel && ms[ms.indexOf(sel) - 1];
  const diff = (a, b) => `<span class="${tone(a.total - b.total)}">${signed(a.total - b.total)}${b.total > 0 ? ` (${pct((a.total - b.total) / b.total * 100)})` : ''}</span>`;
  const kinds = Object.keys(KINDS).filter(k => s.parts[k] > 0), sum = kinds.reduce((t, k) => t + s.parts[k], 0);
  const stamp = checkedAt || S.wealth_assets.map(a => a.price_at).filter(Boolean).sort().pop(), dg = dayGain(s.pos);
  return `<div class="top"><h1>${T`Συνολική περιουσία`}</h1>
      <button class="icon ${refreshing ? 'busy' : ''}" data-act="refresh" aria-label="${T`Ενημέρωση τιμών`}">${icon('refresh')}</button></div>
    <div class="hero num">${eur(s.total)}</div>
    <div class="num">${prev ? `<span class="${tone(d)}">${signed(d)}${prev.total > 0 ? ` (${pct(d / prev.total * 100)})` : ''}</span> <span class="soft">${T`από ${ton(prev.m)}`}</span>`
      : `<span class="soft">${T`Η σύγκριση ξεκινά από τον επόμενο μήνα.`}</span>`}</div>
    ${stamp ? `<div class="soft small">${T`Τιμές ${when(stamp)}`}</div>` : ''}
    ${s.total ? '' : `<section class="empty">${T`Ξεκίνα γράφοντας τα μετρητά κάθε πλατφόρμας ή την πρώτη σου αγορά.`}
      <button class="main" data-act="add">${T`Προσθήκη`}</button></section>`}
    ${s.pos.length ? `<section><h2 style="margin-bottom:10px">${T`Επενδύσεις`}</h2><div class="trio num">
      <div><span class="soft small">${T`Αξία`}</span><b>${eur(s.value)}</b></div><div><span class="soft small">${T`Κόστος`}</span><b>${eur(s.cost)}</b></div>
      <div><span class="soft small">${s.value >= s.cost ? T`Κέρδος` : T`Ζημιά`}</span><b class="${tone(s.value - s.cost)}">${signed(s.value - s.cost)}</b></div></div>
      ${dg == null ? '' : `<div class="num" style="margin-top:12px"><span class="soft">${T`Σήμερα`}</span> <b class="${tone(dg)}">${signed(dg)}</b></div>`}</section>` : ''}
    ${kinds.length ? `<section><h2>${T`Πού βρίσκονται`}</h2>
      <div class="stack" aria-hidden="true">${kinds.map(k => `<i style="flex:${s.parts[k] / sum};background:var(--${k})"></i>`).join('')}</div>
      ${kinds.map(k => `<div class="item"><span><i class="dot" style="background:var(--${k})"></i>${T(KINDS[k])}</span><span class="num"><b>${eur(s.parts[k])}</b> <span class="soft small">${num(s.parts[k] / sum * 100, { maximumFractionDigits: 0 })}%</span></span></div>`).join('')}</section>` : ''}
    <section><div class="head"><h2>${T`Μήνα με τον μήνα`}</h2><button class="link" data-act="pastMonth">${T`Παλιός μήνας`}</button></div>
      ${sel ? `<div class="pick num"><b>${monthName(sel.m)}: ${eur(sel.total)}</b><div class="small">${before ? diff(sel, before) + ` <span class="soft">${T`από ${ton(before.m)}`}</span>` : `<span class="soft">${T`Πρώτος μήνας`}</span>`}</div></div>${chart(ms)}
        ${splitBox(split(sel, before))}
        ${[...ms].reverse().map(x => { const b = ms[ms.indexOf(x) - 1]; return `<button class="item" data-act="editMonth" data-id="${x.m}"><span>${monthName(x.m)}</span><span class="num"><b>${eur(x.total)}</b>${b ? `<div class="small">${diff(x, b)}</div>` : ''}</span></button>`; }).join('')}
        <p class="soft small" style="margin-bottom:0">${T`Κάθε μήνας κλείνει μόνος του το τελευταίο βράδυ, ακόμα κι αν δεν ανοίξεις την εφαρμογή.`}</p>`
      : `<div class="empty">${T`Η αξία κάθε μήνα θα γράφεται εδώ μόνη της.`}</div>`}</section>
    <section><h2>${T`Ρυθμίσεις`}</h2>${langHtml()}
      <button class="item" style="margin-top:8px" data-act="excel"><span>${T`Αντίγραφο σε Excel`}<div class="soft small">${T`Όλα τα στοιχεία σου σε ένα αρχείο`}</div></span><span class="link">${T`Λήψη`}</span></button>
      ${DEMO ? '' : `<button class="item" data-act="logout"><span class="down">${T`Αποσύνδεση`}</span><span></span></button>`}</section>
    ${DEMO ? `<p class="soft small">${T`Αυτά είναι δείγματα. Ό,τι γράψεις εδώ χάνεται όταν κλείσεις τη σελίδα.`}</p>` : ''}`;
}
const langHtml = () => segHtml('lang', lang, { el: T`Ελληνικά`, en: 'English', fr: 'Français' });

function splitBox(x) {
  if (!x) return '';
  return `<div class="duo num"><div><span class="soft small">${x.added >= 0 ? T`Έβαλες` : T`Έφυγαν`}</span><b>${eur(Math.abs(x.added))}</b></div>
    <div><span class="soft small">${T`Απόδοση`}</span><b class="${tone(x.earned)}">${signed(x.earned)}</b></div></div>
    <p class="soft small" style="margin-top:0">${T`Απόδοση είναι όσα κέρδισαν ή έχασαν οι επενδύσεις σου, μαζί με τόκους και μερίσματα που πέρασες στα έσοδα. Τα υπόλοιπα ήρθαν από εσένα.`}</p>`;
}

function realSplit(pos) {
  const x = lookThrough(pos);
  if (!x.total) return '';
  const region = new Intl.DisplayNames([LOCALE()], { type: 'region' });
  const share = v => num(v / x.total * 100, { maximumFractionDigits: 1 }) + '%';
  const named = x.countries.filter(([c]) => c !== 'other' && c !== 'unknown'), rest = named.slice(5).reduce((s, [, v]) => s + v, 0) + (x.countries.find(([c]) => c === 'other')?.[1] || 0);
  const rows = named.slice(0, 5).map(([c, v]) => [region.of(c), v]);
  if (rest > .005) rows.push([T`Άλλες χώρες`, rest]);
  const unknown = x.countries.find(([c]) => c === 'unknown'); if (unknown) rows.push([T`Χωρίς στοιχεία`, unknown[1]]);
  const bars = list => { const max = Math.max(...list.map(l => l[1])); return list.map(([n, v]) => `<div class="cat"><div><span>${esc(n)}</span><span class="num">${eur(v)} <span class="soft small">${share(v)}</span></span></div><div class="meter" style="width:${v / max * 100}%"></div></div>`).join(''); };
  return `<section><h2>${T`Πραγματική κατανομή`}</h2><p class="soft small" style="margin:4px 0 8px">${T`Τι έχεις πραγματικά μέσα από τα ETF και τις μετοχές σου, χωρίς το κρυπτό.`}</p>
    <h3>${T`Ανά χώρα`}</h3>${bars(rows)}
    <h3>${T`Μεγαλύτερες εταιρείες`}</h3>${bars(x.companies.slice(0, 8))}
    <p class="soft small" style="margin-bottom:0">${T`Από κάθε ETF μετράνε οι 10 μεγαλύτερες εταιρείες, άρα το πραγματικό ποσό μπορεί να είναι λίγο μεγαλύτερο.`}${x.date ? ' ' + T`Στοιχεία ETF από ${dayName(x.date)}.` : ''}</p></section>`;
}

function invest() {
  const { pos } = summary(), byAsset = new Map();
  for (const p of pos) { const a = byAsset.get(p.asset_id) || { asset: p.asset, priced: p.priced, qty: 0, cost: 0, value: 0 }; a.qty += p.qty; a.cost += p.cost; a.value += p.value; byAsset.set(p.asset_id, a); }
  const list = [...byAsset.values()].sort((a, b) => b.value - a.value);
  const trades = [...S.wealth_trades].sort((a, b) => b.day.localeCompare(a.day) || String(b.created_at).localeCompare(String(a.created_at)));
  const nameOf = (t, id) => S[t].find(x => x.id === id)?.name;
  return `<div class="top"><h1>${T`Επενδύσεις`}</h1><button class="link" data-act="newTrade">${T`Νέα αγορά`}</button></div>
    ${list.length ? Object.keys(KINDS).map(k => { const l = list.filter(x => x.asset.kind === k); return l.length ? `<section><h2>${T(KINDS[k])}</h2>${l.map(x => {
      const g = x.value - x.cost, day = dayOf(x.asset);
      return `<button class="item" data-act="asset" data-id="${x.asset.id}"><span><b>${esc(x.asset.name)}</b><div class="soft small num">${qtyF(+x.qty.toFixed(8))} ${T`τεμ.`}${x.priced ? ' × ' + eur(Number(x.asset.price)) : ''}</div></span>
        <span class="num"><b>${eur(x.value)}</b><div class="small ${x.priced ? tone(g) : 'soft'}">${x.priced ? signed(g) + (x.cost > 0 ? ` (${pct(g / x.cost * 100)})` : '') : T`χωρίς τιμή`}</div>${day ? `<div class="small ${tone(day.change)}">${day.label} ${pct2(day.change)}</div>` : ''}</span></button>`;
    }).join('')}</section>` : ''; }).join('')
    : `<section class="empty">${T`Δεν έχεις περάσει αγορές ακόμα.`}<button class="main" data-act="newTrade">${T`Πέρασε την πρώτη`}</button></section>`}
    ${list.some(x => x.asset.symbol) ? `<p class="soft small">${T`Οι τιμές ανανεώνονται κάθε λεπτό όσο έχεις ανοιχτή την εφαρμογή. Σε ETF και μετοχές μπορεί να έχουν καθυστέρηση περίπου 15 λεπτά.`}</p>` : ''}
    ${realSplit(pos)}
    ${trades.length ? `<section><h2>${T`Κινήσεις`}</h2>${trades.map(t => `<button class="item" data-act="editTrade" data-id="${t.id}"><span>${t.side === 'buy' ? T`Αγορά` : T`Πώληση`}: ${esc(nameOf('wealth_assets', t.asset_id))}<div class="soft small">${dayName(t.day)}, ${esc(nameOf('wealth_platforms', t.platform_id))}</div></span><span class="num">${eur(Number(t.total))}</span></button>`).join('')}</section>` : ''}`;
}

function money() {
  const of = m => S.wealth_entries.filter(e => e.day.startsWith(m));
  const sum = (l, k) => l.filter(e => e.kind === k).reduce((s, e) => s + Number(e.amount), 0);
  const list = of(month).sort((a, b) => b.day.localeCompare(a.day)), before = of(addMonth(month, -1));
  const inc = sum(list, 'income'), exp = sum(list, 'expense'), pExp = sum(before, 'expense'), pInc = sum(before, 'income');
  // οι μεταφορές φαίνονται στη λίστα, αλλά δεν είναι ούτε έσοδα ούτε έξοδα
  const all = [...list, ...S.wealth_transfers.filter(x => x.day.startsWith(month))].sort((a, b) => b.day.localeCompare(a.day));
  const cats = {};
  for (const e of list) if (e.kind === 'expense') cats[e.category] = (cats[e.category] || 0) + Number(e.amount);
  const top = Object.entries(cats).sort((a, b) => b[1] - a[1]), max = top[0]?.[1];
  const prevName = ton(addMonth(month, -1));
  const versus = (label, now, was) => { const d = now - was, x = eur(Math.abs(d)); return `<div class="small soft num">${Math.abs(d) < .005 ? T`${label}: ίδια με ${prevName}` : d > 0 ? T`${label}: ${x} περισσότερα από ${prevName}` : T`${label}: ${x} λιγότερα από ${prevName}`}</div>`; };
  const account = id => S.wealth_platforms.find(p => p.id === id)?.name;
  const row = (act, e, title, sub, cls, sum) => `<button class="item" data-act="${act}" data-id="${e.id}"><span>${esc(title)}<div class="soft small">${sub.filter(Boolean).map(esc).join(', ')}</div></span><span class="num ${cls}">${sum}</span></button>`;
  const line = e => e.kind ? row('editEntry', e, T(e.category), [dayName(e.day), account(e.platform_id), e.interest_month && T`αυτόματα για ${ton(e.interest_month.slice(0, 7))}`, e.note], e.kind === 'income' ? 'up' : '', (e.kind === 'income' ? '+' : '-') + eur(Number(e.amount)))
    : row('editTransfer', e, T`Μεταφορά`, [dayName(e.day), T('{0} προς {1}', account(e.from_id) || '?', account(e.to_id) || '?'), e.note], 'soft', eur(Number(e.amount)));
  return `<div class="top"><h1>${T`Έσοδα και έξοδα`}</h1></div>
    <div class="month"><button class="icon" data-act="month" data-id="-1" aria-label="${T`Προηγούμενος μήνας`}">${icon('prev')}</button><b>${monthName(month)}</b>
      <button class="icon" data-act="month" data-id="1" aria-label="${T`Επόμενος μήνας`}" ${month >= thisMonth() ? 'disabled style="opacity:.3"' : ''}>${icon('next')}</button></div>
    <section><div class="trio num"><div><span class="soft small">${T`Έσοδα`}</span><b>${eur(inc)}</b></div><div><span class="soft small">${T`Έξοδα`}</span><b>${eur(exp)}</b></div>
      <div><span class="soft small">${T`Έμειναν`}</span><b class="${tone(inc - exp)}">${eur(inc - exp)}</b></div></div>
      ${before.length ? `<div style="margin-top:12px">${versus(T`Έσοδα`, inc, pInc)}${versus(T`Έξοδα`, exp, pExp)}</div>` : ''}</section>
    ${top.length ? `<section><h2>${T`Πού πήγαν`}</h2>${top.map(([c, v]) => `<div class="cat"><div><span>${esc(T(c))}</span><span class="num">${eur(v)}</span></div><div class="meter" style="width:${v / max * 100}%"></div></div>`).join('')}</section>` : ''}
    ${all.length ? `<section><h2>${T`Κινήσεις`}</h2>${all.map(line).join('')}</section>`
    : `<section class="empty">${T`Δεν υπάρχουν κινήσεις αυτόν τον μήνα.`}<button class="main" data-act="newEntry">${T`Προσθήκη`}</button></section>`}`;
}

function places() {
  const { pos } = summary();
  const list = S.wealth_platforms.map(p => { const inv = pos.filter(x => x.platform_id === p.id), v = inv.reduce((s, x) => s + x.value, 0); return { p, v, gain: v - inv.reduce((s, x) => s + x.cost, 0), all: v + Number(p.cash) }; }).sort((a, b) => b.all - a.all || a.p.name.localeCompare(b.p.name));
  return `<div class="top"><h1>${T`Πλατφόρμες και λογαριασμοί`}</h1><button class="link" data-act="editPlace">${T`Νέα`}</button></div>
    ${list.map(({ p, v, gain, all }) => `<section><div class="head"><h2>${esc(p.name)}</h2><b class="num" style="font-size:20px">${eur(all)}</b></div>
      ${v ? `<div class="item num"><span class="soft">${T`Επενδύσεις`}</span><span>${eur(v)} <span class="small ${tone(gain)}">${signed(gain)}</span></span></div>` : ''}
      <button class="item num" data-act="editPlace" data-id="${p.id}"><span class="soft">${T`Μετρητά`}</span><span>${eur(Number(p.cash))} <span class="link" style="margin-left:8px">${T`Αλλαγή`}</span></span></button>
      ${p.tiers?.length ? interestRow(p) : ''}</section>`).join('')}
    <p class="soft small">${T`Γράψε εδώ και άλλους λογαριασμούς, για παράδειγμα τράπεζα ή μετρητά στο σπίτι.`}</p>`;
}

function interestRow(p) {
  const { net } = interest(Number(p.cash), p.tiers);
  const rates = p.tiers.map(t => num(t.rate, { maximumFractionDigits: 3 }) + '%').join(', ');
  return `<div class="num" style="border-top:1px solid var(--line);padding-top:12px"><div style="display:flex;justify-content:space-between;gap:12px"><span class="soft">${T`Τόκοι περίπου`}</span><span>${T`${eur(net / 12)} τον μήνα`}</span></div>
    <div class="soft small">${T`${eur(net)} τον χρόνο μετά τον φόρο 15%. Επιτόκια: ${rates}.`}</div>
    <div class="soft small" style="margin-top:6px">${T`Μπαίνουν μόνοι τους στα μετρητά κάθε 1η του μήνα.`}${p.accrued_on ? ' ' + T`Ως τώρα μαζεύτηκαν ${eur(Number(p.accrued))}.` : ''}</div></div>`;
}

// ---------- Φόρμες ----------
const dlg = $('#dlg');
const sheet = (title, body) => { dlg.innerHTML = `<form novalidate><div class="top"><h2>${title}</h2><button type="button" class="icon" data-act="close" aria-label="${T`Κλείσιμο`}">${icon('close')}</button></div>${body}<p class="err" role="alert" hidden></p></form>`; if (!dlg.open) dlg.showModal(); };
const saveBtn = (label = T`Αποθήκευση`) => `<button class="main" type="submit">${label}</button>`;
const delBtn = on => on ? `<button type="button" class="del" data-act="delete">${T`Διαγραφή`}</button>` : '';
const segHtml = (act, now, opts) => `<div class="seg">${Object.entries(opts).map(([k, l]) => `<button type="button" data-act="${act}" data-id="${k}" aria-pressed="${k === now}">${l}</button>`).join('')}</div>`;
const fail = msg => { throw Object.assign(new Error(msg), { mine: true }); };
let onSave = null, onDelete = null, form = {};
const val = n => dlg.querySelector(`[name="${n}"]`)?.value.trim() ?? '';
const amount = (n, msg, min = 0) => { const x = parseNum(val(n), true); if (!(x > min)) fail(msg); return x; };

function addMenu() {
  onSave = onDelete = null;
  sheet(T`Τι θέλεις να περάσεις;`, `<button type="button" class="item" data-act="newEntry"><b>${T`Έξοδο ή έσοδο`}</b><span></span></button>
    <button type="button" class="item" data-act="newTransfer"><b>${T`Μεταφορά μεταξύ λογαριασμών`}</b><span></span></button>
    <button type="button" class="item" data-act="newTrade"><b>${T`Αγορά ή πώληση επένδυσης`}</b><span></span></button>
    <button type="button" class="item" data-act="cashMenu"><b>${T`Υπόλοιπο μετρητών`}</b><span></span></button>`);
}

function entryForm(e) {
  form = { kind: e?.kind || 'expense' };
  const draw = () => {
    const keep = dlg.open && dlg.querySelector('[name="amount"]') ? { amount: val('amount'), day: val('day'), note: val('note'), account: val('account') } : { account: e ? e.platform_id || 'none' : '', amount: inputNum(e?.amount), day: e?.day || (month === thisMonth() ? today() : month + '-01'), note: e?.note || '' };
    sheet(e ? T`Αλλαγή κίνησης` : T`Νέα κίνηση`, segHtml('segEntry', form.kind, { expense: T`Έξοδο`, income: T`Έσοδο` })
      + `<label>${T`Ποσό σε €`}<input name="amount" inputmode="decimal" autocomplete="off" placeholder="${zero()}" value="${esc(keep.amount)}"></label>
      <label>${form.kind === 'expense' ? T`Από ποιον λογαριασμό πλήρωσες;` : T`Σε ποιον λογαριασμό μπήκαν;`}<select name="account">
        <option value="" ${keep.account ? '' : 'selected'} disabled>${T`Διάλεξε λογαριασμό`}</option>
        ${S.wealth_platforms.map(p => `<option value="${p.id}" ${p.id === keep.account ? 'selected' : ''}>${esc(p.name)} (${eur(Number(p.cash))})</option>`).join('')}
        <option value="none" ${keep.account === 'none' ? 'selected' : ''}>${T`Κανέναν, μην αλλάξεις υπόλοιπο`}</option></select></label>
      <div class="two"><label>${T`Κατηγορία`}<select name="category">${CATS[form.kind].map(c => `<option value="${c}" ${c === e?.category ? 'selected' : ''}>${T(c)}</option>`).join('')}</select></label>
      <label>${T`Ημερομηνία`}<input name="day" type="date" max="${today()}" value="${keep.day}"></label></div>
      <label>${T`Σημείωση (προαιρετικά)`}<input name="note" maxlength="200" value="${esc(keep.note)}"></label>` + saveBtn() + delBtn(e));
  };
  form.draw = draw; draw();
  onSave = async () => {
    const row = { ...e, kind: form.kind, amount: amount('amount', T`Γράψε ένα ποσό μεγαλύτερο από το μηδέν.`), platform_id: val('account') || fail(T`Διάλεξε λογαριασμό.`), category: val('category'), day: val('day'), note: val('note') };
    if (!row.day || row.day > today()) fail(T`Διάλεξε ημερομηνία μέχρι σήμερα.`);
    if (row.platform_id === 'none') row.platform_id = null;
    await save('wealth_entries', row); await syncCash(); view = 'money'; month = row.day.slice(0, 7);
  };
  onDelete = async () => { await remove('wealth_entries', e.id); await syncCash(); };
}

function transferForm(x) {
  if (!x && S.wealth_platforms.length < 2) { toast(T`Χρειάζονται τουλάχιστον δύο λογαριασμοί.`); return; }
  // λογαριασμός που σβήστηκε μένει κενός, για να αλλάζει η υπόλοιπη μεταφορά χωρίς να πειράζει άλλον
  const pick = (name, label, id) => `<label>${label}<select name="${name}">
    <option value="" ${id ? '' : 'selected'} disabled>${T`Διάλεξε λογαριασμό`}</option>
    ${S.wealth_platforms.map(p => `<option value="${p.id}" ${p.id === id ? 'selected' : ''}>${esc(p.name)} (${eur(Number(p.cash))})</option>`).join('')}</select></label>`;
  sheet(x ? T`Αλλαγή μεταφοράς` : T`Μεταφορά`, `<label>${T`Ποσό σε €`}<input name="amount" inputmode="decimal" autocomplete="off" placeholder="${zero()}" value="${esc(inputNum(x?.amount))}"></label>
    ${pick('from', T`Από`, x?.from_id)}${pick('to', T`Προς`, x?.to_id)}
    <label>${T`Ημερομηνία`}<input name="day" type="date" max="${today()}" value="${x?.day || today()}"></label>
    <label>${T`Σημείωση (προαιρετικά)`}<input name="note" maxlength="200" value="${esc(x?.note)}"></label>
    <p class="soft small" style="margin-bottom:0">${T`Αλλάζουν και τα δύο υπόλοιπα. Δεν μετράει ως έσοδο ή έξοδο.`}</p>` + saveBtn() + delBtn(x));
  onSave = async () => {
    const n = amount('amount', T`Γράψε ένα ποσό μεγαλύτερο από το μηδέν.`), from_id = val('from') || null, to_id = val('to') || null, day = val('day');
    if ((!from_id && (!x || x.from_id)) || (!to_id && (!x || x.to_id))) fail(T`Διάλεξε από πού και προς τα πού.`);
    if (from_id === to_id) fail(T`Διάλεξε δύο διαφορετικούς λογαριασμούς.`);
    if (!day || day > today()) fail(T`Διάλεξε ημερομηνία μέχρι σήμερα.`);
    await save('wealth_transfers', { ...x, amount: n, from_id, to_id, day, note: val('note') }); await syncCash(); view = 'money'; month = day.slice(0, 7);
  };
  onDelete = async () => { await remove('wealth_transfers', x.id); await syncCash(); };
}

function tradeForm(t) {
  const known = S.wealth_assets.find(a => a.id === t?.asset_id);
  form = { side: t?.side || 'buy', asset: known || null, manual: false, moves: t ? !!t.moves_cash : true };
  const last = [...S.wealth_trades].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
  const draw = () => {
    const first = !dlg.open || !dlg.querySelector('[name="total"]');
    if (!first) form.moves = dlg.querySelector('[name="moves"]').checked;
    const keep = first ? { platform: t?.platform_id || last?.platform_id, qty: inputNum(t?.qty), total: inputNum(t?.total), day: t?.day || today() } : { platform: val('platform'), qty: val('qty'), total: val('total'), day: val('day') };
    const a = form.asset;
    const what = a ? `<div class="item" style="margin-top:8px"><span><b>${esc(a.name)}</b><div class="soft small">${T(KINDS[a.kind])}${a.symbol ? ', ' + esc(a.symbol) : ''}</div></span><button type="button" class="link" data-act="clearAsset">${T`Αλλαγή`}</button></div>`
      : form.manual ? `<label>${T`Όνομα`}<input name="aname" maxlength="100"></label><div class="two"><label>${T`Είδος`}<select name="akind"><option value="etf">ETF</option><option value="stock">${T`Μετοχή`}</option><option value="crypto">${T`Κρυπτό`}</option></select></label>
        <label>${T`Τιμή τώρα σε €`}<input name="aprice" inputmode="decimal" autocomplete="off"></label></div><button type="button" class="link" data-act="autoAsset" style="margin:4px 0 0">${T`Αναζήτηση με όνομα`}</button>`
      : `<label>${T`Τι αγόρασες; Γράψε όνομα, σύμβολο ή ISIN`}<input name="q" type="search" autocomplete="off" autocorrect="off" placeholder="${T`π.χ. VWCE ή Bitcoin`}"></label><div id="found"></div>
        ${S.wealth_assets.length ? `<div class="found">${S.wealth_assets.map(x => `<button type="button" class="item" data-act="useAsset" data-id="${x.id}"><span>${esc(x.name)}</span><span class="soft small">${esc(x.symbol || T(KINDS[x.kind]))}</span></button>`).join('')}</div>` : ''}
        <button type="button" class="link" data-act="manualAsset" style="margin:4px 0 0">${T`Δεν το βρίσκω, το γράφω εγώ`}</button>`;
    sheet(t ? T`Αλλαγή κίνησης` : T`Νέα κίνηση`, segHtml('segTrade', form.side, { buy: T`Αγορά`, sell: T`Πώληση` }) + what
      + `<label>${T`Πλατφόρμα`}<select name="platform">${S.wealth_platforms.map(p => `<option value="${p.id}" ${p.id === keep.platform ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
      <div class="two"><label>${T`Ποσότητα`}<input name="qty" inputmode="decimal" autocomplete="off" placeholder="${zero()}" value="${esc(keep.qty)}"></label>
      <label>${T`Σύνολο σε €`}<input name="total" inputmode="decimal" autocomplete="off" placeholder="${zero()}" value="${esc(keep.total)}"></label></div>
      <label>${T`Ημερομηνία`}<input name="day" type="date" max="${today()}" value="${keep.day}"></label>
      <p class="soft small" style="margin-bottom:0">${T`Το σύνολο είναι όσα πλήρωσες ή πήρες, μαζί με τις προμήθειες.`}</p>
      <label class="check"><input name="moves" type="checkbox" ${form.moves ? 'checked' : ''}><span>${form.side === 'buy' ? T`Αφαίρεσε το ποσό από τα μετρητά της πλατφόρμας` : T`Πρόσθεσε το ποσό στα μετρητά της πλατφόρμας`}</span></label>` + saveBtn() + delBtn(t));
  };
  form.draw = draw; draw();
  onSave = async () => {
    const qty = parseNum(val('qty')), total = amount('total', T`Γράψε το συνολικό ποσό σε ευρώ.`);
    if (!(qty > 0)) fail(T`Γράψε πόσα τεμάχια.`);
    const day = val('day'); if (!day || day > today()) fail(T`Διάλεξε ημερομηνία μέχρι σήμερα.`);
    const platform_id = val('platform') || fail(T`Πρόσθεσε πρώτα μια πλατφόρμα.`);
    let a = form.asset;
    if (!a && !form.manual) fail(T`Διάλεξε πρώτα τι αγόρασες.`);
    if (!a) a = { name: val('aname') || fail(T`Γράψε το όνομα.`), kind: val('akind'), symbol: null, price: amount('aprice', T`Γράψε την τωρινή τιμή ενός τεμαχίου.`), price_at: new Date().toISOString() };
    const row = { ...t, side: form.side, platform_id, asset_id: a.id || 'new', day, qty, total, moves_cash: dlg.querySelector('[name="moves"]').checked };
    // έλεγχος πριν γραφτεί οτιδήποτε: δεν γίνεται να πουλήσεις περισσότερα από όσα έχεις
    if (!canHold([...S.wealth_trades.filter(x => x.id !== t?.id), row])) fail(T`Αυτή η κίνηση σημαίνει πώληση περισσότερων τεμαχίων από όσα είχες εκεί εκείνη τη μέρα.`);
    if (!a.id) {
      const { exchange, ...rest } = a;
      a = form.asset = S.wealth_assets.find(x => x.symbol && x.symbol === a.symbol) || await save('wealth_assets', rest);
    }
    await save('wealth_trades', { ...row, asset_id: a.id }); await syncCash(); view = 'invest';
    if (a.symbol) refreshPrices();
  };
  onDelete = async () => {
    if (!canHold(S.wealth_trades.filter(x => x.id !== t.id))) fail(T`Δεν σβήνεται, γιατί υπάρχει πώληση που βασίζεται σε αυτή την αγορά. Σβήσε πρώτα την πώληση.`);
    await remove('wealth_trades', t.id); await syncCash();
  };
}
function canHold(trades) {
  const held = {};
  for (const t of [...trades].sort((a, b) => a.day.localeCompare(b.day) || (a.side === b.side ? 0 : a.side === 'buy' ? -1 : 1))) {
    const k = t.platform_id + '|' + t.asset_id, q = Number(t.qty);
    held[k] = (held[k] || 0) + (t.side === 'buy' ? q : -q);
    if (held[k] < -1e-9 * Math.max(1, q)) return false;
  }
  return true;
}

let searchNo = 0;
function search(q) {
  clearTimeout(search.t); const no = ++searchNo, box = $('#found');
  if (q.trim().length < 2) { box.innerHTML = ''; return; }
  search.t = setTimeout(async () => {
    box.innerHTML = `<p class="soft small">${T`Ψάχνω…`}</p>`;
    let html;
    try {
      const r = await store.search(q); form.results = r;
      html = r.length ? `<div class="found">${r.map((x, i) => `<button type="button" class="item" data-act="pickFound" data-id="${i}"><span>${esc(x.name)}<div class="soft small">${T(KINDS[x.kind])}, ${esc(x.symbol)}</div></span><span class="soft small">${esc(x.exchange)}</span></button>`).join('')}</div>` : `<p class="soft small">${T`Δεν βρέθηκε κάτι. Δοκίμασε το σύμβολο ή το ISIN.`}</p>`;
    } catch (e) { console.error(e); html = `<p class="err">${T`Η αναζήτηση δεν απάντησε. Δοκίμασε ξανά ή γράψ’ το εσύ.`}</p>`; }
    if (no === searchNo && $('#found')) $('#found').innerHTML = html;
  }, 400);
}

function placeForm(p) {
  form = { tiers: (p?.tiers || []).map(t => ({ upto: inputNum(t.upto), rate: inputNum(t.rate) })) };
  const readTiers = () => form.tiers.map((_, i) => ({ upto: val('upto' + i), rate: val('rate' + i) }));
  const draw = first => {
    const keep = first ? { name: p?.name || '', cash: p && Number(p.cash) ? inputNum(p.cash) : '' } : { name: val('name'), cash: val('cash') };
    const n = form.tiers.length;
    sheet(p ? esc(p.name) : T`Νέα πλατφόρμα`, `<label>${T`Όνομα`}<input name="name" maxlength="60" value="${esc(keep.name)}"></label>
      <label>${T`Μετρητά που έχεις εκεί τώρα, σε €`}<input name="cash" inputmode="decimal" autocomplete="off" placeholder="${zero()}" value="${esc(keep.cash)}"></label>
      ${n ? `<p class="soft small" style="margin:16px 0 0">${T`Επιτόκιο ανά κλιμάκιο. Το τελευταίο ισχύει για όλο το υπόλοιπο ποσό.`}</p>` : ''}
      ${form.tiers.map((t, i) => `<div class="two"><label>${i === n - 1 ? T`Από εκεί και πάνω` : T`Έως €`}<input name="upto${i}" inputmode="decimal" autocomplete="off" ${i === n - 1 ? 'disabled value=""' : `value="${esc(t.upto)}"`}></label>
        <label>${T`Επιτόκιο % τον χρόνο`}<input name="rate${i}" inputmode="decimal" autocomplete="off" value="${esc(t.rate)}"></label></div>`).join('')}
      <div class="top"><button type="button" class="link" style="margin:0" data-act="addTier">${n ? T`Κι άλλο κλιμάκιο` : T`Δίνει τόκο; Βάλε επιτόκιο`}</button>${n ? `<button type="button" class="link" style="margin:0" data-act="dropTier">${T`Αφαίρεση`}</button>` : ''}</div>` + saveBtn() + delBtn(p));
  };
  form.addTier = () => { form.tiers = [...readTiers(), { upto: '', rate: '' }]; draw(); };
  form.dropTier = () => { form.tiers = readTiers().slice(0, -1); draw(); };
  draw(true);
  onSave = async () => {
    const name = val('name') || fail(T`Γράψε ένα όνομα.`), cash = val('cash') ? parseNum(val('cash'), true) : 0;
    if (Number.isNaN(cash)) fail(T`Το ποσό δεν διαβάζεται. Γράψε το χωρίς γράμματα ή σύμβολα.`);
    if (S.wealth_platforms.some(x => x.id !== p?.id && x.name === name)) fail(T`Υπάρχει ήδη πλατφόρμα με αυτό το όνομα.`);
    let from = 0;
    const tiers = readTiers().map((t, i, all) => {
      const rate = parseNum(t.rate), upto = i === all.length - 1 ? null : parseNum(t.upto, true);
      if (!(rate >= 0 && rate <= 100)) fail(T`Γράψε κάθε επιτόκιο ως αριθμό, χωρίς το %.`);
      if (upto !== null && !(upto > from)) fail(T`Τα ποσά στα κλιμάκια πρέπει να ανεβαίνουν, για παράδειγμα 2000 και μετά 9000.`);
      from = upto;
      return { upto, rate };
    });
    // το υπόλοιπο γράφεται μόνο αν το άλλαξες, για να μη σβήσει κίνηση που έγινε στο μεταξύ
    const row = { id: p?.id, name, tiers: tiers.length ? tiers : null };
    if (p && !tiers.length) Object.assign(row, { accrued: 0, accrued_on: null }); // αν ξαναμπεί επιτόκιο, δεν μετράει το κενό διάστημα
    if (!p || Math.abs(cash - Number(p.cash)) >= .005) row.cash = cash;
    await save('wealth_platforms', row); await snapshot();
  };
  onDelete = async () => {
    if (S.wealth_trades.some(t => t.platform_id === p.id)) fail(T`Δεν σβήνεται, γιατί έχει αγορές. Σβήσε πρώτα τις κινήσεις της.`);
    await remove('wealth_platforms', p.id);
    for (const e of S.wealth_entries) if (e.platform_id === p.id) e.platform_id = null; // το ίδιο κάνει και η βάση
    for (const x of S.wealth_transfers) for (const k of ['from_id', 'to_id']) if (x[k] === p.id) x[k] = null;
  };
}

function monthForm(m) {
  const s = m && S.wealth_snapshots.find(x => x.month.startsWith(m)), cur = m === thisMonth();
  if (cur) { toast(T`Ο τρέχων μήνας υπολογίζεται μόνος του.`); return; }
  sheet(m ? monthName(m) : T`Παλιός μήνας`, `${m ? '' : `<label>${T`Μήνας`}<input name="m" type="month" max="${addMonth(thisMonth(), -1)}" value="${addMonth(thisMonth(), -1)}"></label>`}
    <label>${T`Συνολική περιουσία στο τέλος του μήνα, σε €`}<input name="total" inputmode="decimal" autocomplete="off" value="${inputNum(s?.total)}"></label>` + saveBtn() + delBtn(m));
  onSave = async () => {
    const mm = m || val('m'); if (!/^\d{4}-\d{2}$/.test(mm) || mm >= thisMonth()) fail(T`Διάλεξε έναν μήνα που έχει τελειώσει, για παράδειγμα 2026-11.`);
    await save('wealth_snapshots', { month: mm + '-01', total: amount('total', T`Γράψε ένα ποσό.`), parts: {}, gain: null, manual: true, updated_at: new Date().toISOString() });
  };
  onDelete = () => remove('wealth_snapshots', m + '-01');
}

function assetForm(a) {
  const pos = (positions() || []).filter(p => p.asset_id === a.id);
  const at = quotes[a.symbol]?.at;
  sheet(esc(a.name), `<p class="soft small">${[T(KINDS[a.kind]), a.symbol].filter(Boolean).map(esc).join(', ')}. ${a.symbol ? T`Η τιμή έρχεται αυτόματα.` : T`Την τιμή τη γράφεις εσύ.`}${at ? ' ' + T`Τιμή αγοράς: ${when(at * 1000)}.` : ''}</p>
    ${pos.map(p => `<div class="item num"><span>${esc(S.wealth_platforms.find(x => x.id === p.platform_id)?.name)}<div class="soft small">${T`${qtyF(+p.qty.toFixed(8))} τεμ., μέσο κόστος ${eur(p.cost / p.qty)}`}</div></span><span><b>${eur(p.value)}</b><div class="small ${tone(p.value - p.cost)}">${signed(p.value - p.cost)}</div></span></div>`).join('')}
    ${a.symbol ? '' : `<label>${T`Τιμή ενός τεμαχίου τώρα, σε €`}<input name="price" inputmode="decimal" autocomplete="off" value="${inputNum(a.price)}"></label>` + saveBtn()}`);
  onDelete = null;
  onSave = a.symbol ? null : async () => { await save('wealth_assets', { ...a, price: amount('price', T`Γράψε την τιμή.`), price_at: new Date().toISOString() }); await snapshot(); };
}

// ---------- Κουμπιά ----------
const find = (t, id) => S[t].find(x => x.id === id);
const ACTS = {
  tab: id => { view = id; render(); scrollTo(0, 0); }, add: addMenu, close: () => dlg.close(), refresh: () => refreshPrices('loud'),
  pick: id => { picked = id; render(); }, month: k => { month = addMonth(month, Number(k)); render(); },
  newEntry: () => { fresh(); entryForm(); }, editEntry: id => { fresh(); entryForm(find('wealth_entries', id)); },
  newTransfer: () => { fresh(); transferForm(); }, editTransfer: id => { fresh(); transferForm(find('wealth_transfers', id)); },
  newTrade: () => { fresh(); tradeForm(); }, editTrade: id => { fresh(); tradeForm(find('wealth_trades', id)); },
  cashMenu: () => { view = 'places'; dlg.close(); render(); scrollTo(0, 0); }, editPlace: id => placeForm(find('wealth_platforms', id)),
  pastMonth: () => monthForm(), editMonth: id => monthForm(id), asset: id => assetForm(find('wealth_assets', id)),
  segEntry: id => { form.kind = id; form.draw(); }, segTrade: id => { form.side = id; form.draw(); },
  pickFound: i => { form.asset = { ...form.results[i], price: null }; const same = S.wealth_assets.find(a => a.symbol === form.asset.symbol); if (same) form.asset = same; form.draw(); },
  useAsset: id => { form.asset = find('wealth_assets', id); form.draw(); }, clearAsset: () => { form.asset = null; form.manual = false; form.draw(); },
  manualAsset: () => { form.manual = true; form.draw(); }, autoAsset: () => { form.manual = false; form.draw(); },
  logout: async () => { await sb.auth.signOut({ scope: 'local' }); },
  addTier: () => form.addTier(), dropTier: () => form.dropTier(), mode: id => login(id), excel: () => exportExcel().catch(e => { if (e.name !== 'AbortError') { console.error(e); toast(T`Το αρχείο δεν φτιάχτηκε. Δοκίμασε ξανά.`); } }),
  lang: id => { setLang(id); if (ready) render(); else login(login.mode); },
};
const fresh = () => { dlg.innerHTML = ''; };
document.addEventListener('click', e => {
  if (e.target === dlg) { dlg.close(); return; }
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  if (b.dataset.act === 'delete') {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = T`Σίγουρα; Πάτα ξανά για διαγραφή`; return; }
    run(b, onDelete); return;
  }
  ACTS[b.dataset.act](b.dataset.id);
});
document.addEventListener('keydown', e => { const g = e.target.closest?.('g[data-act]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ACTS[g.dataset.act](g.dataset.id); } });
dlg.addEventListener('close', () => { if (!dlg.open) fresh(); });
dlg.addEventListener('input', e => { if (e.target.name === 'q') search(e.target.value); });
dlg.addEventListener('submit', e => { e.preventDefault(); if (onSave) run(dlg.querySelector('[type=submit]'), onSave); });
async function run(btn, fn) {
  const err = dlg.querySelector('.err[role=alert]'); err.hidden = true; btn.disabled = true;
  try { await fn(); dlg.close(); render(); await snapshot(); render(); }
  catch (e) { if (!e.mine) console.error(e); err.textContent = e.mine ? e.message : T`Δεν αποθηκεύτηκε. Έλεγξε τη σύνδεσή σου και δοκίμασε ξανά.`; err.hidden = false; }
  btn.disabled = false;
}

// ---------- Είσοδος ----------
const PAGE = location.origin + location.pathname.replace(/index\.html$/, '');
function authError(c = '') {
  return c === 'invalid_credentials' ? T`Λάθος email ή κωδικός.` : c === 'email_not_confirmed' ? T`Πάτα πρώτα τον σύνδεσμο που σου ήρθε με email.`
    : c === 'email_address_not_authorized' ? T`Χρησιμοποίησε το email που έχεις στο Supabase. Μόνο εκεί μπορούν να σταλούν μηνύματα.` : c === 'weak_password' ? T`Ο κωδικός είναι πολύ εύκολος. Δοκίμασε μεγαλύτερο.`
    : c === 'same_password' ? T`Αυτός είναι ο παλιός σου κωδικός. Γράψε έναν καινούριο.`
    : c.includes('rate_limit') ? T`Έγιναν πολλές προσπάθειες. Δοκίμασε ξανά σε μία ώρα.` : T`Δεν έγινε η σύνδεση. Έλεγξε το ίντερνετ και δοκίμασε ξανά.`;
}
// mode: 'in' είσοδος, 'up' νέος λογαριασμός, 'forgot' ξέχασα τον κωδικό, 'new' ορισμός νέου κωδικού
function login(mode = 'in', note = '') {
  ready = false; $('#nav').hidden = true; login.mode = mode;
  const text = { in: T`Μπες για να δεις τα στοιχεία σου.`, up: T`Φτιάξε τον λογαριασμό σου. Τα στοιχεία σου θα τα βλέπεις μόνο εσύ.`, forgot: T`Γράψε το email σου και θα σου στείλουμε σύνδεσμο για νέο κωδικό.`, new: T`Γράψε τον νέο σου κωδικό.` }[mode];
  const button = { in: T`Είσοδος`, up: T`Δημιουργία λογαριασμού`, forgot: T`Στείλε μου σύνδεσμο`, new: T`Αποθήκευση` }[mode];
  const fresh = mode === 'up' || mode === 'new';
  const link = (to, label) => `<button type="button" class="link" style="display:block;margin:4px 0" data-act="mode" data-id="${to}">${label}</button>`;
  $('#app').innerHTML = `<form class="login" id="login"><h2 style="font-size:28px">${T`Περιουσία`}</h2><p class="soft">${text}</p>
    ${mode === 'new' ? '' : `<label>Email<input name="email" type="email" autocomplete="username" required></label>`}
    ${mode === 'forgot' ? '' : `<label>${fresh ? T`Κωδικός (τουλάχιστον 10 χαρακτήρες)` : T`Κωδικός`}<input name="password" type="password" autocomplete="${fresh ? 'new' : 'current'}-password" minlength="${fresh ? 10 : 1}" required></label>`}
    <p class="err" role="alert" ${note ? '' : 'hidden'}>${esc(note)}</p>
    <button class="main" style="margin-bottom:12px">${button}</button>
    ${mode === 'in' ? link('forgot', T`Ξέχασα τον κωδικό`) + link('up', T`Πρώτη φορά; Φτιάξε λογαριασμό`) : mode === 'new' ? '' : link('in', T`Πίσω στην είσοδο`)}
    ${langHtml()}</form>`;
  $('#login').onsubmit = async e => {
    e.preventDefault();
    const f = e.target, btn = f.querySelector('.main'), err = f.querySelector('.err');
    const email = f.email?.value.trim(), password = f.password?.value;
    btn.disabled = true; err.hidden = true;
    const { data, error } = await (mode === 'in' ? sb.auth.signInWithPassword({ email, password })
      : mode === 'up' ? sb.auth.signUp({ email, password, options: { emailRedirectTo: PAGE } })
      : mode === 'forgot' ? sb.auth.resetPasswordForEmail(email, { redirectTo: PAGE }) : sb.auth.updateUser({ password }));
    btn.disabled = false;
    if (error) { console.error(error); err.textContent = authError(error.code); err.hidden = false; return; }
    if (mode === 'new') { recovering = false; await start(); toast(T`Ο νέος κωδικός αποθηκεύτηκε.`); }
    if (mode === 'forgot' || (mode === 'up' && !data.session)) {
      $('#app').innerHTML = `<div class="login"><h2>${T`Δες το email σου`}</h2><p>${mode === 'up' ? T`Σου στείλαμε έναν σύνδεσμο στο ${esc(email)}. Πάτησέ τον μία φορά και μετά γύρνα εδώ για να μπεις.` : T`Αν υπάρχει λογαριασμός για το ${esc(email)}, θα σου έρθει ένας σύνδεσμος. Πάτησέ τον, γράψε νέο κωδικό και μετά μπες με αυτόν στην εφαρμογή.`}</p><button class="main" data-act="mode" data-id="in">${T`Πάω στην είσοδο`}</button></div>`;
    }
  };
}

let loading = false;
async function start() {
  if (ready || loading) return;
  loading = true;
  $('#app').innerHTML = `<p class="empty">${T`Φορτώνω…`}</p>`;
  try {
    await store.all();
    if (!S.wealth_platforms.length && !S.wealth_trades.length && !S.wealth_snapshots.length) for (const name of ['Revolut', 'Trade Republic', 'Snappi']) await save('wealth_platforms', { name, cash: 0 });
    ready = true; render(); refreshPrices().catch(console.error);
  } catch (e) {
    console.error(e);
    $('#app').innerHTML = `<div class="empty"><p>${T`Δεν φορτώθηκαν τα στοιχεία σου. Έλεγξε τη σύνδεσή σου.`}</p><button class="main" onclick="location.reload()">${T`Δοκίμασε ξανά`}</button></div>`;
  }
  loading = false;
}

function demoData() {
  const P = [['Trade Republic', 1240.5], ['Revolut', 860], ['Snappi', 3500]].map(([name, cash], i) => ({ id: 'p' + i, name, cash, tiers: name === 'Snappi' ? [{ upto: 2000, rate: 1.25 }, { upto: 9000, rate: 1.75 }, { upto: null, rate: 2.25 }] : null }));
  const A = [['etf', 'Vanguard FTSE All-World', 'VWCE.DE', 170.66], ['crypto', 'Bitcoin', 'BTC-EUR', 43700], ['stock', 'Apple', 'AAPL', 320.44]].map(([kind, name, symbol, price], i) => ({ id: 'a' + i, kind, name, symbol, price, price_at: new Date().toISOString() }));
  const T = [], E = [], M = [], cur = thisMonth();
  E.push({ id: 'z', kind: 'income', day: cur + '-01', category: DIVIDENDS, amount: 3.64, note: '', platform_id: 'p2', interest_month: addMonth(cur, -1) + '-01' });
  for (let i = 7; i >= 0; i--) {
    const m = addMonth(cur, -i), day = m + '-01';
    T.push({ id: 't' + i, platform_id: 'p0', asset_id: 'a0', side: 'buy', day, qty: 2, total: 296 + (7 - i) * 5 });
    E.push({ id: 'i' + i, kind: 'income', day, category: 'Μισθός', amount: 1450, note: '' }, { id: 'h' + i, kind: 'expense', day, category: 'Σπίτι', amount: 420, note: 'Ενοίκιο' },
      { id: 's' + i, kind: 'expense', day, category: 'Σούπερ μάρκετ', amount: 210 + i * 9, note: '' }, { id: 'l' + i, kind: 'expense', day, category: 'Λογαριασμοί', amount: 95 + (i % 3) * 14, note: '' }, { id: 'f' + i, kind: 'expense', day, category: 'Φαγητό έξω', amount: 80 + (i % 4) * 17, note: '' });
    if (i) M.push({ month: day, total: 6100 + (7 - i) * 455 + [0, 60, -140, 90, 20, -180, 70][7 - i], gain: [0, 24, -31, 18, 55, -12, 120][7 - i] });
  }
  T.push({ id: 'tb', platform_id: 'p1', asset_id: 'a1', side: 'buy', day: addMonth(cur, -5) + '-10', qty: .02, total: 980 }, { id: 'ts', platform_id: 'p1', asset_id: 'a2', side: 'buy', day: addMonth(cur, -3) + '-12', qty: 2, total: 561 });
  Object.assign(S, { wealth_platforms: P.map(p => p.tiers ? { ...p, accrued: 2.61, accrued_on: today() } : p), wealth_assets: A, wealth_trades: T, wealth_entries: E, wealth_transfers: [{ id: 'm0', from_id: 'p1', to_id: 'p2', day: cur + '-01', amount: 200, note: '' }], wealth_snapshots: M });
}

if (DEMO) { demoData(); start(); }
else sb.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') recovering = true;
  // έξω από το callback, γιατί το supabase-js κρατά κλείδωμα όσο τρέχει
  setTimeout(() => {
    if (session && recovering) { if (login.mode !== 'new') login('new'); return; }
    if (session) start();
    else { TABLES.forEach(t => S[t] = []); checkedAt = 0; if (dlg.open) dlg.close(); login('in', badLink ? T`Ο σύνδεσμος έληξε ή χρησιμοποιήθηκε ήδη. Ζήτησε καινούριο.` : ''); badLink = false; recovering = false; }
  }, 0);
});
