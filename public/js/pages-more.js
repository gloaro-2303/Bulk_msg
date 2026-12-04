'use strict';
/* Contacts · Templates · Inbox · Auto-replies · Settings */

/* ================= CONTACTS ================= */
route(/^#\/contacts$/, 'contacts', 'Contacts', async (el) => {
  const st = { list: '', search: '', page: 1, optedOnly: false, sel: new Set(), lists: [], preview: null };
  el.innerHTML = `
    <div class="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div><h2 class="text-2xl font-semibold">Contacts</h2><p class="muted text-sm mt-1">Your audience, organised into lists. Numbers are normalised to E.164.</p></div>
      <div class="flex flex-wrap gap-2">
        <a class="btn btn-ghost" href="/api/contacts/sample.csv" download><i data-lucide="download"></i>Sample CSV</a>
        <button class="btn btn-ghost" id="newList"><i data-lucide="list-plus"></i>New list</button>
        <button class="btn btn-primary" id="upBtn"><i data-lucide="cloud-upload"></i>Upload contacts</button>
      </div>
    </div>
    <div id="upPanel"></div>
    <div class="flex flex-wrap gap-2 mb-4" id="listTabs"><div class="skel" style="height:34px;width:420px;max-width:100%"></div></div>
    <div class="glass min-w-0">
      <div class="flex flex-wrap items-center gap-3 p-4 border-b divider">
        <div class="relative flex-1 min-w-[200px] max-w-md"><i data-lucide="search" class="absolute left-3 top-1/2 -translate-y-1/2 faint" style="width:16px"></i>
          <input class="input pl-9" id="q" placeholder="Search name, phone or tag…" aria-label="Search contacts"/></div>
        <label class="flex items-center gap-2 text-sm muted cursor-pointer select-none"><button class="switch" role="switch" aria-checked="false" id="optSw" aria-label="Show opted-out only"></button>Opted-out only</label>
        <div class="flex-1"></div>
        <div id="bulk" class="flex flex-wrap items-center gap-2"></div>
      </div>
      <div id="ctable"><div class="px-5">${skeletonRows(8)}</div></div>
    </div>`;
  icons();

  const loadLists = async () => {
    st.lists = await api('/api/lists');
    const total = (await api('/api/contacts?size=1')).total;
    $('#listTabs').innerHTML = `<div class="seg">
      <button data-l="" class="${st.list === '' ? 'on' : ''}">All contacts <span class="opacity-70 tnum">${fmtNum(total)}</span></button>
      ${st.lists.map((l) => `<button data-l="${l.id}" class="${String(st.list) === String(l.id) ? 'on' : ''}">${esc(l.name)} <span class="opacity-70 tnum">${fmtNum(l.members)}</span></button>`).join('')}</div>
      ${st.list ? `<button class="btn btn-ghost btn-sm self-center" id="delList"><i data-lucide="trash-2"></i>Delete list</button>` : ''}`;
    icons();
    $$('#listTabs [data-l]').forEach((b) => (b.onclick = () => { st.list = b.dataset.l; st.page = 1; st.sel.clear(); loadLists(); load(); }));
    $('#delList') && ($('#delList').onclick = async () => {
      const l = st.lists.find((x) => String(x.id) === String(st.list));
      if (!(await confirmDialog(`The list "${l.name}" will be deleted. Contacts in it are kept.`, { title: 'Delete list?', confirm: 'Delete list', danger: true }))) return;
      try { await api(`/api/lists/${l.id}`, { method: 'DELETE' }); toast('List deleted'); st.list = ''; loadLists(); load(); } catch (e) { fail(e); }
    });
  };

  const bulkBar = () => {
    const n = st.sel.size;
    $('#bulk').innerHTML = n ? `<span class="text-sm muted tnum">${n} selected</span>
      <select class="select h-8 text-sm" style="height:2rem;width:auto" id="addTo" aria-label="Add selected to list"><option value="">Add to list…</option>${st.lists.map((l) => `<option value="${l.id}">${esc(l.name)}</option>`).join('')}</select>
      <button class="btn btn-ghost btn-sm" data-b="opt_out"><i data-lucide="user-x"></i>Opt out</button>
      <button class="btn btn-ghost btn-sm" data-b="opt_in"><i data-lucide="user-check"></i>Opt in</button>
      <button class="btn btn-danger btn-sm" data-b="delete"><i data-lucide="trash-2"></i>Delete</button>` : '';
    icons();
    const run = async (action, extra = {}) => {
      if (action === 'delete' && !(await confirmDialog(`Delete ${n} contact(s)? This cannot be undone.`, { title: 'Delete contacts?', confirm: 'Delete', danger: true }))) return;
      try { await api('/api/contacts/bulk', { body: { ids: [...st.sel], action, ...extra } }); toast(`Updated ${n} contact(s)`); st.sel.clear(); loadLists(); load(); } catch (e) { fail(e); }
    };
    $$('#bulk [data-b]').forEach((b) => (b.onclick = () => run(b.dataset.b)));
    $('#addTo') && ($('#addTo').onchange = (e) => e.target.value && run('add_to_list', { list_id: +e.target.value }));
  };

  const load = async () => {
    try {
      const qs = new URLSearchParams({ page: st.page, size: 25, search: st.search, ...(st.list ? { list_id: st.list } : {}), ...(st.optedOnly ? { opted_out: '1' } : {}) });
      const r = await api('/api/contacts?' + qs);
      if (!el.isConnected) return;
      if (!r.rows.length) {
        $('#ctable').innerHTML = st.search || st.optedOnly
          ? emptyState({ art: 'people', title: 'No matching contacts', text: 'Try a different search or clear the filters.', cta: '<button class="btn btn-ghost" id="clr">Clear filters</button>' })
          : emptyState({ art: 'people', title: 'No contacts yet', text: 'Upload a CSV or Excel file with name and phone columns to get started.', cta: '<button class="btn btn-primary" id="emptyUp"><i data-lucide="cloud-upload"></i>Upload contacts</button>' });
        icons();
        $('#clr') && ($('#clr').onclick = () => { st.search = ''; $('#q').value = ''; st.optedOnly = false; $('#optSw').setAttribute('aria-checked', 'false'); load(); });
        $('#emptyUp') && ($('#emptyUp').onclick = openUpload);
        bulkBar(); return;
      }
      const allSel = r.rows.every((c) => st.sel.has(c.id));
      $('#ctable').innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr>
        <th style="width:40px"><input type="checkbox" id="selAll" ${allSel ? 'checked' : ''} aria-label="Select all on page" class="accent-violet-500 w-4 h-4"/></th>
        <th>Name</th><th>Phone</th><th>Tags</th><th>Lists</th><th>Status</th><th>Added</th><th class="text-right">Actions</th></tr></thead><tbody>
        ${r.rows.map((c) => `<tr>
          <td><input type="checkbox" data-sel="${c.id}" ${st.sel.has(c.id) ? 'checked' : ''} aria-label="Select ${esc(c.name)}" class="accent-violet-500 w-4 h-4"/></td>
          <td><div class="flex items-center gap-2.5">${avatar(c.name || c.phone, c.phone, 30)}<span class="font-medium">${esc(c.name || '—')}</span></div></td>
          <td class="tnum muted whitespace-nowrap">${fmtPhone(c.phone)}</td>
          <td><div class="flex flex-wrap gap-1">${(c.tags || '').split(/[,;]/).filter(Boolean).slice(0, 3).map((t) => `<span class="tag">${esc(t.trim())}</span>`).join('') || '<span class="faint">—</span>'}</div></td>
          <td class="text-sm muted" style="max-width:220px">${(c.lists || '').split('|').filter(Boolean).map(esc).join(', ') || '<span class="faint">—</span>'}</td>
          <td>${c.opted_out ? '<span class="chip c-failed"><span class="dot"></span>Opted out</span>' : '<span class="chip c-delivered"><span class="dot"></span>Subscribed</span>'}</td>
          <td class="text-sm muted whitespace-nowrap">${fmtDate(c.created_at)}</td>
          <td class="text-right whitespace-nowrap"><button class="icon-btn" data-opt="${c.id}" data-v="${c.opted_out ? 0 : 1}" title="${c.opted_out ? 'Re-subscribe' : 'Mark opted out'}" aria-label="${c.opted_out ? 'Re-subscribe' : 'Mark opted out'} ${esc(c.name)}"><i data-lucide="${c.opted_out ? 'user-check' : 'user-x'}"></i></button>
            <button class="icon-btn" data-del="${c.id}" title="Delete" aria-label="Delete ${esc(c.name)}"><i data-lucide="trash-2"></i></button></td></tr>`).join('')}
        </tbody></table></div>${pager(r.total, st.page, 25, 'cpg')}`;
      icons();
      $$('#cpg [data-page]').forEach((b) => (b.onclick = () => { st.page = +b.dataset.page; load(); }));
      $('#selAll').onchange = (e) => { r.rows.forEach((c) => (e.target.checked ? st.sel.add(c.id) : st.sel.delete(c.id))); load(); };
      $$('[data-sel]').forEach((cb) => (cb.onchange = () => { cb.checked ? st.sel.add(+cb.dataset.sel) : st.sel.delete(+cb.dataset.sel); bulkBar(); }));
      $$('[data-opt]').forEach((b) => (b.onclick = async () => { try { await api(`/api/contacts/${b.dataset.opt}`, { method: 'PATCH', body: { opted_out: b.dataset.v === '1' } }); toast(b.dataset.v === '1' ? 'Contact opted out' : 'Contact re-subscribed'); loadLists(); load(); } catch (e) { fail(e); } }));
      $$('[data-del]').forEach((b) => (b.onclick = async () => { if (!(await confirmDialog('This contact will be removed from all lists.', { title: 'Delete contact?', confirm: 'Delete', danger: true }))) return; try { await api(`/api/contacts/${b.dataset.del}`, { method: 'DELETE' }); toast('Contact deleted'); st.sel.delete(+b.dataset.del); loadLists(); load(); } catch (e) { fail(e); } }));
      bulkBar();
    } catch (e) { fail(e); }
  };

  $('#q').oninput = debounce((e) => { st.search = e.target.value.trim(); st.page = 1; load(); }, 250);
  $('#optSw').onclick = (e) => { st.optedOnly = !st.optedOnly; e.currentTarget.setAttribute('aria-checked', st.optedOnly); st.page = 1; load(); };
  $('#newList').onclick = () => {
    const m = openModal({ title: 'New contact list', width: 440, body: `<label class="label" for="lnm">List name</label><input id="lnm" class="input" maxlength="80" placeholder="e.g. VIP Customers – Coimbatore"/>`,
      footer: '<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="lok">Create list</button>' });
    const save = async () => { const name = $('#lnm').value.trim(); if (!name) return toast('Please enter a list name', 'error'); try { await api('/api/lists', { body: { name } }); m.close(); toast('List created'); loadLists(); } catch (e) { fail(e); } };
    $('#lok').onclick = save; $('#lnm').onkeydown = (e) => e.key === 'Enter' && save();
  };

  /* ----- upload ----- */
  function openUpload() {
    const p = $('#upPanel');
    if (p.innerHTML) { p.querySelector('.dropzone')?.focus(); return; }
    p.innerHTML = `<div class="glass p-5 mb-5 slide-in">
      <div class="flex items-center justify-between mb-4"><div><h3 class="font-semibold">Upload contacts</h3><p class="text-xs faint mt-0.5">CSV or XLSX · columns: <b>name</b>, <b>phone</b>, optional <b>tags</b> · 10-digit numbers get +91</p></div>
        <button class="icon-btn" id="upClose" aria-label="Close upload"><i data-lucide="x"></i></button></div>
      <div id="upStage"></div></div>`;
    icons();
    $('#upClose').onclick = () => (p.innerHTML = '');
    stageDrop();
  }
  function stageDrop() {
    $('#upStage').innerHTML = `<label class="dropzone block" tabindex="0" id="dz" role="button" aria-label="Choose a CSV or Excel file to upload">
        <input type="file" accept=".csv,.xlsx,.xls,.txt" class="sr-only" id="file"/>
        <div class="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center" style="background:var(--grad);color:var(--on-grad);box-shadow:0 12px 30px -10px rgba(124,92,255,.8)"><i data-lucide="cloud-upload"></i></div>
        <div class="font-semibold mt-4">Drag & drop your file here</div>
        <div class="text-sm muted mt-1">or <span class="grad-text font-semibold">browse your computer</span> · max 10 MB</div>
        <div class="flex justify-center gap-2 mt-4"><span class="tag"><i data-lucide="file-spreadsheet" style="width:12px;height:12px;margin-right:4px"></i>.csv</span><span class="tag"><i data-lucide="file-spreadsheet" style="width:12px;height:12px;margin-right:4px"></i>.xlsx</span></div>
      </label>`;
    icons();
    const dz = $('#dz'), input = $('#file');
    dz.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } };
    ['dragenter', 'dragover'].forEach((t) => dz.addEventListener(t, (e) => { e.preventDefault(); dz.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((t) => dz.addEventListener(t, (e) => { e.preventDefault(); dz.classList.remove('over'); }));
    dz.addEventListener('drop', (e) => e.dataTransfer.files[0] && previewFile(e.dataTransfer.files[0]));
    input.onchange = () => input.files[0] && previewFile(input.files[0]);
  }
  async function previewFile(file) {
    if (!/\.(csv|xlsx|xls|txt)$/i.test(file.name)) return toast('Please choose a .csv or .xlsx file', 'error');
    $('#upStage').innerHTML = `<div class="flex items-center gap-3 p-4 rounded-xl" style="background:var(--surface-2)"><i data-lucide="loader-circle" class="animate-spin" style="color:var(--violet)"></i><span class="text-sm">Analysing <b>${esc(file.name)}</b>…</span></div>
      <div class="flex gap-3 mt-4">${[1, 2, 3].map(() => '<div class="skel flex-1" style="height:76px"></div>').join('')}</div>`;
    icons();
    const fd = new FormData(); fd.append('file', file);
    let r;
    try { r = await api('/api/contacts/upload/preview', { form: fd }); } catch (e) { fail(e); stageDrop(); return; }
    st.preview = r;
    const listOpts = st.lists.map((l) => `<option value="${l.id}" ${String(st.list) === String(l.id) ? 'selected' : ''}>${esc(l.name)}</option>`).join('');
    $('#upStage').innerHTML = `
      <div class="flex items-center gap-2 text-sm muted mb-3"><i data-lucide="file-spreadsheet" style="width:16px"></i><b style="color:var(--text)">${esc(r.filename)}</b> · ${fmtNum(r.counts.total)} rows</div>
      <div class="flex flex-wrap gap-3">
        <div class="result-chip c-delivered slide-in"><div class="text-xs font-semibold flex items-center gap-1.5" style="color:var(--c)"><i data-lucide="circle-check" style="width:14px"></i>Valid</div><div class="num" data-rc="valid">0</div><div class="text-xs faint">${r.counts.existing ? `${fmtNum(r.counts.existing)} already in contacts (will update)` : 'ready to import'}</div></div>
        <div class="result-chip c-pending slide-in" style="animation-delay:90ms"><div class="text-xs font-semibold flex items-center gap-1.5" style="color:var(--c)"><i data-lucide="copy" style="width:14px"></i>Duplicates</div><div class="num" data-rc="duplicate">0</div><div class="text-xs faint">repeated in file · skipped</div></div>
        <div class="result-chip c-failed slide-in" style="animation-delay:180ms"><div class="text-xs font-semibold flex items-center gap-1.5" style="color:var(--c)"><i data-lucide="circle-x" style="width:14px"></i>Invalid</div><div class="num" data-rc="invalid">0</div><div class="text-xs faint">bad or missing phone · skipped</div></div>
      </div>
      <div class="mt-4 rounded-xl overflow-hidden" style="border:1px solid var(--border)"><div class="max-h-72 overflow-auto scroll-thin"><table class="tbl"><thead style="position:sticky;top:0;background:var(--surface-solid)"><tr><th>Row</th><th>Name</th><th>Phone (file)</th><th>Normalised</th><th>Tags</th><th>Result</th></tr></thead><tbody>
        ${r.rows.map((x) => `<tr><td class="faint tnum">${x.row}</td><td>${esc(x.name || '—')}</td><td class="tnum muted">${esc(x.raw_phone || '—')}</td><td class="tnum">${x.phone ? '+' + x.phone : '—'}</td><td class="text-sm muted">${esc(x.tags || '')}</td>
          <td>${x.status === 'valid' ? `<span class="chip c-delivered">${x.exists ? 'update' : 'new'}</span>` : x.status === 'duplicate' ? '<span class="chip c-pending">duplicate</span>' : `<span class="chip c-failed" title="${esc(x.reason)}">${esc(x.reason)}</span>`}</td></tr>`).join('')}
      </tbody></table></div>${r.counts.total > r.rows.length ? `<div class="text-xs faint px-4 py-2 border-t divider">Showing first ${r.rows.length} rows</div>` : ''}</div>
      <div class="flex flex-wrap items-end gap-3 mt-5">
        <div class="min-w-[220px]"><label class="label" for="impList">Add to list</label><select class="select" id="impList"><option value="">Don't add to a list</option>${listOpts}<option value="__new" ${st.lists.length ? '' : 'selected'}>+ Create new list…</option></select></div>
        <div class="min-w-[220px] ${st.lists.length ? 'hidden' : ''}" id="newLWrap"><label class="label" for="newL">New list name</label><input class="input" id="newL" placeholder="e.g. Leads – January" value="${esc(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '))}"/></div>
        <div class="flex-1"></div>
        <button class="btn btn-ghost" id="upAgain"><i data-lucide="refresh-cw"></i>Choose another file</button>
        <button class="btn btn-primary" id="impBtn" ${r.counts.valid ? '' : 'disabled'} data-busy="Importing…"><i data-lucide="check"></i>Import ${fmtNum(r.counts.valid)} contacts</button>
      </div>`;
    icons();
    ['valid', 'duplicate', 'invalid'].forEach((k, i) => setTimeout(() => countUp($(`[data-rc="${k}"]`), r.counts[k], { from: 0, dur: 900 }), 120 + i * 120));
    $('#impList').onchange = (e) => $('#newLWrap').classList.toggle('hidden', e.target.value !== '__new');
    $('#upAgain').onclick = stageDrop;
    $('#impBtn').onclick = (e) => withBusy(e.currentTarget, async () => {
      const v = $('#impList').value;
      const body = { token: r.token };
      if (v === '__new') { const n = $('#newL').value.trim(); if (!n) return toast('Please name the new list', 'error'); body.list_name = n; }
      else if (v) body.list_id = +v;
      try {
        const res = await api('/api/contacts/import', { body });
        toast(`Imported ${res.created} new and updated ${res.updated} existing contact(s)`);
        $('#upPanel').innerHTML = '';
        if (res.list_id) st.list = String(res.list_id);
        st.page = 1; await loadLists(); load();
      } catch (er) { fail(er); }
    });
  }
  $('#upBtn').onclick = openUpload;

  try { await loadLists(); } catch (e) { fail(e); }
  await load();
  if (sessionStorage.getItem('gloaro-open-upload')) { sessionStorage.removeItem('gloaro-open-upload'); openUpload(); }
});

/* ================= TEMPLATES ================= */
route(/^#\/templates$/, 'templates', 'Templates', async (el) => {
  el.innerHTML = `<div class="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div><h2 class="text-2xl font-semibold">Message templates</h2><p class="muted text-sm mt-1">Pre-approved WhatsApp templates. Variables like <span class="var-chip">{{1}}</span> are personalised per contact.</p></div>
      <div class="flex gap-2"><button class="btn btn-ghost" id="syncBtn" data-busy="Syncing…"><i data-lucide="refresh-cw"></i>Sync from Meta</button>
      <button class="btn btn-primary" id="addTpl"><i data-lucide="plus"></i>New template</button></div></div>
    <div id="tplNote"></div>
    <div id="tplGrid" class="grid md:grid-cols-2 xl:grid-cols-3 gap-4">${Array.from({ length: 3 }, () => `<div class="glass p-5">${skeletonRows(4)}</div>`).join('')}</div>`;
  icons();
  if (state.mode !== 'direct') {
    $('#tplNote').innerHTML = `<div class="glass-flat p-4 mb-5 flex gap-3 items-start text-sm"><i data-lucide="info" style="width:18px;color:var(--c-sent);flex-shrink:0"></i>
      <div><b>${state.mode === 'mock' ? 'Mock' : 'n8n'} mode:</b> <span class="muted">add templates manually below. Switch to <a href="#/settings" class="underline">Direct mode</a> to sync your approved templates straight from Meta.</span></div></div>`;
    $('#syncBtn').title = 'Available in Direct mode';
  }
  const load = async () => {
    const rows = await api('/api/templates');
    if (!el.isConnected) return;
    $('#tplGrid').innerHTML = rows.length ? rows.map((t) => `
      <article class="glass p-5 flex flex-col fade-in">
        <div class="flex items-start justify-between gap-3"><div class="min-w-0"><h3 class="font-semibold truncate" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.95rem">${esc(t.name)}</h3>
          <div class="flex flex-wrap gap-1.5 mt-2"><span class="tag">${esc(t.language)}</span><span class="tag">${esc(t.category)}</span><span class="tag">${t.source === 'meta' ? 'Synced from Meta' : 'Manual'}</span></div></div>
          ${statusChip(String(t.status).toLowerCase(), t.status)}</div>
        <div class="mt-4 p-3.5 rounded-xl text-sm leading-relaxed flex-1" style="background:var(--surface-2);border:1px solid var(--border)">
          ${t.header ? `<div class="font-semibold mb-1.5">${highlightVars(t.header)}</div>` : ''}<div style="white-space:pre-wrap">${highlightVars(t.body)}</div>
          ${t.footer ? `<div class="faint text-xs mt-2">${esc(t.footer)}</div>` : ''}</div>
        <div class="flex items-center justify-between mt-4 text-xs faint"><span>${t.variables_count} variable${t.variables_count === 1 ? '' : 's'} · added ${fmtDate(t.created_at)}</span>
          <button class="icon-btn" data-del="${t.id}" aria-label="Delete template ${esc(t.name)}" title="Delete"><i data-lucide="trash-2"></i></button></div>
      </article>`).join('')
      : `<div class="glass md:col-span-2 xl:col-span-3">${emptyState({ title: 'No templates yet', text: 'Create a template to start sending campaigns.', cta: '<button class="btn btn-primary" onclick="document.getElementById(\'addTpl\').click()"><i data-lucide="plus"></i>New template</button>' })}</div>`;
    icons();
    $$('[data-del]', $('#tplGrid')).forEach((b) => (b.onclick = async () => {
      if (!(await confirmDialog('Campaigns already sent keep their history.', { title: 'Delete template?', confirm: 'Delete', danger: true }))) return;
      try { await api(`/api/templates/${b.dataset.del}`, { method: 'DELETE' }); toast('Template deleted'); load(); } catch (e) { fail(e); }
    }));
  };
  $('#syncBtn').onclick = (e) => withBusy(e.currentTarget, async () => {
    try { const r = await api('/api/templates/sync', { method: 'POST' }); toast(`Synced ${r.count} template(s) from Meta`); load(); } catch (er) { fail(er); }
  });
  $('#addTpl').onclick = () => {
    const m = openModal({
      title: 'New template', width: 620,
      body: `<div class="grid sm:grid-cols-2 gap-4">
          <div class="sm:col-span-2"><label class="label" for="tn">Name</label><input class="input" id="tn" placeholder="e.g. new_year_offer" maxlength="80"/><p class="text-xs faint mt-1">Lowercase letters, numbers and underscores — must match the name approved in Meta.</p></div>
          <div><label class="label" for="tl">Language</label><select class="select" id="tl"><option value="en">English (en)</option><option value="en_US">English US (en_US)</option><option value="hi">Hindi (hi)</option><option value="ta">Tamil (ta)</option></select></div>
          <div><label class="label" for="tc">Category</label><select class="select" id="tc"><option>MARKETING</option><option>UTILITY</option><option>AUTHENTICATION</option></select></div>
          <div class="sm:col-span-2"><label class="label" for="th">Header <span class="faint">(optional)</span></label><input class="input" id="th" maxlength="60" placeholder="e.g. New Year Offer"/></div>
          <div class="sm:col-span-2"><label class="label" for="tb">Body</label><textarea class="textarea" id="tb" rows="4" maxlength="1024" placeholder="Hi {{1}}, ring in the new year with {{2}} off…"></textarea>
            <div class="flex justify-between text-xs faint mt-1"><span id="tvars">0 variables</span><span id="tlen">0 / 1024</span></div>
            <div class="mt-2 p-3 rounded-xl text-sm hidden" id="tprev" style="background:var(--surface-2);border:1px solid var(--border)"></div></div>
          <div class="sm:col-span-2"><label class="label" for="tf">Footer <span class="faint">(optional)</span></label><input class="input" id="tf" maxlength="60" placeholder="Reply STOP to unsubscribe"/></div>
        </div>`,
      footer: '<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="tsave" data-busy="Saving…">Save template</button>',
    });
    $('#tn').oninput = (e) => (e.target.value = e.target.value.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, ''));
    $('#tb').oninput = (e) => {
      const v = e.target.value; const n = new Set([...v.matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map((x) => x[1])).size;
      $('#tvars').textContent = `${n} variable${n === 1 ? '' : 's'}`; $('#tlen').textContent = `${v.length} / 1024`;
      $('#tprev').classList.toggle('hidden', !v.trim()); $('#tprev').innerHTML = highlightVars(v);
    };
    $('#tsave').onclick = (e) => withBusy(e.currentTarget, async () => {
      const body = { name: $('#tn').value.trim(), language: $('#tl').value, category: $('#tc').value, header: $('#th').value.trim(), body: $('#tb').value.trim(), footer: $('#tf').value.trim() };
      if (!body.name) return toast('Template name is required', 'error');
      if (!body.body) return toast('Template body is required', 'error');
      try { await api('/api/templates', { body }); m.close(); toast('Template saved'); load(); } catch (er) { fail(er); }
    });
  };
  await load();
  if (sessionStorage.getItem('gloaro-new-template')) { sessionStorage.removeItem('gloaro-new-template'); $('#addTpl').click(); }
});

/* ================= INBOX ================= */
route(/^#\/inbox$/, 'inbox', 'Inbox', async (el) => {
  el.innerHTML = `<div class="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div><h2 class="text-2xl font-semibold">Inbox</h2><p class="muted text-sm mt-1">Customer replies to your campaigns, newest first.</p></div>
      ${state.mode === 'mock' ? '<button class="btn btn-ghost" id="simBtn"><i data-lucide="message-square-text"></i>Simulate incoming message</button>' : ''}</div>
    <div class="glass" id="inList"><div class="px-5">${skeletonRows(6, 44)}</div></div>`;
  icons();
  const load = async () => {
    const rows = await api('/api/inbox');
    if (!el.isConnected) return;
    $('#inList').innerHTML = rows.length ? `<ul class="divide-y" style="--tw-divide-opacity:1">${rows.map((m) => `
      <li class="flex gap-3.5 px-5 py-4 fade-in" style="border-color:var(--border)">
        ${avatar(m.name || m.from_phone, m.from_phone, 40)}
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-baseline gap-x-2"><span class="font-semibold">${esc(m.name || 'Unknown')}</span><span class="text-xs faint tnum">${fmtPhone(m.from_phone)}</span>
            ${m.opted_out ? '<span class="chip c-failed" style="height:1.25rem">opted out</span>' : ''}
            <span class="ml-auto text-xs faint whitespace-nowrap" title="${esc(fmtDateTime(m.received_at))}">${timeAgo(m.received_at)}</span></div>
          <div class="mt-1.5 inline-block px-3.5 py-2 rounded-2xl rounded-tl-sm text-sm max-w-full" style="background:var(--surface-2);border:1px solid var(--border);word-break:break-word">${esc(m.text)}</div>
          ${m.auto_reply ? `<div class="mt-2 flex items-start gap-1.5 text-xs muted"><i data-lucide="bot" style="width:14px;height:14px;color:var(--c-read);flex-shrink:0;margin-top:1px"></i><span><b>Auto-replied:</b> ${esc(m.auto_reply)}</span></div>` : ''}
        </div></li>`).join('')}</ul>`
      : emptyState({ art: 'chat', title: 'No replies yet', text: 'When customers reply to your WhatsApp campaigns, their messages show up here.', cta: state.mode === 'mock' ? '<button class="btn btn-primary" onclick="document.getElementById(\'simBtn\').click()"><i data-lucide="message-square-text"></i>Simulate a reply</button>' : '<a href="#/campaigns/new" class="btn btn-primary"><i data-lucide="send"></i>Send a campaign</a>' });
    icons();
  };
  $('#simBtn') && ($('#simBtn').onclick = async () => {
    let sample = null;
    try { sample = (await api('/api/contacts?size=1')).rows[0]; } catch { /* ignore */ }
    const m = openModal({
      title: 'Simulate incoming message', width: 480,
      body: `<p class="text-sm muted mb-4">Mock mode only — behaves exactly like a real WhatsApp reply arriving via the Meta webhook. Try <b>PRICE</b>, <b>HOURS</b> or <b>STOP</b>.</p>
        <label class="label" for="sp">From phone</label><input class="input" id="sp" value="${esc(sample ? sample.phone : '919840012345')}"/>
        <label class="label mt-4" for="stx">Message</label><input class="input" id="stx" value="PRICE" maxlength="1000"/>
        <div class="flex flex-wrap gap-2 mt-3">${['PRICE', 'HOURS', 'LOCATION', 'STOP', 'Is this available in blue?'].map((t) => `<button class="tag cursor-pointer hover:opacity-80" data-qt="${esc(t)}">${esc(t)}</button>`).join('')}</div>`,
      footer: '<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="sgo" data-busy="Sending…"><i data-lucide="send"></i>Receive message</button>',
    });
    $$('[data-qt]', m.el).forEach((b) => (b.onclick = () => ($('#stx').value = b.dataset.qt)));
    $('#sgo').onclick = (e) => withBusy(e.currentTarget, async () => {
      try {
        const r = await api('/api/inbox/simulate', { body: { phone: $('#sp').value, text: $('#stx').value } });
        m.close(); toast(r.reply ? 'Message received · auto-reply sent' : 'Message received'); load();
      } catch (er) { fail(er); }
    });
  });
  await load();
});

/* ================= AUTO-REPLIES ================= */
route(/^#\/auto-replies$/, 'auto-replies', 'Auto-replies', async (el) => {
  el.innerHTML = `<div class="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div><h2 class="text-2xl font-semibold">Auto-replies</h2><p class="muted text-sm mt-1">Instant answers when a customer's message matches a keyword — sent free inside WhatsApp's 24-hour service window.</p></div>
      <button class="btn btn-primary" id="addRule"><i data-lucide="plus"></i>New rule</button></div>
    <div class="grid md:grid-cols-2 gap-4 mb-5">
      <div class="glass-flat p-4 flex gap-3 items-start"><div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style="background:color-mix(in srgb, var(--c-failed) 14%, transparent);color:var(--c-failed)"><i data-lucide="shield-check"></i></div>
        <div><div class="font-semibold flex items-center gap-2">STOP <span class="tag">built-in</span></div><p class="text-sm muted mt-0.5">Also UNSUBSCRIBE. Marks the contact as opted out and confirms by reply. Opted-out contacts are skipped in every campaign.</p></div></div>
      <div class="glass-flat p-4 flex gap-3 items-start"><div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style="background:color-mix(in srgb, var(--c-delivered) 14%, transparent);color:var(--c-delivered)"><i data-lucide="user-check"></i></div>
        <div><div class="font-semibold flex items-center gap-2">START <span class="tag">built-in</span></div><p class="text-sm muted mt-0.5">Re-subscribes a contact who previously opted out.</p></div></div>
    </div>
    <div class="glass" id="rules"><div class="px-5">${skeletonRows(4)}</div></div>`;
  icons();
  const edit = (r = null) => {
    const m = openModal({
      title: r ? 'Edit rule' : 'New auto-reply rule', width: 520,
      body: `<label class="label" for="rk">Keyword</label><input class="input" id="rk" maxlength="40" placeholder="e.g. PRICE" value="${esc(r?.keyword || '')}" style="text-transform:uppercase"/>
        <p class="text-xs faint mt-1">Matches when the message is the keyword or contains it as a whole word (case-insensitive).</p>
        <label class="label mt-4" for="rr">Reply</label><textarea class="textarea" id="rr" maxlength="1000" rows="4" placeholder="Here's our latest price list…">${esc(r?.reply_text || '')}</textarea>
        <label class="flex items-center gap-3 mt-4 text-sm cursor-pointer"><button class="switch" role="switch" id="ren" aria-checked="${r ? !!r.enabled : true}" aria-label="Enabled"></button>Enabled</label>`,
      footer: '<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="rsave" data-busy="Saving…">Save rule</button>',
    });
    $('#ren').onclick = (e) => e.currentTarget.setAttribute('aria-checked', e.currentTarget.getAttribute('aria-checked') !== 'true');
    $('#rsave').onclick = (e) => withBusy(e.currentTarget, async () => {
      const body = { keyword: $('#rk').value.trim(), reply_text: $('#rr').value.trim(), enabled: $('#ren').getAttribute('aria-checked') === 'true' };
      if (!body.keyword) return toast('Keyword is required', 'error');
      if (!body.reply_text) return toast('Reply text is required', 'error');
      try { await api(r ? `/api/auto-replies/${r.id}` : '/api/auto-replies', { method: r ? 'PUT' : 'POST', body }); m.close(); toast(r ? 'Rule updated' : 'Rule created'); load(); } catch (er) { fail(er); }
    });
  };
  const load = async () => {
    const rows = await api('/api/auto-replies');
    if (!el.isConnected) return;
    $('#rules').innerHTML = rows.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Keyword</th><th>Reply</th><th>Enabled</th><th class="text-right">Actions</th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td><span class="kbd" style="font-size:.8rem;padding:.2rem .5rem;font-weight:600;color:var(--text)">${esc(r.keyword)}</span></td>
        <td class="text-sm" style="max-width:520px"><span class="line-clamp-2">${esc(r.reply_text)}</span></td>
        <td><button class="switch" role="switch" aria-checked="${!!r.enabled}" data-tog="${r.id}" aria-label="Toggle ${esc(r.keyword)}"></button></td>
        <td class="text-right whitespace-nowrap"><button class="icon-btn" data-edit="${r.id}" aria-label="Edit ${esc(r.keyword)}" title="Edit"><i data-lucide="pencil"></i></button>
          <button class="icon-btn" data-del="${r.id}" aria-label="Delete ${esc(r.keyword)}" title="Delete"><i data-lucide="trash-2"></i></button></td></tr>`).join('')}
      </tbody></table></div>`
      : emptyState({ art: 'chat', title: 'No auto-reply rules', text: 'Answer common questions like price or opening hours instantly.', cta: '<button class="btn btn-primary" onclick="document.getElementById(\'addRule\').click()"><i data-lucide="plus"></i>Create a rule</button>' });
    icons();
    $$('[data-tog]').forEach((b) => (b.onclick = async () => {
      const on = b.getAttribute('aria-checked') !== 'true';
      b.setAttribute('aria-checked', on);
      try { await api(`/api/auto-replies/${b.dataset.tog}`, { method: 'PUT', body: { enabled: on } }); toast(on ? 'Rule enabled' : 'Rule paused', 'info', 1800); } catch (e) { b.setAttribute('aria-checked', !on); fail(e); }
    }));
    $$('[data-edit]').forEach((b) => (b.onclick = () => edit(rows.find((r) => r.id === +b.dataset.edit))));
    $$('[data-del]').forEach((b) => (b.onclick = async () => {
      if (!(await confirmDialog('Customers will no longer get this automatic answer.', { title: 'Delete rule?', confirm: 'Delete', danger: true }))) return;
      try { await api(`/api/auto-replies/${b.dataset.del}`, { method: 'DELETE' }); toast('Rule deleted'); load(); } catch (e) { fail(e); }
    }));
  };
  $('#addRule').onclick = () => edit();
  await load();
});

/* ================= SETTINGS ================= */
route(/^#\/settings$/, 'settings', 'Settings', async (el) => {
  el.innerHTML = `<div class="max-w-5xl"><div class="skel mb-6" style="height:30px;width:30%"></div>${Array.from({ length: 3 }, () => `<div class="glass p-6 mb-4">${skeletonRows(3, 30)}</div>`).join('')}</div>`;
  const s = await api('/api/settings');
  if (!el.isConnected) return;
  const webhook = location.origin + s.webhook_path;
  const MODES = [
    { k: 'mock', t: 'Mock', d: 'Simulated sending — no credentials needed. Statuses progress queued → sent → delivered → read, ~5% fail, and a few customers reply.', ic: 'sparkles' },
    { k: 'direct', t: 'Direct (Meta)', d: 'Sends through the WhatsApp Cloud API with your access token. Status updates arrive via the webhook below.', ic: 'zap' },
    { k: 'n8n', t: 'n8n relay', d: 'Posts each message to your n8n workflow webhook, which returns a messageId. Ideal for custom routing.', ic: 'webhook' },
  ];
  const cred = (label, c, hint) => `<div class="flex items-center justify-between gap-3 py-3 border-b divider last:border-0">
      <div class="min-w-0"><div class="text-sm font-medium">${label}</div><div class="text-xs faint">${hint}</div></div>
      <div class="flex items-center gap-3">${c.masked ? `<span class="text-xs faint tnum">${esc(c.masked)}</span>` : ''}${c.configured ? '<span class="chip c-delivered"><span class="dot"></span>configured</span>' : '<span class="chip c-failed"><span class="dot"></span>missing</span>'}</div></div>`;
  el.innerHTML = `<div class="max-w-5xl">
    <div class="mb-6"><h2 class="text-2xl font-semibold">Settings</h2><p class="muted text-sm mt-1">Sending mode, credentials, throughput and webhook.</p></div>

    <section class="glass p-6 mb-4">
      <h3 class="font-semibold">Send mode</h3><p class="text-sm muted mt-0.5">Saved in the database and overrides <code class="kbd">SEND_MODE</code> in .env (currently <b>${esc(s.env_send_mode)}</b>).</p>
      <div class="grid md:grid-cols-3 gap-3 mt-4" id="modes">${MODES.map((m) => `
        <button type="button" class="pick ${s.send_mode === m.k ? 'active' : ''}" data-mode="${m.k}" aria-pressed="${s.send_mode === m.k}">
          <div class="flex items-center gap-2 font-semibold"><i data-lucide="${m.ic}" style="width:17px"></i>${m.t}${s.send_mode === m.k ? '<i data-lucide="circle-check" class="ml-auto" style="width:17px;color:var(--c-delivered)"></i>' : ''}</div>
          <p class="text-xs muted mt-2 leading-relaxed">${m.d}</p></button>`).join('')}</div>
    </section>

    <div class="grid lg:grid-cols-2 gap-4 mb-4">
      <section class="glass p-6">
        <div class="flex items-center justify-between gap-3"><div><h3 class="font-semibold">Meta credentials</h3><p class="text-sm muted mt-0.5">Read from <code class="kbd">.env</code> · values are never shown.</p></div>
          <span class="tag">Graph ${esc(s.credentials.graph_version)}</span></div>
        <div class="mt-3">
          ${cred('Phone number ID', s.credentials.phone_number_id, 'META_PHONE_NUMBER_ID')}
          ${cred('WhatsApp Business Account ID', s.credentials.waba_id, 'META_WABA_ID')}
          ${cred('Access token', s.credentials.access_token, 'META_ACCESS_TOKEN')}
          ${cred('n8n webhook URL', s.credentials.n8n_webhook_url, 'N8N_WEBHOOK_URL')}
        </div>
        <div class="flex flex-wrap items-center gap-3 mt-4"><button class="btn btn-ghost" id="testBtn" data-busy="Testing…"><i data-lucide="plug"></i>Test connection</button><span id="testRes" class="text-sm"></span></div>
      </section>

      <section class="glass p-6">
        <h3 class="font-semibold">Throughput & cost</h3><p class="text-sm muted mt-0.5">Used by the send queue and campaign estimates.</p>
        <div class="grid grid-cols-2 gap-4 mt-4">
          <div><label class="label" for="rate">Messages per second</label><input class="input tnum" id="rate" type="number" min="0.2" max="80" step="0.5" value="${esc(s.rate_per_second)}"/></div>
          <div><label class="label" for="cost">Cost per message</label><div class="relative"><span class="absolute left-3 top-1/2 -translate-y-1/2 faint text-sm">₹</span><input class="input tnum pl-7" id="cost" type="number" min="0" max="100" step="0.01" value="${esc(s.cost_per_message)}"/></div></div>
          <div class="col-span-2"><label class="label" for="biz">Business display name</label><input class="input" id="biz" maxlength="60" value="${esc(s.business_name)}"/><p class="text-xs faint mt-1">Shown in the campaign preview phone.</p></div>
        </div>
        <button class="btn btn-primary mt-5" id="saveBtn" data-busy="Saving…"><i data-lucide="check"></i>Save changes</button>
      </section>
    </div>

    <section class="glass p-6">
      <h3 class="font-semibold">Webhook</h3><p class="text-sm muted mt-0.5">Paste these into Meta → WhatsApp → Configuration → Webhook, then subscribe to the <b>messages</b> field.</p>
      <div class="grid md:grid-cols-2 gap-4 mt-4">
        <div><label class="label" for="wu">Callback URL</label><div class="flex gap-2"><input class="input tnum" id="wu" readonly value="${esc(webhook)}"/><button class="btn btn-ghost" data-copy="${esc(webhook)}" aria-label="Copy callback URL"><i data-lucide="copy"></i></button></div>
          ${/localhost|127\.0\.0\.1/.test(location.host) ? '<p class="text-xs mt-1.5" style="color:var(--c-pending,#F59E0B)">Localhost is not reachable by Meta — expose it with <code>ngrok http 3000</code> and use the https URL.</p>' : ''}</div>
        <div><label class="label" for="vt">Verify token</label><div class="flex gap-2"><input class="input" id="vt" readonly value="${esc(s.verify_token)}"/><button class="btn btn-ghost" data-copy="${esc(s.verify_token)}" aria-label="Copy verify token"><i data-lucide="copy"></i></button></div></div>
      </div>
    </section></div>`;
  icons();
  $$('[data-copy]').forEach((b) => (b.onclick = () => copyText(b.dataset.copy)));
  $$('#modes [data-mode]').forEach((b) => (b.onclick = async () => {
    const m = b.dataset.mode; if (m === state.mode) return;
    try { await api('/api/settings', { method: 'PUT', body: { send_mode: m } }); setMode(m); toast(`Send mode switched to ${m}`); router(); } catch (e) { fail(e); }
  }));
  $('#saveBtn').onclick = (e) => withBusy(e.currentTarget, async () => {
    try {
      await api('/api/settings', { method: 'PUT', body: { rate_per_second: $('#rate').value, cost_per_message: $('#cost').value, business_name: $('#biz').value } });
      state.business = $('#biz').value.trim(); toast('Settings saved');
    } catch (er) { fail(er); }
  });
  $('#testBtn').onclick = (e) => withBusy(e.currentTarget, async () => {
    const out = $('#testRes');
    try { const r = await api('/api/settings/test-connection', { method: 'POST' }); out.innerHTML = `<span style="color:var(--c-delivered)">✓ ${esc(r.message)}</span>`; }
    catch (er) { out.innerHTML = `<span style="color:var(--c-failed)">${esc(er.message)}</span>`; }
  });
});
