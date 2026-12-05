'use strict';
/* ============================================================
   GLOARO BULK MSG — core: helpers, API, toasts, modals, shell, router,
   command palette. Pages live in pages-*.js.
   ============================================================ */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const icons = () => { if (window.lucide) window.lucide.createIcons({ icons: window.lucide.icons, attrs: { 'stroke-width': 1.75 } }); };
const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

const state = { user: null, mode: 'mock', business: 'GLOARO BULK MSG Demo Store' };

/* ---------- formatting ---------- */
const nf = new Intl.NumberFormat('en-IN');
const fmtNum = (n) => nf.format(Math.round(Number(n) || 0));
const fmtPct = (x, d = 1) => `${((Number(x) || 0) * 100).toFixed(d).replace(/\.0$/, '')}%`;
const ratio = (a, b) => (b ? a / b : 0);
const money = (v, cur = 'INR') => { try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: cur || 'INR', maximumFractionDigits: 2 }).format(v || 0); } catch { return `${cur} ${(+v || 0).toFixed(2)}`; } };
const parseDate = (s) => (s ? new Date(String(s).replace(' ', 'T') + (String(s).includes('Z') || String(s).includes('+') ? '' : 'Z')) : null);
const fmtDateTime = (s) => { const d = parseDate(s); return d ? d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—'; };
const fmtDate = (s) => { const d = parseDate(s); return d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'; };
const fmtTime = (s) => { const d = parseDate(s); return d ? d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '—'; };
function timeAgo(s) {
  const d = parseDate(s); if (!d) return '—';
  const sec = Math.round((Date.now() - d) / 1000);
  if (sec < 45) return 'just now';
  if (sec < 3600) return `${Math.round(sec / 60)} min ago`;
  if (sec < 86400) return `${Math.round(sec / 3600)} h ago`;
  if (sec < 86400 * 7) return `${Math.round(sec / 86400)} d ago`;
  return fmtDate(s);
}
const fmtPhone = (d) => { d = String(d || ''); return d.startsWith('91') && d.length === 12 ? `+91 ${d.slice(2, 7)} ${d.slice(7)}` : d ? '+' + d : ''; };
const initials = (name, fallback = '#') => { const p = String(name || '').trim().split(/\s+/).filter(Boolean); return p.length ? (p[0][0] + (p[1] ? p[1][0] : '')).toUpperCase() : fallback; };
// Avatar fills: blues only, all ≥ 4.5:1 against white initials.
const AV_COLORS = ['#0B3D91', '#1565C0', '#1D4ED8', '#0369A1', '#1E40AF', '#075985', '#0C4A6E', '#1E3A8A'];
const avatarColor = (s) => { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return AV_COLORS[h % AV_COLORS.length]; };
const avatar = (name, seed, size = 34) => `<div class="avatar" style="width:${size}px;height:${size}px;background:${avatarColor(seed || name)}" aria-hidden="true">${esc(initials(name))}</div>`;
const statusChip = (s, label) => `<span class="chip c-${esc(String(s).toLowerCase())}" data-status="${esc(s)}"><span class="dot"></span>${esc(label || (s === 'sending' ? 'sending' : s))}</span>`;
const highlightVars = (text) => esc(text).replace(/\{\{\s*(\d+)\s*\}\}/g, '<span class="var-chip">{{$1}}</span>');

/* ---------- logo ---------- */
const BRAND = 'GLOARO BULK MSG';
// Dark theme uses the white tile, light theme the transparent mark. tile:true forces the tile (always-dark surfaces).
function logoMark(size = 36, { tile = true } = {}) {
  if (tile) return `<img src="/logo-tile.png" width="${size}" height="${size}" alt="" class="brand-tile" style="width:${size}px;height:${size}px" />`;
  return `<span class="brand-logo" style="width:${size}px;height:${size}px" aria-hidden="true"><img src="/logo-tile.png" alt="" class="logo-dark" /><img src="/logo.png" alt="" class="logo-light" /></span>`;
}
const wordmark = (cls = '', twoLine = false) => `<span class="brand-word ${cls}">GLOARO${twoLine ? '<br>' : ' '}<span class="accent">BULK MSG</span></span>`;

/* ---------- API ---------- */
async function api(path, opts = {}) {
  const o = { method: opts.method || (opts.body !== undefined || opts.form ? 'POST' : 'GET'), headers: {}, credentials: 'same-origin' };
  if (opts.form) o.body = opts.form;
  else if (opts.body !== undefined) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(opts.body); }
  let res;
  try { res = await fetch(path, o); } catch { throw new Error('Cannot reach the GLOARO BULK MSG server — is it running?'); }
  let data = null;
  if ((res.headers.get('content-type') || '').includes('json')) data = await res.json().catch(() => null);
  if (res.status === 401 && !path.startsWith('/api/auth/login')) {
    state.user = null;
    if (location.hash !== '#/login') go('#/login');
    const e = new Error(data?.error || 'Please sign in'); e.silent = true; throw e;
  }
  if (!res.ok) throw new Error(data?.error || `Request failed (HTTP ${res.status})`);
  return data;
}
const fail = (e) => { if (!e?.silent) toast(e?.message || 'Something went wrong', 'error'); };

/* ---------- toasts ---------- */
function toast(msg, type = 'success', ms = 3800) {
  const icon = { success: 'circle-check', error: 'circle-alert', info: 'info' }[type] || 'info';
  const color = { success: 'var(--c-delivered)', error: 'var(--c-failed)', info: 'var(--c-sent)' }[type];
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', type === 'error' ? 'alert' : 'status');
  t.innerHTML = `<i data-lucide="${icon}" style="color:${color}"></i><div class="flex-1 min-w-0">${esc(msg)}</div>
    <button class="icon-btn" style="width:22px;height:22px;margin:-2px -4px 0 0" aria-label="Dismiss"><i data-lucide="x"></i></button>`;
  $('#toasts').appendChild(t);
  icons();
  const close = () => { t.classList.add('out'); setTimeout(() => t.remove(), 200); };
  t.querySelector('button').onclick = close;
  setTimeout(close, ms);
}

/* ---------- modals ---------- */
function openModal({ title, body, footer = '', width = 560, onClose } = {}) {
  const prevFocus = document.activeElement;
  const ov = document.createElement('div');
  ov.className = 'overlay';
  ov.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}" style="max-width:${width}px">
    <div class="flex items-center justify-between px-6 pt-5 pb-3">
      <h2 class="text-lg font-semibold">${esc(title)}</h2>
      <button class="icon-btn" data-close aria-label="Close"><i data-lucide="x"></i></button>
    </div>
    <div class="px-6 pb-2 modal-body">${body}</div>
    ${footer ? `<div class="flex justify-end gap-2 px-6 py-4 mt-2 border-t divider modal-foot">${footer}</div>` : '<div class="h-4"></div>'}
  </div>`;
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey, true); onClose && onClose(); prevFocus && prevFocus.focus && prevFocus.focus(); };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
  ov.querySelectorAll('[data-close]').forEach((b) => (b.onclick = close));
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(ov);
  icons();
  setTimeout(() => { const f = ov.querySelector('input, textarea, select, button:not([data-close])'); f && f.focus(); }, 30);
  return { el: ov, close };
}
function confirmDialog(message, { title = 'Are you sure?', confirm = 'Confirm', danger = false } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const m = openModal({
      title, width: 440,
      body: `<p class="muted text-sm leading-relaxed">${esc(message)}</p>`,
      footer: `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${esc(confirm)}</button>`,
      onClose: () => { if (!done) resolve(false); },
    });
    m.el.querySelector('[data-ok]').onclick = () => { done = true; m.close(); resolve(true); };
    setTimeout(() => m.el.querySelector('[data-ok]').focus(), 40);
  });
}
async function withBusy(btn, fn) {
  if (!btn) return fn();
  const html = btn.innerHTML; btn.disabled = true;
  btn.innerHTML = `<i data-lucide="loader-circle" class="animate-spin"></i>${btn.dataset.busy || 'Working…'}`; icons();
  try { return await fn(); } finally { if (btn.isConnected) { btn.disabled = false; btn.innerHTML = html; icons(); } }
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  toast('Copied to clipboard', 'success', 1800);
}

/* ---------- animation helpers ---------- */
function countUp(el, to, { fmt = fmtNum, dur = 900, from } = {}) {
  if (!el) return;
  const start = from ?? (Number(el.dataset.val) || 0);
  el.dataset.val = to;
  if (reduceMotion() || start === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = (t) => {
    const p = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(start + (to - start) * e);
    if (p < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function sparkline(values, color, w = 120, h = 30) {
  const v = values && values.length ? values : [0, 0];
  const max = Math.max(...v), min = Math.min(...v);
  const span = max - min || 1;
  const pts = v.map((y, i) => [(i / (v.length - 1)) * w, h - 3 - ((y - min) / span) * (h - 6)]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const id = 'sp' + Math.random().toString(36).slice(2, 8);
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" class="w-full" style="height:${h}px" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${color};stop-opacity:.3"/><stop offset="1" style="stop-color:${color};stop-opacity:0"/></linearGradient></defs>
    <path d="${d} L${w} ${h} L0 ${h} Z" fill="url(#${id})"/>
    <path d="${d}" fill="none" style="stroke:${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
  </svg>`;
}
function skeletonRows(n = 5, h = 18) {
  return Array.from({ length: n }, () => `<div class="skel" style="height:${h}px;margin:14px 0"></div>`).join('');
}
function emptyState({ icon = 'inbox', title, text, cta = '', art = 'default' }) {
  const arts = {
    default: `<svg width="132" height="96" viewBox="0 0 132 96" fill="none" aria-hidden="true"><defs><linearGradient id="eg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#38BDF8"/><stop offset="1" stop-color="#1D4ED8"/></linearGradient></defs>
      <rect x="18" y="14" width="96" height="68" rx="14" fill="var(--surface-2)" stroke="var(--border-strong)"/><rect x="30" y="30" width="48" height="8" rx="4" fill="url(#eg)" opacity=".8"/><rect x="30" y="46" width="72" height="6" rx="3" fill="var(--surface-3)"/><rect x="30" y="58" width="56" height="6" rx="3" fill="var(--surface-3)"/>
      <circle cx="106" cy="20" r="12" fill="url(#eg)" opacity=".9"/><path d="M101 20h10M106 15v10" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    chat: `<svg width="132" height="96" viewBox="0 0 132 96" fill="none" aria-hidden="true"><defs><linearGradient id="eg2" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#38BDF8"/><stop offset="1" stop-color="#1D4ED8"/></linearGradient></defs>
      <rect x="14" y="18" width="70" height="40" rx="12" fill="var(--surface-2)" stroke="var(--border-strong)"/><rect x="24" y="30" width="44" height="6" rx="3" fill="var(--surface-3)"/><rect x="24" y="41" width="30" height="6" rx="3" fill="var(--surface-3)"/>
      <rect x="50" y="46" width="68" height="34" rx="12" fill="url(#eg2)" opacity=".85"/><rect x="60" y="57" width="40" height="5" rx="2.5" fill="#0A0B14" opacity=".55"/><rect x="60" y="66" width="26" height="5" rx="2.5" fill="#0A0B14" opacity=".4"/></svg>`,
    people: `<svg width="132" height="96" viewBox="0 0 132 96" fill="none" aria-hidden="true"><defs><linearGradient id="eg3" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#38BDF8"/><stop offset="1" stop-color="#1D4ED8"/></linearGradient></defs>
      <circle cx="44" cy="38" r="14" fill="var(--surface-3)"/><rect x="22" y="58" width="44" height="22" rx="11" fill="var(--surface-2)" stroke="var(--border-strong)"/>
      <circle cx="88" cy="34" r="16" fill="url(#eg3)" opacity=".9"/><rect x="62" y="56" width="52" height="26" rx="13" fill="url(#eg3)" opacity=".55"/></svg>`,
  };
  return `<div class="flex flex-col items-center text-center py-12 px-6 fade-in">
    ${arts[art] || arts.default}
    <h3 class="mt-4 text-base font-semibold">${esc(title)}</h3>
    <p class="muted text-sm mt-1 max-w-sm">${esc(text)}</p>
    ${cta ? `<div class="mt-5">${cta}</div>` : ''}
  </div>`;
}
function pager(total, page, size, id = 'pg') {
  const pages = Math.max(1, Math.ceil(total / size));
  const from = total ? (page - 1) * size + 1 : 0;
  return `<div class="flex items-center justify-between gap-3 px-4 py-3 border-t divider text-sm" id="${id}">
    <span class="faint tnum">${from}–${Math.min(total, page * size)} of ${fmtNum(total)}</span>
    <div class="flex gap-2">
      <button class="btn btn-ghost btn-sm" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="Previous page"><i data-lucide="chevron-left"></i></button>
      <span class="faint tnum self-center">${page} / ${pages}</span>
      <button class="btn btn-ghost btn-sm" data-page="${page + 1}" ${page >= pages ? 'disabled' : ''} aria-label="Next page"><i data-lucide="chevron-right"></i></button>
    </div></div>`;
}

/* ---------- theme ---------- */
function currentTheme() { return document.documentElement.getAttribute('data-theme') || 'light'; }
function toggleTheme() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('gbm-theme', next); } catch { /* ignore */ }
  const b = $('#themeBtn');
  if (b) { b.innerHTML = `<i data-lucide="${next === 'dark' ? 'sun' : 'moon'}"></i>`; b.setAttribute('aria-label', `Switch to ${next === 'dark' ? 'light' : 'dark'} theme`); icons(); }
  window.dispatchEvent(new Event('themechange'));
}

/* ---------- shell ---------- */
const NAV = [
  { group: 'Overview' },
  { key: 'dashboard', href: '#/dashboard', icon: 'layout-dashboard', label: 'Dashboard' },
  { group: 'Engage' },
  { key: 'campaigns', href: '#/campaigns', icon: 'megaphone', label: 'Campaigns' },
  { key: 'inbox', href: '#/inbox', icon: 'inbox', label: 'Inbox' },
  { key: 'auto-replies', href: '#/auto-replies', icon: 'bot', label: 'Auto-replies' },
  { group: 'Audience' },
  { key: 'contacts', href: '#/contacts', icon: 'users', label: 'Contacts' },
  { key: 'templates', href: '#/templates', icon: 'file-text', label: 'Templates' },
  { group: 'System' },
  { key: 'settings', href: '#/settings', icon: 'settings', label: 'Settings' },
];
function modeBadge() {
  const label = { mock: 'Mock mode', direct: 'Live · Meta', n8n: 'n8n relay' }[state.mode] || state.mode;
  return `<a href="#/settings" class="mode-badge mode-${state.mode}" id="modeBadge" title="Active send mode — change in Settings"><span class="dot"></span><span class="hidden sm:inline">${esc(label)}</span><span class="sm:hidden">${esc(state.mode)}</span></a>`;
}
function setMode(m) { state.mode = m; const b = $('#modeBadge'); if (b) { b.outerHTML = modeBadge(); } }

function ensureShell() {
  if ($('#page')) return;
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
  $('#app').innerHTML = `
  <div class="app-shell">
    <aside class="sidebar" aria-label="Main navigation">
      <a href="#/dashboard" class="flex items-center gap-2.5 px-1.5 mb-3 h-11 lg:justify-start justify-center" aria-label="GLOARO BULK MSG home">${logoMark(36)}<span class="hide-collapsed">${wordmark('', true)}</span></a>
      <nav class="flex-1 overflow-y-auto scroll-thin -mx-1 px-1">
        ${NAV.map((n) => n.group ? `<div class="nav-group">${n.group}</div>` :
          `<a href="${n.href}" class="nav-item" data-nav="${n.key}" title="${n.label}"><i data-lucide="${n.icon}"></i><span class="hide-collapsed">${n.label}</span></a>`).join('')}
        <a href="#/campaigns/new" class="btn btn-white w-full mt-5 hide-collapsed"><i data-lucide="send"></i>New campaign</a>
        <a href="#/campaigns/new" class="nav-item nav-cta mt-4 lg:hidden" title="New campaign" aria-label="New campaign"><i data-lucide="send"></i></a>
      </nav>
      <div class="pt-3 mt-3 border-t divider flex items-center gap-2.5">
        <div class="hide-collapsed side-user flex items-center gap-2.5 min-w-0 flex-1 px-1">
          ${avatar(state.user?.name || 'Admin', 'admin', 32)}
          <div class="min-w-0"><div class="text-sm font-medium truncate">${esc(state.user?.name || 'Admin')}</div><div class="text-xs sub truncate">${esc(state.user?.email || '')}</div></div>
        </div>
        <button class="icon-btn mx-auto" id="logoutBtn" title="Sign out" aria-label="Sign out"><i data-lucide="log-out"></i></button>
      </div>
    </aside>
    <div class="main">
      <header class="topbar">
        <div class="flex items-center gap-2 min-w-0"><span class="brand-word text-xs faint hidden md:inline">${BRAND}</span><i data-lucide="chevron-right" class="faint hidden md:inline-block" style="width:14px;height:14px;flex-shrink:0"></i><h1 id="pageTitle" class="text-lg font-semibold truncate min-w-0">Dashboard</h1></div>
        <div class="flex-1"></div>
        <button id="paletteBtn" class="btn btn-ghost btn-sm hidden md:inline-flex" style="min-width:220px;justify-content:flex-start" aria-label="Open command palette">
          <i data-lucide="search"></i><span class="faint">Search or jump to…</span><span class="ml-auto kbd">${isMac ? '⌘' : 'Ctrl'} K</span>
        </button>
        <button class="icon-btn md:hidden" id="paletteBtn2" aria-label="Open command palette"><i data-lucide="search"></i></button>
        ${modeBadge()}
        <button class="icon-btn" id="themeBtn" aria-label="Switch to ${currentTheme() === 'dark' ? 'light' : 'dark'} theme"><i data-lucide="${currentTheme() === 'dark' ? 'sun' : 'moon'}"></i></button>
      </header>
      <main id="page" class="content" tabindex="-1"></main>
    </div>
  </div>`;
  $('#themeBtn').onclick = toggleTheme;
  $('#paletteBtn').onclick = openPalette;
  $('#paletteBtn2').onclick = openPalette;
  $('#logoutBtn').onclick = logout;
  icons();
}
async function logout() {
  try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
  state.user = null; go('#/login');
}

/* ---------- router ---------- */
const ROUTES = [];
function route(re, key, title, fn) { ROUTES.push({ re, key, title, fn }); }
let cleanups = [];
const onLeave = (fn) => cleanups.push(fn);
let navSeq = 0;
function go(hash) { if (location.hash === hash) router(); else location.hash = hash; }

async function router() {
  cleanups.forEach((f) => { try { f(); } catch { /* ignore */ } });
  cleanups = [];
  const seq = ++navSeq;
  const hash = location.hash || '#/dashboard';
  if (hash === '#/login') { $('#page') && ($('#app').innerHTML = ''); return window.pageLogin(); }
  if (!state.user) {
    try {
      const me = await api('/api/auth/me');
      state.user = me.user; state.mode = me.mode; state.business = me.business_name;
    } catch { if (seq === navSeq) go('#/login'); return; }
  }
  if (seq !== navSeq) return;
  ensureShell();
  const r = ROUTES.find((x) => x.re.test(hash)) || ROUTES[0];
  const params = hash.match(r.re)?.slice(1) || [];
  $$('.nav-item').forEach((a) => a.classList.toggle('active', a.dataset.nav === r.key));
  $('#pageTitle').textContent = typeof r.title === 'function' ? r.title(params) : r.title;
  document.title = `${$('#pageTitle').textContent} · ${BRAND}`;
  const host = $('#page');
  host.innerHTML = '';
  const el = document.createElement('div');
  el.className = 'page-enter';
  host.appendChild(el);
  window.scrollTo(0, 0);
  try { await r.fn(el, ...params); } catch (e) { fail(e); }
  icons();
}
window.addEventListener('hashchange', router);

/* ---------- command palette ---------- */
function paletteItems() {
  const nav = NAV.filter((n) => n.key).map((n) => ({ icon: n.icon, label: `Go to ${n.label}`, hint: 'Page', run: () => go(n.href) }));
  const modes = ['mock', 'direct', 'n8n'].filter((m) => m !== state.mode).map((m) => ({
    icon: 'zap', label: `Switch to ${m} mode`, hint: 'Action',
    run: async () => { try { await api('/api/settings', { method: 'PUT', body: { send_mode: m } }); setMode(m); toast(`Send mode switched to ${m}`); if (location.hash === '#/settings') router(); } catch (e) { fail(e); } },
  }));
  return [
    { icon: 'send', label: 'New campaign', hint: 'Action', run: () => go('#/campaigns/new') },
    { icon: 'cloud-upload', label: 'Upload contacts', hint: 'Action', run: () => { sessionStorage.setItem('gloaro-open-upload', '1'); go('#/contacts'); } },
    { icon: 'file-text', label: 'Add template', hint: 'Action', run: () => { sessionStorage.setItem('gloaro-new-template', '1'); go('#/templates'); } },
    ...modes,
    { icon: currentTheme() === 'dark' ? 'sun' : 'moon', label: `Switch to ${currentTheme() === 'dark' ? 'light' : 'dark'} theme`, hint: 'Action', run: toggleTheme },
    ...nav,
    { icon: 'log-out', label: 'Sign out', hint: 'Action', run: logout },
  ];
}
function openPalette() {
  if ($('#palette') || !state.user) return;
  const items = paletteItems();
  let sel = 0, filtered = items;
  const ov = document.createElement('div');
  ov.className = 'overlay'; ov.id = 'palette';
  ov.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="Command palette" style="max-width:600px">
    <div class="flex items-center gap-3 px-4 border-b divider"><i data-lucide="search" class="faint" style="width:18px"></i>
      <input class="flex-1 bg-transparent h-14 outline-none text-base" style="color:var(--text)" placeholder="Type a command or page…" aria-label="Search commands" id="palIn" autocomplete="off"/>
      <span class="kbd">Esc</span></div>
    <div class="p-2 max-h-[55vh] overflow-y-auto scroll-thin" id="palList" role="listbox"></div></div>`;
  document.body.appendChild(ov);
  const input = $('#palIn'), list = $('#palList');
  const draw = () => {
    list.innerHTML = filtered.length ? filtered.map((it, i) => `<div class="pal-item ${i === sel ? 'sel' : ''}" role="option" aria-selected="${i === sel}" data-i="${i}">
      <i data-lucide="${it.icon}"></i><span class="flex-1">${esc(it.label)}</span><span class="text-xs faint">${it.hint}</span></div>`).join('')
      : '<div class="p-6 text-center faint text-sm">No matching commands</div>';
    icons();
    list.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
  };
  const close = () => { ov.remove(); document.removeEventListener('keydown', key, true); };
  const run = (i) => { const it = filtered[i]; if (!it) return; close(); it.run(); };
  const key = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(filtered.length - 1, sel + 1); draw(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(sel); }
  };
  input.oninput = () => {
    const q = input.value.toLowerCase().trim();
    filtered = q ? items.filter((it) => q.split(/\s+/).every((w) => it.label.toLowerCase().includes(w))) : items;
    sel = 0; draw();
  };
  list.onclick = (e) => { const r = e.target.closest('[data-i]'); if (r) run(+r.dataset.i); };
  list.onmousemove = (e) => { const r = e.target.closest('[data-i]'); if (r && +r.dataset.i !== sel) { sel = +r.dataset.i; draw(); } };
  ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
  document.addEventListener('keydown', key, true);
  draw(); input.focus();
}
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#palette') ? $('#palette').remove() : openPalette(); }
});

/* ---------- boot ---------- */
window.addEventListener('DOMContentLoaded', () => {
  if (!window.tailwind || !window.lucide) console.warn('CDN assets missing — check your internet connection');
  router();
});
