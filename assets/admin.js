/* SFI staff CRM */
(() => {
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CFG = window.SFI_CONFIG;
const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth:{ persistSession:true, detectSessionInUrl:true, flowType:'implicit' } });

const STATUSES = [
  ['new','New'], ['contacted','Contacted'], ['enrolled','Enrolled'], ['waitlist','Waitlist'], ['closed','Closed']
];
const label = s => (STATUSES.find(x => x[0] === s) || [s,s])[1];
let me = null, rows = [], filter = 'all', query = '', openId = null;

const toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); };
const show = id => ['authView','denyView','appView'].forEach(v => $('#'+v).hidden = v !== id);
const fmtDate = d => new Date(d).toLocaleDateString('en-US', {month:'short', day:'numeric', year: new Date(d).getFullYear() === new Date().getFullYear() ? undefined : 'numeric'});
const fmtTime = d => new Date(d).toLocaleString('en-US', {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'});
const digits = s => String(s||'').replace(/\D/g,'');
const fmtPhone = s => { const d = digits(s).replace(/^1(?=\d{10}$)/,''); return d.length === 10 ? `(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6)}` : (s||''); };

/* ---------------- auth ---------------- */
let pendingEmail = '';
$('#emailForm').addEventListener('submit', async e => {
  e.preventDefault(); $('#authErr').textContent = '';
  pendingEmail = $('#authEmail').value.trim().toLowerCase();
  const btn = $('button', e.target); btn.disabled = true; btn.textContent = 'Sending…';
  const { error } = await sb.auth.signInWithOtp({ email: pendingEmail, options:{ emailRedirectTo: location.origin + location.pathname } });
  btn.disabled = false; btn.textContent = 'Email me a code';
  if (error) { $('#authErr').textContent = /rate|seconds/i.test(error.message) ? 'Too many tries. Please wait a minute and try again.' : error.message; return; }
  $('#emailForm').hidden = true; $('#codeForm').hidden = false;
  $('#authHint').innerHTML = `We sent a code to <b>${esc(pendingEmail)}</b>. Type it below, or tap the link in the email.`;
  $('#authCode').focus();
});
$('#codeForm').addEventListener('submit', async e => {
  e.preventDefault(); $('#authErr').textContent = '';
  const token = digits($('#authCode').value);
  const btn = $('button[type=submit]', e.target); btn.disabled = true; btn.textContent = 'Checking…';
  let { error } = await sb.auth.verifyOtp({ email: pendingEmail, token, type:'email' });
  if (error) ({ error } = await sb.auth.verifyOtp({ email: pendingEmail, token, type:'signup' }));
  btn.disabled = false; btn.textContent = 'Sign in';
  if (error) $('#authErr').textContent = 'That code didn\'t work. Check the newest email, or send a new code.';
});
$('#codeBack').addEventListener('click', () => { $('#codeForm').hidden = true; $('#emailForm').hidden = false; $('#authHint').textContent = 'Enter your work email. We\'ll send you a sign-in code.'; });
const signOut = async () => { await sb.auth.signOut(); location.reload(); };
$('#signOut').addEventListener('click', signOut);
$('#denyOut').addEventListener('click', signOut);

async function boot(session){
  if (!session) { show('authView'); return; }
  me = session.user.email.toLowerCase();
  const { data: ok, error } = await sb.rpc('is_admin');
  if (error || !ok) { $('#denyEmail').textContent = me; show('denyView'); return; }
  $('#whoAmI').textContent = me;
  show('appView');
  loadRows(); loadAdmins();
}
let booted = false;
sb.auth.onAuthStateChange((evt, session) => {
  if (evt === 'SIGNED_OUT') { booted = false; show('authView'); return; }
  if (!booted && (evt === 'INITIAL_SESSION' || evt === 'SIGNED_IN')) { if (session) booted = true; setTimeout(() => boot(session), 0); }
});

/* ---------------- families ---------------- */
async function loadRows(){
  const { data, error } = await sb.from('registrations').select('*').order('created_at', {ascending:false}).limit(1000);
  if (error) { toast('Could not load families: ' + error.message); return; }
  rows = data; renderAll();
}
$('#refresh').addEventListener('click', () => { loadRows(); toast('Up to date'); });

function renderAll(){ renderStats(); renderTabs(); renderRows(); if (openId) renderDrawer(); }
function renderStats(){
  const week = Date.now() - 7*864e5;
  const kids = rows.reduce((n,r) => n + (r.children||[]).length, 0);
  const s = [
    ['Families', rows.length], ['New this week', rows.filter(r => +new Date(r.created_at) > week).length, true],
    ['Kids signed up', kids], ['Enrolled', rows.filter(r => r.status === 'enrolled').length]
  ];
  $('#stats').innerHTML = s.map(([l,v,hl]) => `<div class="stat ${hl?'hl':''}"><small>${l}</small><b>${v}</b></div>`).join('');
  const n = rows.filter(r => r.status === 'new').length;
  $('#greet').textContent = n ? `${n} ${n===1?'family is':'families are'} waiting for a first call.` : 'Everyone has been contacted. Nice work.';
}
function renderTabs(){
  const count = s => s === 'all' ? rows.length : rows.filter(r => r.status === s).length;
  $('#statusTabs').innerHTML = [['all','All'], ...STATUSES].map(([k,l]) => `<button role="tab" data-s="${k}" class="${filter===k?'on':''}" aria-selected="${filter===k}">${l} <span class="c">${count(k)}</span></button>`).join('');
}
$('#statusTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.s; renderTabs(); renderRows(); });
$('#q').addEventListener('input', e => { query = e.target.value.trim().toLowerCase(); renderRows(); });

const visible = () => rows.filter(r => (filter === 'all' || r.status === filter) && (!query || [r.parent_name, r.phone, digits(r.phone), r.email, r.program, ...(r.children||[]).map(c => `${c.first} ${c.last}`)].join(' ').toLowerCase().includes(query)));
function renderRows(){
  const v = visible();
  $('#rows').innerHTML = v.map(r => `<tr data-id="${r.id}" tabindex="0">
    <td class="p">${r.status==='new'?'<span class="new-dot" aria-label="New"></span>':''}<b style="display:inline">${esc(r.parent_name)}</b><small style="display:block">${esc(r.relationship||'')}${r.language && r.language!=='English'?' · '+esc(r.language):''}</small></td>
    <td><div class="kidchips">${(r.children||[]).map(c => `<span class="kidchip">${esc(c.first)}${c.age?', '+esc(c.age):''}</span>`).join('')}</div></td>
    <td>${esc(r.program||'—')}</td>
    <td class="tel">${esc(fmtPhone(r.phone))}</td>
    <td class="when">${fmtDate(r.created_at)}</td>
    <td><span class="st st-${r.status}">${label(r.status)}</span></td></tr>`).join('');
  const empty = $('#empty');
  empty.hidden = v.length > 0;
  if (!v.length) empty.innerHTML = rows.length ? `<h3>No matches</h3><p>Try a different search or status.</p>` : `<h3>No sign-ups yet</h3><p>When a family fills out the sign-up on the website, they'll show up here.</p>`;
}
$('#rows').addEventListener('click', e => { const tr = e.target.closest('tr'); if (tr) openDrawer(tr.dataset.id); });
$('#rows').addEventListener('keydown', e => { if (e.key === 'Enter') { const tr = e.target.closest('tr'); if (tr) openDrawer(tr.dataset.id); } });

/* ---------------- drawer ---------------- */
const drawer = $('#drawer'), scrim = $('#scrim');
let notes = [];
async function openDrawer(id){
  openId = id; renderDrawer();
  drawer.classList.add('open'); drawer.setAttribute('aria-hidden','false'); scrim.hidden = false;
  const { data } = await sb.from('registration_notes').select('*').eq('registration_id', id).order('created_at');
  notes = data || []; if (openId === id) renderNotes();
}
function closeDrawer(){ openId = null; drawer.classList.remove('open'); drawer.setAttribute('aria-hidden','true'); scrim.hidden = true; }
scrim.addEventListener('click', closeDrawer);
addEventListener('keydown', e => { if (e.key === 'Escape' && openId) closeDrawer(); });

const kv = pairs => `<dl class="kv">${pairs.filter(([,v]) => v !== undefined && v !== null && String(v).trim() !== '').map(([k,v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
function renderDrawer(){
  const r = rows.find(x => x.id === openId); if (!r) return closeDrawer();
  const tel = digits(r.phone);
  $('#drawerIn').innerHTML = `
    <div class="d-head"><div><h2>${esc(r.parent_name)}</h2></div><button class="d-x" id="dClose" aria-label="Close">✕</button></div>
    <p class="d-sub">Signed up ${fmtTime(r.created_at)}${r.relationship?' · '+esc(r.relationship):''}</p>
    <div class="d-actions">
      ${tel?`<a class="btn btn-primary btn-sm" href="tel:+1${tel.slice(-10)}">Call</a><a class="btn btn-quiet btn-sm" href="sms:+1${tel.slice(-10)}">Text</a>`:''}
      ${r.email?`<a class="btn btn-quiet btn-sm" href="mailto:${esc(r.email)}">Email</a>`:''}
    </div>
    <div class="d-status" role="group" aria-label="Status">${STATUSES.map(([k,l]) => `<button data-status="${k}" class="${r.status===k?'on st-'+k:''}" aria-pressed="${r.status===k}">${l}</button>`).join('')}</div>

    <div class="card"><h3>${(r.children||[]).length > 1 ? 'KIDS' : 'CHILD'}</h3>
      ${(r.children||[]).map(c => `<div class="kid"><h4>${esc([c.first,c.last].filter(Boolean).join(' '))}${c.age?`, ${esc(c.age)}`:''}</h4>
        ${c.health?`<p style="margin-bottom:8px"><span class="warn">Health: ${esc(c.health)}</span></p>`:''}
        ${kv([['Grade',esc(c.grade)],['School',esc(c.school)],['T-shirt',esc(c.shirt)],['About them',esc(c.about)]])}</div>`).join('') || '<p class="muted">No children listed.</p>'}
    </div>

    <div class="card"><h3>PROGRAM</h3>${kv([['Looking for',esc(r.program)],['When',esc(r.timing)],['Loves',esc((r.interests||[]).join(', '))]])}</div>

    <div class="card"><h3>CONTACT</h3>${kv([['Phone',esc(fmtPhone(r.phone))],['Email',esc(r.email)],['Prefers',esc(r.contact_pref)],['Best time',esc(r.best_time)],['Language',esc(r.language)]])}</div>

    <div class="card"><h3>SAFETY</h3>${kv([['Emergency',esc(r.emergency_name)],['Their phone',esc(fmtPhone(r.emergency_phone))],['Relationship',esc(r.emergency_rel)],['May pick up',esc(r.pickup_names)]])}</div>

    ${(r.message||r.heard_from)?`<div class="card"><h3>FROM THE PARENT</h3>${kv([['Message',esc(r.message)],['Heard about us',esc(r.heard_from)]])}</div>`:''}

    <div class="card"><h3>STAFF NOTES</h3><div class="notes" id="notes"><p class="muted">Loading…</p></div>
      <form class="note-form" id="noteForm"><textarea id="noteText" placeholder="Called, left a voicemail…" aria-label="New note"></textarea><button class="btn btn-primary btn-sm" type="submit">Add note</button></form>
    </div>

    <p style="margin-top:24px"><button class="link danger" id="delReg">Delete this sign-up</button></p>`;
  renderNotes();
}
function renderNotes(){
  const el = $('#notes'); if (!el) return;
  el.innerHTML = notes.length ? notes.map(n => `<div class="note-i">${esc(n.body)}<small>${esc(n.author)} · ${fmtTime(n.created_at)}</small></div>`).join('') : '<p class="muted">No notes yet.</p>';
}
$('#drawerIn').addEventListener('click', async e => {
  if (e.target.closest('#dClose')) return closeDrawer();
  const sbtn = e.target.closest('[data-status]');
  if (sbtn) {
    const status = sbtn.dataset.status, r = rows.find(x => x.id === openId);
    if (r.status === status) return;
    const prev = r.status; r.status = status; renderAll();
    const { error } = await sb.from('registrations').update({ status }).eq('id', r.id);
    if (error) { r.status = prev; renderAll(); toast('Could not save: ' + error.message); } else toast('Marked ' + label(status).toLowerCase());
    return;
  }
  if (e.target.closest('#delReg')) {
    const r = rows.find(x => x.id === openId);
    if (!confirm(`Delete ${r.parent_name}'s sign-up? This can't be undone.`)) return;
    const { error } = await sb.from('registrations').delete().eq('id', r.id);
    if (error) return toast('Could not delete: ' + error.message);
    rows = rows.filter(x => x.id !== r.id); closeDrawer(); renderAll(); toast('Deleted');
  }
});
$('#drawerIn').addEventListener('submit', async e => {
  if (e.target.id !== 'noteForm') return; e.preventDefault();
  const body = $('#noteText').value.trim(); if (!body) return;
  const { data, error } = await sb.from('registration_notes').insert({ registration_id: openId, body }).select().single();
  if (error) return toast('Could not add note: ' + error.message);
  notes.push(data); $('#noteText').value = ''; renderNotes();
});

/* ---------------- CSV ---------------- */
$('#exportCsv').addEventListener('click', () => {
  const head = ['Signed up','Status','Parent','Relationship','Phone','Email','Prefers','Best time','Language','Program','When','Interests','Children','Health notes','Emergency contact','Emergency phone','May pick up','Message','Heard from'];
  const cell = v => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g,'""')}"`; };
  const lines = visible().map(r => [fmtTime(r.created_at), label(r.status), r.parent_name, r.relationship, r.phone, r.email, r.contact_pref, r.best_time, r.language, r.program, r.timing, (r.interests||[]).join('; '),
    (r.children||[]).map(c => `${c.first} ${c.last} (${c.age})`).join('; '), (r.children||[]).filter(c => c.health).map(c => `${c.first}: ${c.health}`).join('; '),
    r.emergency_name, r.emergency_phone, r.pickup_names, r.message, r.heard_from].map(cell).join(','));
  const blob = new Blob([[head.map(cell).join(','), ...lines].join('\n')], {type:'text/csv'});
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `sfi-families-${new Date().toISOString().slice(0,10)}.csv` });
  a.click(); URL.revokeObjectURL(a.href);
});

/* ---------------- staff access ---------------- */
$$('.side-nav button').forEach(b => b.addEventListener('click', () => {
  $$('.side-nav button').forEach(x => x.classList.toggle('on', x === b));
  $('#familiesView').hidden = b.dataset.view !== 'families'; $('#teamView').hidden = b.dataset.view !== 'team';
  if (b.dataset.view === 'team') loadAdmins();
}));
async function loadAdmins(){
  const { data, error } = await sb.from('admins').select('*').order('created_at');
  if (error) { $('#teamErr').textContent = error.message; return; }
  $('#admins').innerHTML = data.map(a => `<li><div><b>${esc(a.email)}</b>${a.email===me?'<span class="you">You</span>':''}<small>Added ${fmtDate(a.created_at)}${a.added_by && a.added_by!=='setup'?' by '+esc(a.added_by):''}</small></div>${a.email===me?'':`<button class="link danger" data-rm="${esc(a.email)}">Remove</button>`}</li>`).join('');
}
$('#addAdmin').addEventListener('submit', async e => {
  e.preventDefault(); $('#teamErr').textContent = '';
  const email = $('#newAdmin').value.trim().toLowerCase();
  const { error } = await sb.from('admins').insert({ email, added_by: me });
  if (error) { $('#teamErr').textContent = /duplicate/i.test(error.message) ? 'That email already has access.' : error.message; return; }
  $('#newAdmin').value = ''; toast(email + ' can now sign in'); loadAdmins();
});
$('#admins').addEventListener('click', async e => {
  const b = e.target.closest('[data-rm]'); if (!b) return;
  if (!confirm(`Remove ${b.dataset.rm}'s access?`)) return;
  const { error } = await sb.from('admins').delete().eq('email', b.dataset.rm);
  if (error) return toast(error.message);
  toast('Access removed'); loadAdmins();
});
})();
