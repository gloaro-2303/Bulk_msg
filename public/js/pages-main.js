'use strict';
/* Login · Dashboard · Campaigns · Campaign live view · New campaign wizard */

/* ================= LOGIN ================= */
window.pageLogin = function pageLogin() {
  const props = [
    { icon: 'zap', title: 'Launch in one click', text: 'Send approved WhatsApp templates to thousands of customers in seconds — throttled, retried and tracked.' },
    { icon: 'activity', title: 'Watch every message land', text: 'Sent, delivered and read receipts stream in live, so you know exactly who saw your offer.' },
    { icon: 'bot', title: 'Replies on autopilot', text: 'Keyword auto-replies and STOP opt-outs are handled for you, around the clock.' },
  ];
  $('#app').innerHTML = `
  <div class="min-h-screen grid lg:grid-cols-2">
    <section class="login-left hidden lg:flex flex-col justify-between p-12" aria-hidden="false">
      <div class="aurora" style="position:absolute"><div class="orb violet"></div><div class="orb teal"></div></div>
      <div class="relative flex items-center gap-3">${logoMark(44, true)}${wordmark('text-2xl')}</div>
      <div class="relative max-w-lg">
        <h2 class="font-display text-5xl font-semibold leading-[1.1] tracking-tight">One click.<br><span class="grad-text">Every customer.</span></h2>
        <p class="mt-5 text-lg" style="color:#B8BED0">Bulk WhatsApp campaigns that feel personal — built for Indian businesses that talk to customers at scale.</p>
        <div class="mt-10 glass p-6 min-h-[150px]" style="background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.1)">
          <div id="prop" class="prop flex gap-4">
            <div class="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style="background:var(--grad);color:#0A0B14"><i data-lucide="${props[0].icon}"></i></div>
            <div><div class="font-semibold text-lg" id="propT">${props[0].title}</div><p class="mt-1 text-sm leading-relaxed" style="color:#B8BED0" id="propX">${props[0].text}</p></div>
          </div>
          <div class="flex gap-2 mt-5" id="propDots">${props.map((_, i) => `<span class="h-1.5 rounded-full transition-all duration-300" style="width:${i ? 8 : 26}px;background:${i ? 'rgba(255,255,255,.25)' : 'var(--grad)'}"></span>`).join('')}</div>
        </div>
      </div>
      <div class="relative text-sm" style="color:#9AA1B6">Meta WhatsApp Cloud API · SMS coming in Phase 2</div>
    </section>
    <section class="flex items-center justify-center p-6 relative">
      <form id="loginForm" class="glass w-full max-w-md p-8 sm:p-10 page-enter" novalidate>
        <div class="flex items-center gap-3 lg:hidden mb-6">${logoMark(38, true)}${wordmark('text-2xl')}</div>
        <h1 class="text-2xl font-semibold">Welcome back</h1>
        <p class="muted mt-1 text-sm">Sign in to your Gloaro workspace</p>
        <div class="mt-7 space-y-4">
          <div><label class="label" for="em">Email</label><input id="em" class="input" type="email" autocomplete="username" value="admin@demo.com" required /></div>
          <div><label class="label" for="pw">Password</label>
            <div class="relative"><input id="pw" class="input pr-11" type="password" autocomplete="current-password" value="admin123" required />
            <button type="button" class="icon-btn absolute right-1 top-1/2 -translate-y-1/2" id="pwT" aria-label="Show password" style="width:32px;height:32px"><i data-lucide="eye"></i></button></div></div>
        </div>
        <p id="loginErr" class="text-sm mt-3 hidden" style="color:var(--c-failed)" role="alert"></p>
        <button class="btn btn-primary w-full mt-6 h-11 text-[15px]" id="loginBtn" data-busy="Signing in…"><span>Sign in</span><i data-lucide="arrow-right"></i></button>
        <div class="mt-6 p-3 rounded-xl text-xs flex gap-2 items-start" style="background:var(--surface-2);border:1px solid var(--border)">
          <i data-lucide="info" style="width:15px;height:15px;color:var(--c-sent);flex-shrink:0;margin-top:1px"></i>
          <span class="muted">Demo credentials are prefilled: <b style="color:var(--text)">admin@demo.com</b> / <b style="color:var(--text)">admin123</b></span>
        </div>
      </form>
    </section>
  </div>`;
  icons();
  document.title = 'Sign in · Gloaro';
  $('#pwT').onclick = () => { const p = $('#pw'); p.type = p.type === 'password' ? 'text' : 'password'; $('#pwT').innerHTML = `<i data-lucide="${p.type === 'password' ? 'eye' : 'eye-off'}"></i>`; icons(); };
  $('#loginForm').onsubmit = async (e) => {
    e.preventDefault();
    const email = $('#em').value.trim(), password = $('#pw').value;
    const err = $('#loginErr');
    if (!email || !password) { err.textContent = 'Please enter your email and password.'; err.classList.remove('hidden'); return; }
    err.classList.add('hidden');
    await withBusy($('#loginBtn'), async () => {
      try {
        const r = await api('/api/auth/login', { body: { email, password } });
        state.user = null; // refetch /me
        $('#app').innerHTML = '';
        toast(`Welcome back, ${r.user.name || 'Admin'}`);
        go('#/dashboard');
      } catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); }
    });
  };
  // rotate value props
  let i = 0;
  const tick = setInterval(() => {
    const box = $('#prop'); if (!box) return clearInterval(tick);
    box.classList.add('hide');
    setTimeout(() => {
      i = (i + 1) % props.length;
      $('#propT').textContent = props[i].title; $('#propX').textContent = props[i].text;
      box.querySelector('div').innerHTML = `<i data-lucide="${props[i].icon}"></i>`; icons();
      $$('#propDots span').forEach((d, j) => { d.style.width = j === i ? '26px' : '8px'; d.style.background = j === i ? 'var(--grad)' : 'rgba(255,255,255,.25)'; });
      box.classList.remove('hide');
    }, reduceMotion() ? 0 : 450);
  }, 4200);
};

/* ================= DASHBOARD ================= */
function greeting() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }

route(/^#\/dashboard$/, 'dashboard', 'Dashboard', async (el) => {
  el.innerHTML = `
    <div class="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div><h2 class="text-2xl font-semibold">${greeting()}, ${esc((state.user?.name || 'Admin').split(' ')[0])}</h2>
        <p class="muted text-sm mt-1">Here's how ${esc(state.business)} is reaching customers this week.</p></div>
      <a href="#/campaigns/new" class="btn btn-primary"><i data-lucide="send"></i>New campaign</a>
    </div>
    <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4" id="stats">${Array.from({ length: 6 }, () => `<div class="glass stat"><div class="skel" style="height:30px;width:30px"></div><div class="skel" style="height:12px;width:60%"></div><div class="skel" style="height:28px;width:70%"></div><div class="skel" style="height:30px"></div></div>`).join('')}</div>
    <div class="grid grid-cols-1 xl:grid-cols-3 gap-4 mt-4">
      <div class="glass p-5 xl:col-span-2 min-w-0">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div><h3 class="font-semibold">Messages · last 7 days</h3><p class="text-xs faint mt-0.5">Daily sent, delivered and read</p></div>
          <div class="flex gap-3 text-xs muted" id="legend"></div>
        </div>
        <div class="relative" style="height:260px"><canvas id="chart7" aria-label="Messages over the last 7 days" role="img"></canvas><div id="chartSk" class="skel absolute inset-0"></div></div>
      </div>
      <div class="glass p-5 min-w-0">
        <h3 class="font-semibold">Delivery funnel</h3><p class="text-xs faint mt-0.5">All campaigns · Sent → Replied</p>
        <div id="funnel" class="mt-5 space-y-3">${skeletonRows(4, 40)}</div>
      </div>
    </div>
    <div class="glass mt-4 min-w-0">
      <div class="flex items-center justify-between px-5 pt-5 pb-3"><h3 class="font-semibold">Recent campaigns</h3><a href="#/campaigns" class="text-sm muted hover:underline">View all</a></div>
      <div id="recent" class="px-5 pb-4">${skeletonRows(4)}</div>
    </div>`;
  icons();
  const d = await api('/api/dashboard');
  if (!el.isConnected) return;
  const s = d.stats;
  const daySent = d.series.map((x) => x.sent);
  const cards = [
    { label: 'Total contacts', icon: 'users', val: s.contacts, spark: d.contactSeries, color: cssVar('--c-sent'), sub: `${fmtNum(s.optedOut)} opted out` },
    { label: 'Campaigns', icon: 'megaphone', val: s.campaigns, spark: d.campaignSeries, color: '#8B6CFF', sub: 'all time' },
    { label: 'Messages sent', icon: 'send', val: s.sent, spark: daySent, color: cssVar('--c-sent'), sub: `${fmtNum(daySent.reduce((a, b) => a + b, 0))} this week` },
    { label: 'Delivery rate', icon: 'check-check', val: s.deliveryRate, pct: true, key: true, spark: d.series.map((x) => ratio(x.delivered, x.sent)), color: cssVar('--c-delivered'), sub: `${fmtNum(s.delivered)} delivered` },
    { label: 'Read rate', icon: 'eye', val: s.readRate, pct: true, key: true, spark: d.series.map((x) => ratio(x.read, x.delivered)), color: cssVar('--c-read'), sub: `${fmtNum(s.read)} read` },
    { label: 'Failed', icon: 'circle-alert', val: s.failed, spark: d.series.map((x) => x.failed), color: cssVar('--c-failed'), sub: fmtPct(ratio(s.failed, s.sent)) + ' of sent' },
  ];
  $('#stats').innerHTML = cards.map((c, i) => `
    <div class="glass stat fade-in" style="animation-delay:${i * 40}ms">
      <div class="flex items-center justify-between"><span class="text-xs font-medium muted">${c.label}</span><span class="ico"><i data-lucide="${c.icon}"></i></span></div>
      <div class="num ${c.key ? 'grad-text' : ''}" data-count="${i}">0</div>
      <div class="text-xs faint truncate">${c.sub}</div>
      <div class="mt-1">${sparkline(c.spark, c.color)}</div>
    </div>`).join('');
  icons();
  cards.forEach((c, i) => countUp($(`[data-count="${i}"]`, el), c.val, { from: 0, fmt: c.pct ? (v) => fmtPct(v) : fmtNum, dur: 1100 }));

  // Funnel
  const top = d.funnel[0].value || 1;
  $('#funnel').innerHTML = d.funnel.map((f, i) => {
    const p = ratio(f.value, top);
    const w = Math.max(38, 100 - i * 18);
    const prev = i ? d.funnel[i - 1].value : null;
    return `<div>
      <div class="funnel-bar" style="width:${reduceMotion() ? w : 30}%;opacity:${1 - i * 0.12}" data-w="${w}"><span>${f.label}</span><span class="num">${fmtNum(f.value)}</span></div>
      <div class="text-center text-xs faint mt-1 tnum">${i === 0 ? '100% of sent' : `${fmtPct(p)} of sent · ${fmtPct(ratio(f.value, prev))} step`}</div></div>`;
  }).join('');
  requestAnimationFrame(() => setTimeout(() => $$('#funnel .funnel-bar').forEach((b) => (b.style.width = b.dataset.w + '%')), 60));

  // Chart
  drawChart(d.series);
  const redraw = () => drawChart(d.series);
  window.addEventListener('themechange', redraw);
  onLeave(() => window.removeEventListener('themechange', redraw));

  // Recent campaigns
  $('#recent').innerHTML = d.recent.length ? campaignTable(d.recent, true)
    : emptyState({ title: 'No campaigns yet', text: 'Your first WhatsApp campaign is four quick steps away.', cta: '<a href="#/campaigns/new" class="btn btn-primary"><i data-lucide="send"></i>Create campaign</a>' });
  icons();
});

let chart7;
function drawChart(series) {
  const cv = $('#chart7'); if (!cv || !window.Chart) { $('#chartSk')?.remove(); return; }
  $('#chartSk')?.remove();
  chart7 && chart7.destroy();
  const ctx = cv.getContext('2d');
  const cols = { sent: cssVar('--c-sent'), delivered: cssVar('--c-delivered'), read: cssVar('--c-read') };
  const grad = (c) => { const g = ctx.createLinearGradient(0, 0, 0, 260); g.addColorStop(0, c + '55'); g.addColorStop(1, c + '00'); return g; };
  const labels = series.map((x) => parseDate(x.date + ' 12:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }));
  const ds = (key, label) => ({ label, data: series.map((x) => x[key]), borderColor: cols[key], backgroundColor: grad(cols[key]), fill: true, cubicInterpolationMode: 'monotone', tension: 0.4, borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 5, pointBackgroundColor: cols[key] });
  const glow = { id: 'glow', beforeDatasetDraw(c, a) { const x = c.ctx; x.save(); x.shadowColor = a.meta.dataset.options.borderColor; x.shadowBlur = 14; }, afterDatasetDraw(c) { c.ctx.restore(); } };
  chart7 = new Chart(cv, {
    type: 'line',
    data: { labels, datasets: [ds('sent', 'Sent'), ds('delivered', 'Delivered'), ds('read', 'Read')] },
    plugins: [glow],
    options: {
      responsive: true, maintainAspectRatio: false, animation: reduceMotion() ? false : { duration: 900, easing: 'easeOutCubic' },
      animations: { x: { duration: 0 } }, transitions: { resize: { animation: { duration: 0 } } },
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { display: false }, tooltip: { backgroundColor: cssVar('--surface-solid'), titleColor: cssVar('--text'), bodyColor: cssVar('--muted'), borderColor: cssVar('--border-strong'), borderWidth: 1, padding: 10, boxPadding: 4, usePointStyle: true } },
      scales: {
        x: { grid: { display: false }, ticks: { color: cssVar('--faint'), font: { family: 'Inter', size: 11 } }, border: { display: false } },
        y: { beginAtZero: true, grid: { color: cssVar('--grid') }, ticks: { color: cssVar('--faint'), font: { family: 'Inter', size: 11 }, precision: 0, maxTicksLimit: 5 }, border: { display: false } },
      },
    },
  });
  $('#legend').innerHTML = Object.entries({ Sent: cols.sent, Delivered: cols.delivered, Read: cols.read }).map(([k, c]) => `<span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full" style="background:${c};box-shadow:0 0 8px ${c}"></span>${k}</span>`).join('');
  onLeave(() => { chart7 && chart7.destroy(); chart7 = null; });
}

function campaignTable(rows, compact = false) {
  return `<div class="tbl-wrap"><table class="tbl">
    <thead><tr><th>Campaign</th><th>Status</th><th class="text-right">Recipients</th><th style="min-width:140px">Delivered</th><th class="text-right">Read</th>${compact ? '' : '<th class="text-right">Failed</th>'}<th>${compact ? 'Created' : 'Date'}</th></tr></thead>
    <tbody>${rows.map((c) => {
      const dr = ratio(c.delivered_count, c.sent_count);
      return `<tr class="cursor-pointer" data-href="#/campaigns/${c.id}">
        <td><a href="#/campaigns/${c.id}" class="font-medium hover:underline">${esc(c.name)}</a><div class="text-xs faint mt-0.5">${esc(c.template_name || '—')} · ${esc(c.list_name || '—')}</div></td>
        <td>${statusChip(c.status)}</td>
        <td class="text-right tnum">${fmtNum(c.total)}</td>
        <td><div class="flex items-center gap-2"><div class="h-1.5 flex-1 rounded-full overflow-hidden" style="background:var(--surface-3);min-width:60px"><div class="h-full rounded-full" style="width:${dr * 100}%;background:var(--grad)"></div></div><span class="text-xs tnum muted w-10 text-right">${fmtPct(dr, 0)}</span></div></td>
        <td class="text-right tnum">${fmtPct(ratio(c.read_count, c.delivered_count), 0)}</td>
        ${compact ? '' : `<td class="text-right tnum" style="color:${c.failed_count ? 'var(--c-failed)' : 'inherit'}">${fmtNum(c.failed_count)}</td>`}
        <td class="text-sm muted whitespace-nowrap">${c.status === 'scheduled' ? `<span title="Scheduled">${fmtDateTime(c.scheduled_at)}</span>` : fmtDate(c.created_at)}</td></tr>`;
    }).join('')}</tbody></table></div>`;
}
document.addEventListener('click', (e) => {
  const tr = e.target.closest('tr[data-href]');
  if (tr && !e.target.closest('a,button,input,label')) go(tr.dataset.href);
});

/* ================= CAMPAIGNS LIST ================= */
route(/^#\/campaigns$/, 'campaigns', 'Campaigns', async (el) => {
  el.innerHTML = `<div class="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div><h2 class="text-2xl font-semibold">Campaigns</h2><p class="muted text-sm mt-1">Every broadcast, its delivery and engagement.</p></div>
      <a href="#/campaigns/new" class="btn btn-primary"><i data-lucide="send"></i>New campaign</a></div>
    <div class="glass" id="list"><div class="px-5 py-2">${skeletonRows(6)}</div></div>`;
  icons();
  const rows = await api('/api/campaigns');
  if (!el.isConnected) return;
  $('#list').innerHTML = rows.length ? `<div class="p-2">${campaignTable(rows)}</div>`
    : emptyState({ title: 'No campaigns yet', text: 'Pick a contact list and an approved template — Gloaro does the rest.', cta: '<a href="#/campaigns/new" class="btn btn-primary"><i data-lucide="send"></i>Create your first campaign</a>' });
  icons();
});

/* ================= CAMPAIGN LIVE VIEW ================= */
route(/^#\/campaigns\/(\d+)$/, 'campaigns', 'Campaign', async (el, id) => {
  el.innerHTML = `<div class="skel mb-4" style="height:28px;width:40%"></div><div class="grid lg:grid-cols-5 gap-4"><div class="glass p-6 lg:col-span-2" style="height:420px"><div class="skel mx-auto rounded-full" style="width:220px;height:220px"></div></div><div class="glass p-6 lg:col-span-3">${skeletonRows(8, 30)}</div></div>`;
  let c;
  try { c = await api(`/api/campaigns/${id}`); } catch (e) {
    el.innerHTML = emptyState({ title: 'Campaign not found', text: e.message, cta: '<a href="#/campaigns" class="btn btn-ghost">Back to campaigns</a>' }); icons(); return;
  }
  if (!el.isConnected) return;
  $('#pageTitle').textContent = c.name;
  document.title = `${c.name} · Gloaro`;
  const R = 96, CIRC = 2 * Math.PI * R, R2 = 80, CIRC2 = 2 * Math.PI * R2;
  let status = c.status, stats = c.stats, celebrated = c.status === 'completed';
  let filter = '', page = 1;

  el.innerHTML = `
    <a href="#/campaigns" class="inline-flex items-center gap-1 text-sm muted hover:underline mb-3"><i data-lucide="arrow-left" style="width:15px"></i>All campaigns</a>
    <div class="flex flex-wrap items-start justify-between gap-4 mb-5">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-3"><h2 class="text-2xl font-semibold truncate">${esc(c.name)}</h2><span id="cStatus">${statusChip(status)}</span></div>
        <div class="flex flex-wrap gap-x-5 gap-y-1 mt-2 text-sm muted">
          <span class="flex items-center gap-1.5"><i data-lucide="message-circle" style="width:15px"></i>WhatsApp</span>
          <span class="flex items-center gap-1.5"><i data-lucide="file-text" style="width:15px"></i>${esc(c.template_name || 'deleted template')}</span>
          <span class="flex items-center gap-1.5"><i data-lucide="users" style="width:15px"></i>${esc(c.list_name || 'deleted list')}</span>
          <span class="flex items-center gap-1.5"><i data-lucide="clock" style="width:15px"></i>${c.status === 'scheduled' ? 'Scheduled ' + fmtDateTime(c.scheduled_at) : 'Created ' + fmtDateTime(c.created_at)}</span>
        </div>
      </div>
      <div class="flex flex-wrap gap-2" id="cActions"></div>
    </div>
    <div id="summary"></div>
    <div class="grid grid-cols-1 lg:grid-cols-5 gap-4">
      <div class="glass p-6 lg:col-span-2 flex flex-col items-center min-w-0">
        <div class="ring-wrap" role="img" aria-label="Campaign progress">
          <svg width="220" height="220" viewBox="0 0 220 220">
            <defs><linearGradient id="ringG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8B6CFF"/><stop offset="1" stop-color="#22D3A6"/></linearGradient></defs>
            <circle cx="110" cy="110" r="${R}" fill="none" stroke="var(--surface-3)" stroke-width="14"/>
            <circle class="ring-fg" id="ringFg" cx="110" cy="110" r="${R}" fill="none" stroke="url(#ringG)" stroke-width="14" stroke-linecap="round" stroke-dasharray="${CIRC}" stroke-dashoffset="${CIRC}"/>
            <circle cx="110" cy="110" r="${R2}" fill="none" stroke="var(--surface-2)" stroke-width="5"/>
            <circle class="ring-fg" id="ringIn" cx="110" cy="110" r="${R2}" fill="none" stroke="var(--c-read)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${CIRC2}" stroke-dashoffset="${CIRC2}" style="filter:none"/>
          </svg>
          <div class="absolute inset-0 flex flex-col items-center justify-center">
            <div class="num text-5xl font-semibold grad-text" id="ringPct">0%</div>
            <div class="text-xs faint mt-1 uppercase tracking-wider" id="ringLbl">processed</div>
          </div>
        </div>
        <div class="text-sm muted mt-3 tnum" id="ringSub"></div>
        <div class="flex gap-4 text-xs faint mt-1"><span class="flex items-center gap-1.5"><span class="w-2 h-2 rounded-full" style="background:var(--grad)"></span>Processed</span><span class="flex items-center gap-1.5"><span class="w-2 h-2 rounded-full" style="background:var(--c-read)"></span>Read</span></div>
        <div class="grid grid-cols-2 gap-3 w-full mt-5" id="counters">
          ${[['sent', 'Sent', 'send'], ['delivered', 'Delivered', 'check-check'], ['read', 'Read', 'eye'], ['failed', 'Failed', 'circle-alert']].map(([k, l, ic]) => `
            <div class="rounded-xl p-3 c-${k}" style="background:color-mix(in srgb, var(--c) 9%, transparent);border:1px solid color-mix(in srgb, var(--c) 22%, transparent)">
              <div class="flex items-center gap-1.5 text-xs font-medium" style="color:var(--c)"><i data-lucide="${ic}" style="width:14px;height:14px"></i>${l}</div>
              <div class="flex items-baseline justify-between mt-1"><span class="num text-2xl font-semibold" id="ct-${k}">0</span><span class="text-xs faint tnum" id="cp-${k}"></span></div>
            </div>`).join('')}
        </div>
        <div class="w-full mt-3 text-xs faint flex justify-between tnum"><span id="queuedTxt"></span><span id="skipTxt"></span></div>
      </div>
      <div class="glass lg:col-span-3 flex flex-col min-w-0" style="min-height:460px">
        <div class="flex items-center justify-between px-5 pt-5 pb-3">
          <div class="flex items-center gap-2"><h3 class="font-semibold">Message stream</h3><span id="liveDot"></span></div>
          <span class="text-xs faint">Latest activity first</span>
        </div>
        <div id="stream" class="flex-1 overflow-y-auto scroll-thin px-3 pb-3" style="max-height:470px" aria-live="off"></div>
      </div>
    </div>
    <div class="glass mt-4 min-w-0">
      <div class="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-3">
        <h3 class="font-semibold">Recipients</h3>
        <div class="seg" id="filt">${[['', 'All'], ['queued', 'Queued'], ['sent', 'Sent'], ['delivered', 'Delivered'], ['read', 'Read'], ['failed', 'Failed']].map(([k, l]) => `<button data-f="${k}" class="${k === '' ? 'on' : ''}">${l}</button>`).join('')}</div>
      </div>
      <div id="rtable">${'<div class="px-5">' + skeletonRows(5) + '</div>'}</div>
    </div>`;
  icons();

  const actions = () => {
    const failed = stats.failed;
    $('#cActions').innerHTML = `
      ${['scheduled', 'draft'].includes(status) ? `<button class="btn btn-primary" id="aStart"><i data-lucide="send"></i>Send now</button>` : ''}
      ${['scheduled', 'running'].includes(status) ? `<button class="btn btn-ghost" id="aCancel"><i data-lucide="ban"></i>Cancel</button>` : ''}
      <button class="btn btn-ghost" id="aRetry" ${failed && status !== 'running' ? '' : 'disabled'} title="Re-queue failed messages"><i data-lucide="rotate-ccw"></i>Retry failed${failed ? ` (${failed})` : ''}</button>
      <a class="btn btn-ghost" href="/api/campaigns/${id}/export.csv" download><i data-lucide="download"></i>Export CSV</a>`;
    icons();
    $('#aRetry').onclick = retry;
    $('#aCancel') && ($('#aCancel').onclick = async () => { if (await confirmDialog('Queued messages will not be sent. Messages already sent are unaffected.', { title: 'Cancel this campaign?', confirm: 'Cancel campaign', danger: true })) { try { await api(`/api/campaigns/${id}/cancel`, { method: 'POST' }); toast('Campaign cancelled', 'info'); router(); } catch (e) { fail(e); } } });
    $('#aStart') && ($('#aStart').onclick = async (e) => withBusy(e.currentTarget, async () => { try { await api(`/api/campaigns/${id}/start`, { method: 'POST' }); toast('Campaign started'); router(); } catch (er) { fail(er); } }));
  };
  const retry = async () => {
    try { const r = await api(`/api/campaigns/${id}/retry`, { method: 'POST' }); celebrated = false; toast(`${r.retried} failed message(s) re-queued`); loadTable(); }
    catch (e) { fail(e); }
  };
  const summary = () => {
    if (status !== 'completed') { $('#summary').innerHTML = ''; return; }
    const cost = stats.sent * (c.cost_per_message || 0);
    $('#summary').innerHTML = `<div class="glass p-5 mb-4 flex flex-wrap items-center gap-4 slide-in" style="background:linear-gradient(var(--surface-solid),var(--surface-solid)) padding-box, var(--grad) border-box;border:1.5px solid transparent">
      <div class="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style="background:var(--grad);color:var(--on-grad)"><i data-lucide="sparkles"></i></div>
      <div class="flex-1 min-w-[220px]"><div class="font-semibold">Campaign complete</div>
        <div class="text-sm muted mt-0.5 tnum"><b style="color:var(--c-sent)">${fmtNum(stats.sent)}</b> sent · <b style="color:var(--c-delivered)">${fmtNum(stats.delivered)}</b> delivered · <b style="color:var(--c-read)">${fmtNum(stats.read)}</b> read · <b style="color:var(--c-failed)">${fmtNum(stats.failed)}</b> failed · est. cost ${money(cost, c.currency)}</div></div>
      <div class="flex gap-2"><a class="btn btn-ghost btn-sm" href="/api/campaigns/${id}/export.csv" download><i data-lucide="download"></i>Export</a>
      <button class="btn btn-primary btn-sm" id="sRetry" ${stats.failed ? '' : 'disabled'}><i data-lucide="rotate-ccw"></i>Retry ${fmtNum(stats.failed)} failed</button></div></div>`;
    icons();
    $('#sRetry').onclick = retry;
  };
  const paint = () => {
    const total = stats.total || 0;
    const processed = total - stats.queued;
    const p = ratio(processed, total);
    $('#ringFg').style.strokeDashoffset = CIRC * (1 - p);
    $('#ringIn').style.strokeDashoffset = CIRC2 * (1 - ratio(stats.read, total));
    const pctEl = $('#ringPct');
    countUp(pctEl, Math.round(p * 100), { fmt: (v) => Math.round(v) + '%', dur: 500 });
    $('#ringLbl').textContent = status === 'scheduled' ? 'scheduled' : status === 'completed' ? 'complete' : 'processed';
    $('#ringSub').textContent = total ? `${fmtNum(processed)} of ${fmtNum(total)} recipients` : status === 'scheduled' ? `Starts ${fmtDateTime(c.scheduled_at)}` : 'No recipients';
    for (const k of ['sent', 'delivered', 'read', 'failed']) {
      countUp($(`#ct-${k}`), stats[k], { dur: 500 });
      $(`#cp-${k}`).textContent = total ? fmtPct(ratio(stats[k], total), 0) : '';
    }
    $('#queuedTxt').textContent = stats.queued ? `${fmtNum(stats.queued)} queued` : '';
    $('#skipTxt').textContent = c.skipped_count ? `${fmtNum(c.skipped_count)} opted-out skipped` : '';
    $('#cStatus').innerHTML = statusChip(status);
    $('#liveDot').innerHTML = status === 'running' ? `<span class="chip c-running"><span class="dot"></span>Live</span>` : '';
    actions(); summary();
  };
  paint();

  // stream
  const stream = $('#stream');
  const streamRow = (m, fresh) => `<div class="stream-row ${fresh ? 'slide-in' : ''}" data-mid="${m.id}">
      ${avatar(m.contact_name || m.phone, m.phone)}
      <div class="min-w-0 flex-1"><div class="text-sm font-medium truncate">${esc(m.contact_name || 'Unknown')}</div>
        <div class="text-xs faint truncate tnum">${fmtPhone(m.phone)}${m.error && m.status === 'failed' ? ` · <span style="color:var(--c-failed)">${esc(m.error)}</span>` : ''}</div></div>
      <span class="text-xs faint tnum hidden sm:block" data-t>${fmtTime(m.read_at || m.delivered_at || m.sent_at)}</span>
      <span data-chip>${statusChip(m.status)}</span></div>`;
  const streamEmpty = () => { if (!stream.children.length) stream.innerHTML = `<div data-empty>${emptyState({ art: 'chat', title: status === 'scheduled' ? 'Waiting for launch' : 'No activity yet', text: status === 'scheduled' ? `This campaign will start sending at ${fmtDateTime(c.scheduled_at)}.` : 'Messages will appear here the moment they are sent.' })}</div>`; };
  try {
    const recent = await api(`/api/campaigns/${id}/messages?order=recent&size=40`);
    if (!el.isConnected) return;
    stream.innerHTML = recent.rows.filter((m) => m.status !== 'queued').map((m) => streamRow(m)).join('');
    streamEmpty(); icons();
  } catch (e) { fail(e); }

  const upsertStream = (m) => {
    if (m.status === 'queued') return;
    stream.querySelector('[data-empty]')?.remove();
    const ex = stream.querySelector(`[data-mid="${m.id}"]`);
    if (ex) {
      const chip = ex.querySelector('[data-chip]');
      if (chip.firstElementChild?.dataset.status !== m.status) {
        chip.innerHTML = statusChip(m.status);
        const ch = chip.firstElementChild; ch.classList.add('pop');
        ex.querySelector('[data-t]').textContent = fmtTime(m.read_at || m.delivered_at || m.sent_at);
        if (m.status === 'failed') ex.outerHTML = streamRow(m);
      }
      return;
    }
    stream.insertAdjacentHTML('afterbegin', streamRow(m, true));
    while (stream.children.length > 60) stream.lastElementChild.remove();
  };

  // recipients table
  const loadTable = async () => {
    try {
      const r = await api(`/api/campaigns/${id}/messages?page=${page}&size=25${filter ? '&status=' + filter : ''}`);
      if (!el.isConnected) return;
      $('#rtable').innerHTML = r.rows.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Recipient</th><th>Phone</th><th>Status</th><th>Sent</th><th>Delivered</th><th>Read</th><th>Error</th></tr></thead><tbody>
        ${r.rows.map((m) => `<tr data-row="${m.id}"><td><div class="flex items-center gap-2.5">${avatar(m.contact_name || m.phone, m.phone, 28)}<span class="font-medium">${esc(m.contact_name || '—')}</span></div></td>
          <td class="tnum muted whitespace-nowrap">${fmtPhone(m.phone)}</td><td data-chip>${statusChip(m.status)}</td>
          <td class="tnum text-sm muted whitespace-nowrap" data-sent>${m.sent_at ? fmtTime(m.sent_at) : '—'}</td><td class="tnum text-sm muted whitespace-nowrap" data-del>${m.delivered_at ? fmtTime(m.delivered_at) : '—'}</td><td class="tnum text-sm muted whitespace-nowrap" data-read>${m.read_at ? fmtTime(m.read_at) : '—'}</td>
          <td class="text-xs" style="color:var(--c-failed);max-width:280px" data-err>${esc(m.status === 'failed' || m.status === 'queued' ? m.error || '' : '')}</td></tr>`).join('')}
        </tbody></table></div>${pager(r.total, page, 25, 'rpg')}`
        : emptyState({ title: 'Nothing here', text: filter ? `No ${filter} messages yet.` : 'This campaign has no recipients yet.' });
      icons();
      $$('#rpg [data-page]').forEach((b) => (b.onclick = () => { page = +b.dataset.page; loadTable(); }));
    } catch (e) { fail(e); }
  };
  $$('#filt button').forEach((b) => (b.onclick = () => { $$('#filt button').forEach((x) => x.classList.toggle('on', x === b)); filter = b.dataset.f; page = 1; loadTable(); }));
  loadTable();
  const updateRow = (m) => {
    const tr = $(`#rtable [data-row="${m.id}"]`);
    if (!tr) return;
    if (filter && !(filter === m.status || (filter === 'queued' && m.status === 'sending'))) return;
    const chip = tr.querySelector('[data-chip]');
    if (chip.firstElementChild?.dataset.status !== m.status) { chip.innerHTML = statusChip(m.status); chip.firstElementChild.classList.add('pop'); }
    tr.querySelector('[data-sent]').textContent = m.sent_at ? fmtTime(m.sent_at) : '—';
    tr.querySelector('[data-del]').textContent = m.delivered_at ? fmtTime(m.delivered_at) : '—';
    tr.querySelector('[data-read]').textContent = m.read_at ? fmtTime(m.read_at) : '—';
    tr.querySelector('[data-err]').textContent = m.status === 'failed' ? m.error || '' : '';
  };

  // SSE
  if (!el.isConnected) return;
  const es = new EventSource(`/api/campaigns/${id}/stream`);
  onLeave(() => es.close());
  let paintT = null;
  es.addEventListener('campaign', (ev) => {
    const d = JSON.parse(ev.data);
    const prev = status;
    stats = d.stats; status = d.status || status;
    clearTimeout(paintT); paintT = setTimeout(paint, 60);
    if (prev !== 'completed' && status === 'completed' && !celebrated) {
      celebrated = true;
      setTimeout(() => {
        if (!reduceMotion() && window.confetti && el.isConnected) {
          confetti({ particleCount: 120, spread: 75, origin: { y: 0.35 }, colors: ['#8B6CFF', '#22D3A6', '#A78BFA', '#60A5FA', '#ffffff'], disableForReducedMotion: true });
        }
        toast('Campaign complete — all messages processed');
      }, 200);
    }
  });
  es.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); upsertStream(m); updateRow(m); });
});

/* ================= NEW CAMPAIGN WIZARD ================= */
const VAR_PRESETS = {
  festival_offer: [{ type: 'field', field: 'first_name' }, { type: 'static', value: '25%' }, { type: 'static', value: 'XMAS25' }],
  order_update: [{ type: 'field', field: 'first_name' }, { type: 'static', value: '#GL-10482' }, { type: 'static', value: 'Monday, 8 Dec' }],
  appointment_reminder: [{ type: 'field', field: 'name' }, { type: 'static', value: 'Saturday, 10:30 AM' }],
};
const FIELD_LABELS = { first_name: 'Contact first name', name: 'Contact full name', phone: 'Contact phone' };

route(/^#\/campaigns\/new$/, 'campaigns', 'New campaign', async (el) => {
  const w = { step: 1, name: '', channel: 'whatsapp', list: null, tpl: null, vars: [], when: 'now', at: '', sample: null };
  let lists = [], templates = [], settings = {};
  el.innerHTML = `<div class="max-w-6xl mx-auto"><div class="glass p-6 mb-5">${skeletonRows(2, 36)}</div><div class="glass p-6">${skeletonRows(6, 26)}</div></div>`;
  try {
    [lists, templates, settings] = await Promise.all([api('/api/lists'), api('/api/templates'), api('/api/settings')]);
  } catch (e) { fail(e); return; }
  if (!el.isConnected) return;
  const approved = templates.filter((t) => t.status === 'APPROVED');
  const STEPS = ['Campaign', 'Audience', 'Message', 'Review'];

  el.innerHTML = `<div class="max-w-6xl mx-auto">
    <div class="glass px-6 py-5 mb-5"><div class="stepper" id="stepper"><div class="track"><div id="trackBar" style="width:0%"></div></div>
      ${STEPS.map((s, i) => `<div class="step" data-s="${i + 1}"><div class="bubble">${i + 1}</div><span class="hidden sm:block">${s}</span></div>`).join('')}</div></div>
    <div class="glass p-6 sm:p-7" id="wbody"></div>
    <div class="flex items-center justify-between mt-5">
      <button class="btn btn-ghost" id="wBack"><i data-lucide="arrow-left"></i>Back</button>
      <div class="text-xs faint hidden sm:block" id="wHint"></div>
      <button class="btn btn-primary" id="wNext">Continue<i data-lucide="arrow-right"></i></button>
    </div></div>`;

  const stepper = () => {
    $$('#stepper .step').forEach((s) => {
      const n = +s.dataset.s;
      s.classList.toggle('done', n < w.step); s.classList.toggle('current', n === w.step);
      s.querySelector('.bubble').innerHTML = n < w.step ? '<i data-lucide="check"></i>' : n;
    });
    $('#trackBar').style.width = ((w.step - 1) / 3) * 100 + '%';
    $('#wBack').style.visibility = w.step === 1 ? 'hidden' : 'visible';
    icons();
  };

  const resolveVar = (v, i) => {
    if (!v) return { text: `{{${i + 1}}}`, empty: true };
    if (v.type === 'static') return v.value ? { text: v.value } : { text: `{{${i + 1}}}`, empty: true };
    const name = (w.sample?.name || 'Priya Raman').trim();
    const val = v.field === 'first_name' ? name.split(/\s+/)[0] : v.field === 'name' ? name : fmtPhone(w.sample?.phone || '919840012345');
    return { text: val || v.fallback || 'Customer' };
  };
  const bubbleHtml = () => {
    const t = w.tpl;
    if (!t) return `<div class="wa-day">Select a template</div>`;
    const body = esc(t.body).replace(/\{\{\s*(\d+)\s*\}\}/g, (_, n) => { const r = resolveVar(w.vars[n - 1], n - 1); return `<mark class="${r.empty ? 'empty' : ''}">${esc(r.text)}</mark>`; });
    const time = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toLowerCase();
    return `<div class="wa-day">TODAY</div><div class="wa-bubble">
      ${t.header ? `<div class="hd">${esc(t.header)}</div>` : ''}<div style="white-space:pre-wrap">${body}</div>
      ${t.footer ? `<div class="ft">${esc(t.footer)}</div>` : ''}<div class="meta">${time}</div></div>`;
  };
  const phone = () => `<div class="phone mx-auto" aria-label="WhatsApp message preview"><div class="notch"></div><div class="screen">
      <div class="wa-status"><span>${new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: false })}</span><span class="flex gap-1 items-center">5G · 92%</span></div>
      <div class="wa-head"><i data-lucide="arrow-left" style="width:18px"></i><div class="av">${logoMark(20)}</div>
        <div class="flex-1 min-w-0"><div class="text-[13px] font-semibold flex items-center gap-1 truncate">${esc(settings.business_name || state.business)} <i data-lucide="badge-check" style="width:13px;height:13px;color:#fff;fill:#25D366"></i></div><div class="text-[10.5px] opacity-80">Business account</div></div>
        <i data-lucide="phone" style="width:16px"></i><i data-lucide="more-vertical" style="width:16px"></i></div>
      <div class="wa-chat" id="waChat">${bubbleHtml()}</div>
      <div class="wa-input"><div class="box">Message</div><div class="mic"><i data-lucide="mic" style="width:16px"></i></div></div>
    </div></div>`;

  const steps = {
    1: () => `
      <h3 class="text-lg font-semibold">Name your campaign</h3><p class="muted text-sm mt-1">Only your team sees this name.</p>
      <div class="mt-4 max-w-xl"><label class="label" for="cName">Campaign name</label><input id="cName" class="input" maxlength="80" placeholder="e.g. Christmas Sale – Chennai" value="${esc(w.name)}"/></div>
      <h3 class="text-lg font-semibold mt-8">Choose a channel</h3>
      <div class="grid sm:grid-cols-2 gap-4 mt-4 max-w-3xl">
        <button class="channel active" type="button" aria-pressed="true">
          <div class="flex items-center gap-3"><div class="w-11 h-11 rounded-xl flex items-center justify-center" style="background:#25D366;color:#fff"><i data-lucide="message-circle"></i></div>
            <div><div class="font-semibold">WhatsApp</div><div class="text-xs muted">Meta Cloud API · template messages</div></div>
            <i data-lucide="circle-check" class="ml-auto" style="color:var(--c-delivered)"></i></div>
          <p class="text-sm muted mt-3">Rich, verified business messages with delivery and read receipts.</p></button>
        <button class="channel disabled" type="button" disabled aria-disabled="true">
          <span class="ribbon">Phase 2</span>
          <div class="flex items-center gap-3"><div class="w-11 h-11 rounded-xl flex items-center justify-center" style="background:var(--surface-3)"><i data-lucide="smartphone"></i></div>
            <div><div class="font-semibold">SMS</div><div class="text-xs muted">Transactional & promotional</div></div></div>
          <div class="mt-3"><span class="chip c-pending" style="text-transform:none"><i data-lucide="lock" style="width:12px;height:12px"></i>Coming soon — DLT registration required</span></div></button>
      </div>`,
    2: () => lists.length ? `
      <h3 class="text-lg font-semibold">Who should receive it?</h3><p class="muted text-sm mt-1">Opted-out contacts and duplicate numbers are skipped automatically.</p>
      <div class="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 mt-5">${lists.map((l) => `
        <button type="button" class="pick ${w.list?.id === l.id ? 'active' : ''}" data-list="${l.id}" aria-pressed="${w.list?.id === l.id}">
          <div class="flex items-center gap-3"><div class="w-10 h-10 rounded-xl flex items-center justify-center" style="background:var(--surface-3)"><i data-lucide="users"></i></div>
          <div class="min-w-0"><div class="font-semibold truncate">${esc(l.name)}</div><div class="text-xs faint">Created ${fmtDate(l.created_at)}</div></div></div>
          <div class="flex items-baseline gap-2 mt-4"><span class="num text-2xl font-semibold">${fmtNum(l.reachable)}</span><span class="text-sm muted">reachable</span>
          ${l.members - l.reachable ? `<span class="ml-auto text-xs faint">${l.members - l.reachable} opted out</span>` : ''}</div></button>`).join('')}
      </div><a href="#/contacts" class="inline-flex items-center gap-1.5 text-sm muted hover:underline mt-5"><i data-lucide="cloud-upload" style="width:15px"></i>Upload more contacts</a>`
      : emptyState({ art: 'people', title: 'No contact lists yet', text: 'Upload a CSV or Excel file of customers to create your first list.', cta: `<button class="btn btn-primary" onclick="sessionStorage.setItem('gloaro-open-upload','1');go('#/contacts')"><i data-lucide="cloud-upload"></i>Upload contacts</button>` }),
    3: () => `
      <div class="grid lg:grid-cols-[1fr_auto] gap-8">
        <div class="min-w-0">
          <h3 class="text-lg font-semibold">Pick an approved template</h3><p class="muted text-sm mt-1">WhatsApp requires pre-approved templates for business-initiated messages.</p>
          ${approved.length ? `<div class="grid sm:grid-cols-2 gap-3 mt-4">${approved.map((t) => `
            <button type="button" class="pick ${w.tpl?.id === t.id ? 'active' : ''}" data-tpl="${t.id}" aria-pressed="${w.tpl?.id === t.id}">
              <div class="flex items-center justify-between gap-2"><span class="font-semibold text-sm truncate">${esc(t.name)}</span><span class="tag">${esc(t.category)}</span></div>
              <p class="text-xs muted mt-2 line-clamp-2">${highlightVars(t.body)}</p></button>`).join('')}</div>`
            : emptyState({ title: 'No approved templates', text: 'Add a template (mock mode) or sync from Meta (direct mode).', cta: '<a class="btn btn-primary" href="#/templates"><i data-lucide="file-text"></i>Go to templates</a>' })}
          <div id="varBox" class="mt-6"></div>
        </div>
        <div class="flex flex-col items-center"><div class="text-xs faint mb-3 flex items-center gap-1.5"><i data-lucide="eye" style="width:14px"></i>Live preview${w.sample ? ` · as ${esc(w.sample.name || 'contact')}` : ''}</div>${phone()}</div>
      </div>`,
    4: () => `<div id="review">${skeletonRows(5, 30)}</div>`,
  };

  const varBox = () => {
    const box = $('#varBox'); if (!box) return;
    if (!w.tpl) { box.innerHTML = ''; return; }
    if (!w.tpl.variables_count) { box.innerHTML = `<div class="text-sm muted flex items-center gap-2"><i data-lucide="info" style="width:16px"></i>This template has no variables.</div>`; icons(); return; }
    box.innerHTML = `<h4 class="font-semibold text-sm mb-3">Map variables</h4><div class="space-y-3">${Array.from({ length: w.tpl.variables_count }, (_, i) => {
      const v = w.vars[i] || { type: 'static', value: '' };
      const sel = v.type === 'static' ? 'static' : v.field;
      return `<div class="grid grid-cols-[56px_minmax(0,1fr)_minmax(0,1.2fr)] gap-2 items-center" data-v="${i}">
        <span class="var-chip text-center py-1.5">{{${i + 1}}}</span>
        <select class="select" data-k="type" aria-label="Source for variable ${i + 1}">
          <option value="static" ${sel === 'static' ? 'selected' : ''}>Static text</option>
          ${Object.entries(FIELD_LABELS).map(([k, l]) => `<option value="${k}" ${sel === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <input class="input" data-k="val" aria-label="Value for variable ${i + 1}" placeholder="${v.type === 'static' ? 'Type a value…' : 'Fallback if empty (optional)'}" value="${esc(v.type === 'static' ? v.value || '' : v.fallback || '')}"/></div>`;
    }).join('')}</div>`;
    $$('[data-v]', box).forEach((row) => {
      const i = +row.dataset.v;
      const sync = () => {
        const t = row.querySelector('[data-k=type]').value, val = row.querySelector('[data-k=val]').value;
        w.vars[i] = t === 'static' ? { type: 'static', value: val } : { type: 'field', field: t, fallback: val };
        row.querySelector('[data-k=val]').placeholder = t === 'static' ? 'Type a value…' : 'Fallback if empty (optional)';
        $('#waChat').innerHTML = bubbleHtml();
      };
      row.querySelector('[data-k=type]').onchange = () => { row.querySelector('[data-k=val]').value = ''; sync(); };
      row.querySelector('[data-k=val]').oninput = sync;
    });
  };

  const review = async () => {
    try {
      const est = await api(`/api/campaigns/estimate?list_id=${w.list.id}`);
      if (!$('#review')) return;
      const rate = parseFloat(settings.rate_per_second) || 5;
      const eta = Math.ceil(est.recipients / rate);
      w.recipients = est.recipients;
      const minDt = new Date(Date.now() + 2 * 60000); minDt.setSeconds(0, 0);
      const local = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      if (!w.at) w.at = local(new Date(Date.now() + 60 * 60000));
      $('#review').innerHTML = `
        <h3 class="text-lg font-semibold">Review & launch</h3><p class="muted text-sm mt-1">Double-check everything — messages can't be unsent.</p>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5">
          ${[['Recipients', fmtNum(est.recipients), 'users', true], ['Skipped (opted out)', fmtNum(est.opted_out), 'user-x'], ['Estimated cost', money(est.estimated_cost, est.currency), 'indian-rupee', true], ['Send time', eta < 60 ? `~${eta}s` : `~${Math.ceil(eta / 60)} min`, 'clock']]
            .map(([l, v, ic, key]) => `<div class="rounded-xl p-4" style="background:var(--surface-2);border:1px solid var(--border)"><div class="text-xs muted flex items-center gap-1.5"><i data-lucide="${ic}" style="width:14px"></i>${l}</div><div class="num text-2xl font-semibold mt-1 ${key ? 'grad-text' : ''}">${v}</div></div>`).join('')}
        </div>
        <div class="grid lg:grid-cols-2 gap-6 mt-6">
          <dl class="text-sm divide-y" style="border-color:var(--border)">
            ${[['Campaign', esc(w.name)], ['Channel', 'WhatsApp'], ['Audience', esc(w.list.name)], ['Template', `${esc(w.tpl.name)} <span class="tag ml-1">${esc(w.tpl.language)}</span>`],
              ['Rate', `${rate} msg/sec`], ['Cost per message', money(est.cost_per_message, est.currency)]].map(([k, v]) => `<div class="flex justify-between gap-4 py-2.5" style="border-color:var(--border)"><dt class="muted">${k}</dt><dd class="font-medium text-right">${v}</dd></div>`).join('')}
          </dl>
          <div>
            <div class="label">When should it go out?</div>
            <div class="seg" id="whenSeg"><button data-w="now" class="${w.when === 'now' ? 'on' : ''}"><span class="inline-flex items-center gap-1.5"><i data-lucide="zap" style="width:14px"></i>Send now</span></button><button data-w="later" class="${w.when === 'later' ? 'on' : ''}"><span class="inline-flex items-center gap-1.5"><i data-lucide="calendar" style="width:14px"></i>Schedule</span></button></div>
            <div id="atBox" class="mt-4 ${w.when === 'later' ? '' : 'hidden'}"><label class="label" for="atIn">Date & time</label><input type="datetime-local" class="input max-w-xs" id="atIn" min="${local(minDt)}" value="${w.at}"/><p class="text-xs faint mt-1.5">Scheduled campaigns are checked every 30 seconds.</p></div>
            ${est.recipients ? '' : '<p class="text-sm mt-4" style="color:var(--c-failed)">This list has no reachable contacts.</p>'}
          </div>
        </div>`;
      icons();
      $$('#whenSeg button').forEach((b) => (b.onclick = () => { w.when = b.dataset.w; $$('#whenSeg button').forEach((x) => x.classList.toggle('on', x === b)); $('#atBox').classList.toggle('hidden', w.when !== 'later'); nextLabel(); }));
      $('#atIn').onchange = (e) => (w.at = e.target.value);
      nextLabel();
    } catch (e) { fail(e); }
  };

  const nextLabel = () => {
    const b = $('#wNext');
    if (w.step < 4) b.innerHTML = 'Continue<i data-lucide="arrow-right"></i>';
    else b.innerHTML = w.when === 'later' ? '<i data-lucide="calendar"></i>Schedule campaign' : `<i data-lucide="send"></i>Send to ${fmtNum(w.recipients || 0)} recipients`;
    $('#wHint').textContent = w.step < 4 ? `Step ${w.step} of 4` : '';
    icons();
  };

  const show = () => {
    $('#wbody').innerHTML = `<div class="fade-in">${steps[w.step]()}</div>`;
    stepper(); nextLabel(); icons();
    if (w.step === 1) { $('#cName').focus(); $('#cName').oninput = (e) => (w.name = e.target.value); }
    if (w.step === 2) $$('[data-list]').forEach((b) => (b.onclick = () => { w.list = lists.find((l) => l.id === +b.dataset.list); $$('[data-list]').forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b); }); }));
    if (w.step === 3) {
      varBox();
      $$('[data-tpl]').forEach((b) => (b.onclick = () => {
        const t = approved.find((x) => x.id === +b.dataset.tpl);
        if (w.tpl?.id !== t.id) w.vars = JSON.parse(JSON.stringify(VAR_PRESETS[t.name] || [{ type: 'field', field: 'first_name' }])).slice(0, t.variables_count);
        w.tpl = t;
        $$('[data-tpl]').forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b); });
        varBox(); $('#waChat').innerHTML = bubbleHtml();
      }));
    }
    if (w.step === 4) review();
  };

  $('#wBack').onclick = () => { if (w.step > 1) { w.step--; show(); } };
  $('#wNext').onclick = async (e) => {
    if (w.step === 1) {
      w.name = $('#cName').value.trim();
      if (!w.name) { toast('Please give your campaign a name', 'error'); $('#cName').focus(); return; }
    }
    if (w.step === 2) {
      if (!w.list) return toast('Please choose a contact list', 'error');
      if (!w.list.reachable) return toast('That list has no reachable contacts', 'error');
      try { w.sample = await api(`/api/lists/${w.list.id}/sample`); } catch { w.sample = null; }
    }
    if (w.step === 3) {
      if (!w.tpl) return toast('Please choose a template', 'error');
      for (let i = 0; i < w.tpl.variables_count; i++) {
        const v = w.vars[i];
        if (!v || (v.type === 'static' && !String(v.value || '').trim())) return toast(`Please fill in variable {{${i + 1}}}`, 'error');
      }
    }
    if (w.step < 4) { w.step++; show(); return; }
    // launch
    let schedule_at = null;
    if (w.when === 'later') {
      if (!w.at) return toast('Please pick a date and time', 'error');
      const d = new Date(w.at);
      if (d.getTime() < Date.now() + 30000) return toast('Schedule time must be in the future', 'error');
      schedule_at = d.toISOString();
    }
    if (!w.recipients) return toast('This list has no reachable contacts', 'error');
    e.currentTarget.dataset.busy = w.when === 'later' ? 'Scheduling…' : 'Launching…';
    await withBusy(e.currentTarget, async () => {
      try {
        const r = await api('/api/campaigns', { body: { name: w.name, channel: 'whatsapp', list_id: w.list.id, template_id: w.tpl.id, variables: w.vars, schedule_at } });
        toast(schedule_at ? `Scheduled for ${new Date(schedule_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Campaign launched 🚀'.replace(' 🚀', ''));
        go(`#/campaigns/${r.id}`);
      } catch (er) { fail(er); }
    });
  };
  show();
});
