/* Sports Foundation Inc — site behaviour + sign-up onboarding */
(() => {
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CFG = window.SFI_CONFIG || {};

/* ---------- nav shadow + reveal ---------- */
const nav = $('#nav');
addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), {passive:true});
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {threshold:.12});
$$('.reveal').forEach(el => { const g = el.closest('.prog-grid,.quotes'); if (g) el.style.transitionDelay = ([...g.children].indexOf(el) % 3) * .08 + 's'; io.observe(el); });

/* ---------- hours + open badge (New York time) ---------- */
const H = [null,[10,18],[10,18],[10,18],[10,18],[10,18],null];
const D = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const ny = new Date(new Date().toLocaleString('en-US', {timeZone:'America/New_York'}));
const today = ny.getDay(), hr = ny.getHours() + ny.getMinutes()/60;
$('#hours').innerHTML = [1,2,3,4,5,6,0].map(d => `<tr class="${d===today?'today':''}"><td>${D[d]}</td><td>${H[d]?'10 am – 6 pm':'Closed'}</td></tr>`).join('');
const t = H[today];
if (t && hr >= t[0] && hr < t[1]) { $('#openBadge').classList.add('open'); $('#openText').textContent = 'Open now, until 6 pm'; }
else { let n = today, s = 0; do { n = (n+1)%7; s++; } while (!H[n]); $('#openText').textContent = (t && hr < t[0]) ? 'Opens today at 10 am' : `Opens ${s===1?'tomorrow':D[n]} at 10 am`; }

/* ---------- day timeline ---------- */
const steps = $$('#steps li'), dp = $('#dayPhoto');
dp.innerHTML = steps.map((s,i) => `<img src="photos/${s.dataset.img}.jpg" alt="" ${i?'loading="lazy"':'class="on"'}>`).join('');
const dimgs = $$('img', dp); let di = 0, timer;
const setDay = i => { di = i; steps.forEach((s,j) => s.classList.toggle('on', j===i)); dimgs.forEach((m,j) => m.classList.toggle('on', j===i)); };
const auto = () => { clearInterval(timer); timer = setInterval(() => setDay((di+1) % steps.length), 4500); };
steps.forEach((s,i) => $('button', s).addEventListener('click', () => { setDay(i); auto(); }));
auto();

/* ---------- age finder ---------- */
const R = {
  young:['Almost old enough','Our summer program starts at age 8. Sign up anyway and we\'ll keep you posted, or call and we\'ll point you to a great program nearby.',['Waitlist','Call (718) 665-9585']],
  camp:['Summer program','Co-ed, ages 8–13. Trips almost every day, park time and lunch outside, arts and crafts, computer time and board games. Monday to Friday, 10 to 6.',['Trips','Sports','Arts & crafts','Computer time','Board games']],
  teen:['Junior counselors','Teens help run the summer alongside our staff. Real responsibility, a reference for later, and mentors who show up.',['Leadership','Work experience','Mentoring']],
  adult:['Work or volunteer with us','Counselors, coaches and volunteers keep SFI going. Send us a note and we\'ll tell you what\'s open.',['Counselors','Coaches','Volunteers']]
};
const res = $('#result');
const setAge = k => { const [h,p,c] = R[k]; res.style.opacity = 0; setTimeout(() => { res.innerHTML = `<h3>${h}</h3><p>${p}</p><div class="chips">${c.map(x=>`<span class="chip">${x}</span>`).join('')}</div><button class="btn btn-primary" data-open-signup>Sign up <span class="arr">→</span></button>`; res.style.opacity = 1; }, 160); };
$('#ages').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('#ages button').forEach(x => { x.classList.toggle('on', x===b); x.setAttribute('aria-selected', x===b); }); setAge(b.dataset.a); });
setAge('camp');

/* ---------- gallery + lightbox ---------- */
const P = { trips:[7,9,10,11,12,17,46,35], park:[13,19,37,8,16,21,24,32,40,41,44,50,51,52,1,34], center:[14,15,18,22,36,25,33,38,39,42,43], crew:[23,45,47,48,49,20] };
const id = n => 'sf-' + String(n).padStart(2,'0');
const all = []; for (const k in P) P[k].forEach(n => all.push({n,k}));
const grid = $('#grid');
grid.innerHTML = all.map((p,i) => `<figure data-k="${p.k}" data-i="${i}" tabindex="0" role="button" aria-label="Open photo ${i+1}"><img src="thumbs/${id(p.n)}.jpg" alt="Sports Foundation kids and staff" loading="lazy"></figure>`).join('');
$('#filters').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('#filters button').forEach(x => x.classList.toggle('on', x===b)); $$('figure', grid).forEach(f => f.classList.toggle('hide', b.dataset.f !== 'all' && f.dataset.k !== b.dataset.f)); });
const lb = $('#lb'), lbi = $('img', lb); let cur = 0;
const vis = () => $$('figure:not(.hide)', grid).map(f => +f.dataset.i);
const show = i => { cur = i; lbi.src = 'photos/' + id(all[i].n) + '.jpg'; const v = vis(); $('.lb-c', lb).textContent = (v.indexOf(i)+1) + ' of ' + v.length; };
const stepLb = d => { const v = vis(); show(v[(v.indexOf(cur)+d+v.length) % v.length]); };
const openLb = f => { show(+f.dataset.i); lb.hidden = false; $('.lb-x', lb).focus(); };
grid.addEventListener('click', e => { const f = e.target.closest('figure'); if (f) openLb(f); });
grid.addEventListener('keydown', e => { if ((e.key==='Enter'||e.key===' ') && e.target.matches('figure')) { e.preventDefault(); openLb(e.target); } });
lb.addEventListener('click', e => { if (e.target===lb || e.target.matches('.lb-x')) lb.hidden = true; if (e.target.matches('.lb-p')) stepLb(-1); if (e.target.matches('.lb-n')) stepLb(1); });

/* =====================================================================
   SIGN-UP ONBOARDING — one question per screen, saved as you go
   ===================================================================== */
const ob = $('#ob'), stage = $('#obStage'), form = $('#obForm'), bar = $('#obBar'), back = $('#obBack'), next = $('#obNext'), obNav = $('#obNav');
const KEY = 'sfi-signup-v1';
const blankKid = () => ({ first:'', last:'', age:'', grade:'', school:'', shirt:'', health:'', about:'' });
let S = load() || { step:0, parent_name:'', relationship:'', kids:1, children:[blankKid()], program:'', timing:'', interests:[], pickup_names:'', emergency_name:'', emergency_phone:'', emergency_rel:'', phone:'', email:'', contact_pref:'', best_time:'', language:'', heard_from:'', message:'', consent:false };
function load(){ try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
const first = () => (S.parent_name.trim().split(/\s+/)[0] || '');
const kidNames = () => { const n = S.children.map(c => c.first.trim()).filter(Boolean); return n.length ? (n.length === 1 ? n[0] : n.slice(0,-1).join(', ') + ' and ' + n.at(-1)) : 'your child'; };
const pressed = (name, val) => `aria-pressed="${Array.isArray(S[name]) ? S[name].includes(val) : S[name]===val}"`;
const opt = (name, val, label, sub='', em='') => `<button type="button" class="choice" data-name="${name}" data-val="${esc(val)}" ${pressed(name,val)}>${em?`<span class="em" aria-hidden="true">${em}</span>`:''}<span>${label}${sub?`<small>${sub}</small>`:''}</span></button>`;
const field = (name, label, attrs='', opt=false) => `<label class="f" data-f="${name}"><span>${label}${opt?' <em>(optional)</em>':''}</span><input name="${name}" value="${esc(S[name])}" ${attrs}></label>`;
const ages = Array.from({length:13}, (_,i) => i+5);

const STEPS = [
  { // 0 welcome
    nav:false,
    html:() => `<div class="ob-k">Hi there!</div><h3>Let's save your child a spot.</h3><p class="hint">A few quick questions, about three minutes. Your answers save as you go, so you can close this and come back.</p>
      <ul class="ob-list" style="margin:0 0 30px"><li><b>1</b>About you and your kids</li><li><b>2</b>What they'd love to do</li><li><b>3</b>How we reach you</li></ul>
      <button type="submit" class="btn btn-primary btn-lg">Let's start <span class="arr">→</span></button>`
  },
  { // 1 parent
    html:() => `<div class="ob-k">Nice to meet you</div><h3>What's your name?</h3><p class="hint">So we know who we're talking to when we call.</p>
      <div class="fields">${field('parent_name','Your full name','autocomplete="name" placeholder="First and last name" required')}</div>
      <p class="f" style="margin:22px 0 10px"><span>You are the child's…</span></p>
      <div class="tags">${['Mom','Dad','Grandparent','Guardian','Other family'].map(v => opt('relationship',v,v)).join('')}</div>`,
    check:() => S.parent_name.trim().length > 1 || ['parent_name','Please tell us your name.']
  },
  { // 2 how many
    html:() => `<div class="ob-k">Thanks, ${esc(first())}</div><h3>How many kids are you signing up?</h3><p class="hint">Brothers, sisters and cousins are welcome together.</p>
      <div class="choices cols">${[1,2,3,4].map(n => `<button type="button" class="choice" data-kids="${n}" aria-pressed="${S.kids===n}"><span class="em num" aria-hidden="true">${n===4?'4+':n}</span><span>${n===4?'4 or more':n===1?'Just one':n+' kids'}</span></button>`).join('')}</div>`
  },
  { // 3 kids details
    html:() => `<div class="ob-k">The important part</div><h3>Tell us about ${S.kids>1?'your kids':'your child'}.</h3><p class="hint">This helps us put them with the right group and keep them safe.</p>
      ${S.children.map((c,i) => `<div class="kid-card" data-kid="${i}"><h4><span class="n">${i+1}</span>${c.first?esc(c.first):'Child '+(i+1)}</h4>
        <div class="fields two">
          <label class="f" data-f="first${i}"><span>First name</span><input data-k="first" value="${esc(c.first)}" autocomplete="off" required></label>
          <label class="f"><span>Last name</span><input data-k="last" value="${esc(c.last)}" autocomplete="off"></label>
          <label class="f" data-f="age${i}"><span>Age</span><select data-k="age" required><option value="">Choose</option>${ages.map(a=>`<option ${String(c.age)===String(a)?'selected':''}>${a}</option>`).join('')}</select></label>
          <label class="f"><span>Grade this fall <em>(optional)</em></span><select data-k="grade"><option value="">Choose</option>${['K','1st','2nd','3rd','4th','5th','6th','7th','8th','9th','10th','11th','12th'].map(g=>`<option ${c.grade===g?'selected':''}>${g}</option>`).join('')}</select></label>
          <label class="f"><span>School <em>(optional)</em></span><input data-k="school" value="${esc(c.school)}" autocomplete="off"></label>
          <label class="f"><span>T-shirt size <em>(optional)</em></span><select data-k="shirt"><option value="">Choose</option>${['Youth S','Youth M','Youth L','Youth XL','Adult S','Adult M','Adult L','Adult XL'].map(s=>`<option ${c.shirt===s?'selected':''}>${s}</option>`).join('')}</select></label>
        </div>
        <div class="fields" style="margin-top:16px">
          <label class="f"><span>Allergies, medicine or health notes <em>(optional)</em></span><input data-k="health" value="${esc(c.health)}" placeholder="e.g. peanut allergy, inhaler" autocomplete="off"></label>
          <label class="f"><span>Anything that helps us welcome them? <em>(optional)</em></span><input data-k="about" value="${esc(c.about)}" placeholder="Shy at first, loves basketball…" autocomplete="off"></label>
        </div></div>`).join('')}`,
    check:() => { for (let i=0;i<S.children.length;i++){ const c=S.children[i]; if(!c.first.trim()) return ['first'+i,`Please add child ${i+1}'s first name.`]; if(!c.age) return ['age'+i,`Please choose ${c.first.trim()||'child '+(i+1)}'s age.`]; } return true; }
  },
  { // 4 program
    html:() => `<div class="ob-k">Almost there</div><h3>What are you looking for?</h3><p class="hint">Not sure? Pick the closest one and we'll figure it out together.</p>
      <div class="choices">${opt('program','Summer program (ages 8–13)','Summer program','Ages 8–13 · trips, sports, crafts · Mon–Fri 10–6','☀️')}${opt('program','Teen junior counselor (14–17)','Teen junior counselor','Ages 14–17 · help lead with our staff','⭐')}${opt('program','School-year programs','During the school year','After school and weekends','📚')}${opt('program','Not sure yet','Not sure yet','Let\'s talk it through','💬')}</div>`,
    check:() => !!S.program || [null,'Please pick one, even if you\'re not sure.']
  },
  { // 5 timing + interests
    html:() => `<div class="ob-k">The fun stuff</div><h3>What will ${esc(kidNames())} love most?</h3><p class="hint">Pick as many as you like.</p>
      <div class="tags">${[['Trips','🚌'],['Basketball','🏀'],['Soccer','⚽'],['Arts & crafts','🎨'],['Computers','💻'],['Board games','🎲'],['Making friends','🤝'],['Gardening','🌱']].map(([v,e]) => opt('interests',v,v,'',e)).join('')}</div>
      <p class="f" style="margin:30px 0 10px"><span>When do you need us?</span></p>
      <div class="tags">${['The whole summer','Some weeks','Just exploring for now'].map(v => opt('timing',v,v)).join('')}</div>`
  },
  { // 6 safety
    html:() => `<div class="ob-k">Keeping everyone safe</div><h3>Who can we call in an emergency?</h3><p class="hint">Someone other than you, in case we can't reach you.</p>
      <div class="fields two">${field('emergency_name','Their name','autocomplete="off" required')}${field('emergency_phone','Their phone','type="tel" inputmode="tel" autocomplete="off" required')}</div>
      <div class="fields" style="margin-top:16px">${field('emergency_rel','How they know your child','placeholder="Aunt, neighbor, grandparent…" autocomplete="off"',true)}${field('pickup_names','Who else may pick up your child?','placeholder="Names of adults allowed to pick up" autocomplete="off"',true)}</div>`,
    check:() => !S.emergency_name.trim() ? ['emergency_name','Please add an emergency contact.'] : S.emergency_phone.replace(/\D/g,'').length < 10 ? ['emergency_phone','Please add a 10-digit phone number.'] : true
  },
  { // 7 contact
    html:() => `<div class="ob-k">Last few</div><h3>How should we reach you, ${esc(first())}?</h3><p class="hint">We'll only use this to talk to you about SFI.</p>
      <div class="fields two">${field('phone','Your phone','type="tel" inputmode="tel" autocomplete="tel" required')}${field('email','Your email','type="email" inputmode="email" autocomplete="email"',true)}</div>
      <p class="f" style="margin:24px 0 10px"><span>Best way to reach you</span></p>
      <div class="tags">${['Call','Text','Email'].map(v => opt('contact_pref',v,v)).join('')}</div>
      <p class="f" style="margin:24px 0 10px"><span>Best time</span></p>
      <div class="tags">${['Morning','Afternoon','Evening','Anytime'].map(v => opt('best_time',v,v)).join('')}</div>
      <p class="f" style="margin:24px 0 10px"><span>Language you prefer</span></p>
      <div class="tags">${['English','Español','Other'].map(v => opt('language',v,v)).join('')}</div>`,
    check:() => S.phone.replace(/\D/g,'').length < 10 ? ['phone','Please add a 10-digit phone number.'] : (S.email && !/^\S+@\S+\.\S+$/.test(S.email)) ? ['email','That email doesn\'t look quite right.'] : true
  },
  { // 8 review + consent
    html:() => `<div class="ob-k">One last look</div><h3>Does this look right?</h3><p class="hint">Tap Back to change anything.</p>
      <dl class="review">
        <div><dt>You</dt><dd>${esc(S.parent_name)}${S.relationship?' · '+esc(S.relationship):''}</dd></div>
        <div><dt>${S.children.length>1?'Kids':'Child'}</dt><dd>${S.children.map(c=>esc(c.first+' '+c.last).trim()+' ('+esc(c.age)+')').join('<br>')}</dd></div>
        <div><dt>Program</dt><dd>${esc(S.program)}${S.timing?'<br>'+esc(S.timing):''}</dd></div>
        <div><dt>Phone</dt><dd>${esc(S.phone)}${S.contact_pref?' · '+esc(S.contact_pref):''}</dd></div>
        <div><dt>Emergency</dt><dd>${esc(S.emergency_name)} · ${esc(S.emergency_phone)}</dd></div>
      </dl>
      <div class="fields" style="margin-top:22px">
        <label class="f"><span>How did you hear about us? <em>(optional)</em></span><select name="heard_from"><option value="">Choose</option>${['A friend or family','Walked by','Google','Instagram / Facebook','School','Came before'].map(v=>`<option ${S.heard_from===v?'selected':''}>${v}</option>`).join('')}</select></label>
        <label class="f"><span>Anything else you'd like us to know? <em>(optional)</em></span><textarea name="message">${esc(S.message)}</textarea></label>
      </div>
      <label class="check" data-f="consent"><input type="checkbox" name="consent" ${S.consent?'checked':''}><span>I'm the parent or guardian, and Sports Foundation Inc may contact me about these programs. My information stays with SFI and is never sold or shared.</span></label>`,
    check:() => S.consent || ['consent','Please check the box so we can contact you.'],
    final:true
  },
  { // 9 done
    nav:false,
    html:() => `<div class="done"><div class="badge" aria-hidden="true">🎉</div><h3>Welcome to the SFI family, ${esc(first())}!</h3>
      <p>We got your sign-up for ${esc(kidNames())}. Someone from our team will reach out within one business day.</p>
      <ol class="ob-list" style="margin:30px auto 0;max-width:440px"><li><b>1</b>We call or text you to say hi</li><li><b>2</b>We share dates, cost and what to bring</li><li><b>3</b>${esc(kidNames())} meets the crew</li></ol>
      <p style="font-size:16px;margin-top:26px">Questions now? Call <a href="tel:+17186659585" style="color:var(--blue);font-weight:700">(718) 665-9585</a>, Mon–Fri 10–6.</p>
      <button type="button" class="btn btn-quiet" style="margin-top:24px" id="obDone">Back to the website</button></div>`
  }
];

let dir = 1;
function render(){
  const st = STEPS[S.step];
  stage.innerHTML = `<div class="ob-step ${dir<0?'back':''}"><div id="obErr" class="err-msg" role="alert" style="display:none"></div>${st.html()}</div><p class="err-msg" id="obErr2" role="alert"></p>`;
  obNav.hidden = st.nav === false;
  back.style.visibility = S.step > 1 ? 'visible' : 'hidden';
  next.innerHTML = st.final ? 'Send my sign-up <span class="arr">→</span>' : 'Continue <span class="arr">→</span>';
  bar.style.width = (S.step / (STEPS.length-1) * 100) + '%';
  const f = $('input,select,textarea', stage); if (f && S.step > 0 && matchMedia('(pointer:fine)').matches) f.focus({preventScroll:true});
  stage.closest('.ob-body').scrollTop = 0;
  save();
}
function readFields(){
  $$('[name]', stage).forEach(el => { S[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
  $$('.kid-card', stage).forEach(card => { const c = S.children[+card.dataset.kid]; $$('[data-k]', card).forEach(el => c[el.dataset.k] = el.value); });
}
function fail(key, msg){
  $('#obErr2').textContent = msg;
  if (key) { const w = $(`[data-f="${key}"]`, stage); if (w) { w.classList.add('err'); const i = $('input,select', w); i && i.focus(); w.scrollIntoView({block:'center',behavior:'smooth'}); } }
}
stage.addEventListener('input', () => { $$('.err', stage).forEach(e => e.classList.remove('err')); $('#obErr2').textContent=''; readFields(); save(); });
stage.addEventListener('click', e => {
  if (e.target.id === 'obDone') return closeOb(true);
  const k = e.target.closest('[data-kids]');
  if (k) { S.kids = +k.dataset.kids; const n = Math.min(S.kids, 4); while (S.children.length < n) S.children.push(blankKid()); S.children.length = n; go(1); return; }
  const b = e.target.closest('.choice[data-name]'); if (!b) return;
  const name = b.dataset.name, val = b.dataset.val;
  if (Array.isArray(S[name])) { S[name] = S[name].includes(val) ? S[name].filter(x => x !== val) : [...S[name], val]; b.setAttribute('aria-pressed', S[name].includes(val)); }
  else { S[name] = S[name] === val ? '' : val; $$(`.choice[data-name="${name}"]`, stage).forEach(x => x.setAttribute('aria-pressed', x.dataset.val === S[name])); if (name === 'program' && S[name]) setTimeout(() => go(1), 220); }
  $('#obErr2').textContent = ''; save();
});
function go(d){ dir = d; S.step = Math.max(0, Math.min(STEPS.length-1, S.step + d)); render(); }
back.addEventListener('click', () => go(-1));
form.addEventListener('submit', async e => {
  e.preventDefault(); readFields();
  const st = STEPS[S.step];
  const ok = st.check ? st.check() : true;
  if (ok !== true) return fail(ok[0], ok[1]);
  if (st.final) return submit();
  go(1);
});

async function submit(){
  next.disabled = true; next.innerHTML = 'Sending…';
  const row = {
    parent_name:S.parent_name.trim(), relationship:S.relationship||null, phone:S.phone.trim(), email:S.email.trim()||null,
    contact_pref:S.contact_pref||null, best_time:S.best_time||null, language:S.language||null, program:S.program||null, timing:S.timing||null,
    children:S.children.map(c => ({first:c.first.trim(), last:c.last.trim(), age:+c.age||null, grade:c.grade, school:c.school.trim(), shirt:c.shirt, health:c.health.trim(), about:c.about.trim()})),
    interests:S.interests, pickup_names:S.pickup_names.trim()||null, emergency_name:S.emergency_name.trim(), emergency_phone:S.emergency_phone.trim(),
    emergency_rel:S.emergency_rel.trim()||null, heard_from:S.heard_from||null, message:S.message.trim()||null, consent:true
  };
  try {
    if (!CFG.supabaseUrl || !CFG.supabaseKey) throw new Error('not-configured');
    const r = await fetch(CFG.supabaseUrl.replace(/\/$/,'') + '/rest/v1/registrations', {
      method:'POST', headers:{'Content-Type':'application/json', apikey:CFG.supabaseKey, Authorization:'Bearer '+CFG.supabaseKey, Prefer:'return=minimal'}, body:JSON.stringify(row)
    });
    if (!r.ok) throw new Error(await r.text());
    const keep = {parent_name:S.parent_name, children:S.children};
    localStorage.removeItem(KEY);
    S = {...S, ...keep, step:STEPS.length-1};
    dir = 1; render(); localStorage.removeItem(KEY);
  } catch (err) {
    console.error('[SFI signup]', err);
    next.disabled = false; next.innerHTML = 'Try again <span class="arr">→</span>';
    fail(null, 'Sorry, something went wrong sending this. Your answers are saved. Please try again, or call us at (718) 665-9585.');
  } finally { next.disabled = false; }
}

let lastFocus;
function openOb(){ lastFocus = document.activeElement; if (S.step >= STEPS.length-1) S = {...S, step:0}; ob.hidden = false; document.body.style.overflow = 'hidden'; dir = 1; render(); $('#obClose').focus({preventScroll:true}); }
function closeOb(reset){ ob.hidden = true; document.body.style.overflow = ''; if (reset) { localStorage.removeItem(KEY); location.hash = ''; } lastFocus && lastFocus.focus && lastFocus.focus(); }
document.addEventListener('click', e => { if (e.target.closest('[data-open-signup]')) { e.preventDefault(); openOb(); } });
$('#obClose').addEventListener('click', () => closeOb(S.step >= STEPS.length-1));
addEventListener('keydown', e => {
  if (e.key !== 'Escape') { if (!lb.hidden) { if (e.key==='ArrowLeft') stepLb(-1); if (e.key==='ArrowRight') stepLb(1); } return; }
  if (!lb.hidden) lb.hidden = true; else if (!ob.hidden) closeOb(S.step >= STEPS.length-1);
});
if (location.hash === '#signup') openOb();
})();
