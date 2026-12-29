'use strict';
// ---------- الجوال الواحد ----------
// نفس محرك القواعد بشتغل جوّا المتصفح، والشاشة بتعرض للي ماسك الجوال بس اللي إله حق يشوفه
const setup = { names: [], looks: {}, judge: false, mafia: 0, reveal: true, gap: 5, day: 180, style: 'free', turn: 60, roles: {}, kinds: { silencer: true }, byCount: true, ...(disk.get('local') || {}) };
setup.mafia = Math.min(setup.mafia, 3);
setup.roles = { doctor: true, detective: true, sniper: true, chief: true, son: true, ...setup.roles };
const WATCHER = { id: 'none', role: null, sub: null, alive: false, notes: [], voice: 0, plus: 0, fig: null };
const cur = () => L.room.players.get(L.who);

let editing = null;
const usedLooks = (but) => new Set(setup.names.filter((x) => x !== but).map((x) => setup.looks[x]));
for (const x of setup.names) if (!Number.isInteger(setup.looks[x])) setup.looks[x] = Engine.guessLook(x, usedLooks(x));
function screen(n) { document.body.dataset.screen = n; }

function paintSetup() {
  const n = setup.names.length;
  const c = Engine.composition(Math.max(4, n), setup);
  const kinds = Engine.mafiaKinds(c.mafia, setup);
  const comp = [...kinds.map((k) => [k, 1]), ...Object.entries(c).map(([r, k]) => [r, r === 'mafia' ? k - kinds.length : k])].filter(([, k]) => k);
  const sw = (key, text, val) => `<label class="row"><span>${text}</span><input type="checkbox" class="sw" data-l="${key}" ${val ? 'checked' : ''}></label>`;
  const pickOne = (key, list, val) => `<select data-l="${key}">${list.map(([v, t]) => `<option value="${v}" ${String(v) === String(val) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  set($('setup'), `<div class="top"><h2>جوال واحد</h2><button class="ico" data-do="localBack" aria-label="رجوع">${IC.x}</button></div>
  <p class="note">اكتبوا أسماء اللاعبين حسب قعدتكم، عشان الجوال يلف بالدور.</p>
  <form id="addName"><input id="lname" maxlength="16" placeholder="اسم اللاعب" aria-label="اسم اللاعب" autocomplete="off" enterkeyhint="next"><button class="btn main">ضيف</button></form>
  <ol class="names">${setup.names.map((x, i) => `<li><button class="mini" data-do="localLooks" data-i="${i}" aria-label="غيّر شخصية ${esc(x)}"><span class="arch"><i class="who">${people.look(setup.looks[x])}</i></span></button><span>${esc(x)}</span><button class="ico" data-do="localDrop" data-i="${i}" aria-label="شيل ${esc(x)}">${IC.x}</button></li>`).join('')}</ol>
  <div class="two" role="group" aria-label="مين بدير اللعبة">
    <button class="btn" data-do="localJudge" data-v="" aria-pressed="${!setup.judge}"><b>بدون حكم</b><span>الكل بلعب، وبتمرّروا الجوال</span></button>
    <button class="btn" data-do="localJudge" data-v="1" aria-pressed="${setup.judge}"><b>معنا حكم</b><span>بمسك الجوال وما بلعب</span></button>
  </div>
  ${setup.judge ? '<p class="note">ما تكتبوا اسم الحكم مع اللاعبين.</p>' : ''}
  <button class="btn main big" data-do="localStart" ${n < 4 ? 'disabled' : ''}>${n < 4 ? `ناقص ${4 - n === 1 ? 'لاعب' : 4 - n === 2 ? 'لاعبين' : 4 - n + ' لاعبين'}` : `ابدأ اللعبة (${n})`}</button>
  <h3>الأدوار ${n < 4 ? '(لو كنتوا 4)' : ''}</h3>
  <ul class="comp">${comp.map(([r, k]) => `<li class="${KINDS[r] ? 'mafia' : r}">${roleIcon(r)}<span>${(KINDS[r] || ROLES[r]).n}${k > 1 ? ` × ${k}` : ''}</span></li>`).join('')}</ul>
  <div class="sets">
    ${sw('byCount', 'وزّع الأدوار حسب العدد', setup.byCount)}
    ${setup.byCount ? '' : `${BASE.map((r) => sw('roles.' + r, ROLES[r].n, setup.roles[r])).join('')}
    ${sw('kinds.silencer', KINDS.silencer.n, setup.kinds.silencer)}
    <label class="row"><span>عدد المافيا</span>${pickOne('mafia', [[0, 'حسب العدد'], [1, 1], [2, 2], [3, 3]], setup.mafia)}</label>`}
    <label class="row"><span>طريقة النهار</span>${pickOne('style', [['free', 'نقاش مفتوح'], ['classic', 'الكلاسيكية']], setup.style)}</label>
    ${setup.style === 'classic' ? `<label class="row"><span>وقت كل لاعب بالكلام</span>${pickOne('turn', [[30, '30 ثانية'], [45, '45 ثانية'], [60, 'دقيقة'], [90, 'دقيقة ونص']], setup.turn)}</label>` : `<label class="row"><span>وقت النقاش</span>${pickOne('day', [[60, 'دقيقة'], [120, 'دقيقتين'], [180, '3 دقايق'], [300, '5 دقايق']], setup.day)}</label>`}
    ${setup.judge ? `<label class="row"><span>الفاصل بين الأدوار بالليل</span>${pickOne('gap', [[5, '5 ثواني'], [8, '8 ثواني'], [10, '10 ثواني'], [15, '15 ثانية']], setup.gap)}</label>` : ''}
    ${sw('reveal', 'اكشف دور اللي بطلع', setup.reveal)}
    <label class="row"><span>المعلّق الصوتي</span><input type="checkbox" class="sw" data-l="speak" ${speak ? 'checked' : ''}></label>
  </div>`);
}
const saveSetup = () => { disk.set('local', setup); paintSetup(); };

document.addEventListener('submit', (e) => {
  if (e.target.id !== 'addName') return;
  e.preventDefault();
  const n = $('lname').value.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  if (!n) return;
  if (setup.names.includes(n)) return toast('هالاسم مكتوب. زيد عليه حرف أو لقب.');
  if (setup.names.length >= Engine.MAX_PLAYERS) return toast(`أكثر عدد ${Engine.MAX_PLAYERS} لاعب.`);
  setup.names.push(n);
  setup.looks[n] = Engine.guessLook(n, usedLooks());
  saveSetup();
  $('lname').focus();
});
$('setup').addEventListener('change', (e) => {
  const k = e.target.dataset.l;
  if (!k) return;
  const v = e.target.type === 'checkbox' ? e.target.checked : k === 'style' ? e.target.value : Number(e.target.value);
  if (k === 'speak') { speak = v; disk.set('speak', v); if (v) sfx.talk(['day']); else sfx.hush(); return; }
  const [a, b] = k.split('.');
  if (b) setup[a][b] = v; else setup[a] = v;
  saveSetup();
});

// ---------- سير اللعبة ----------
function localBegin() {
  const room = new Engine.Room('', { onUpdate: () => L && L.room === room && refresh() });
  room.local = true;
  let judge = null;
  if (setup.judge) judge = room.add('الحكم').player;
  for (const n of setup.names) { const r = room.add(n); if (r.error) return toast(`${n}: ${r.error}`); if (Number.isInteger(setup.looks[n])) r.player.look = setup.looks[n]; }
  const host = [...room.players.values()][0];
  room.configure(host, { judge: judge ? judge.id : null, mafia: setup.mafia, reveal: setup.reveal, day: setup.day, style: setup.style, turn: setup.turn, byCount: setup.byCount, roles: setup.roles, kinds: setup.kinds, chat: false, voice: false });
  winEls.clear();
  $('wins').innerHTML = '';
  L = { room, judge, who: null, queue: [], covered: true, steps: null, voting: false, phaseId: null };
  const err = room.start(host);
  if (err) { L = null; return toast(err.error); }
  document.body.classList.add('local', 'chatOff');
  if (speak) sfx.talk(['reveal'], 900);
  keepAwake();
}

const seats = () => L.room.seats();
function onPhase() {
  const r = L.room;
  L.phaseId = r.phaseId;
  L.voting = r.phase === 'vote' || r.phase === 'pull';
  L.who = null;
  L.steps = null;
  L.queue = [];
  sel = null;
  L.picks = r.phase === 'vote' && r.classic && !r.final ? new Set() : null;
  until = r.speaker ? performance.now() + (r.deadline - Date.now()) : r.phase === 'day' ? performance.now() + setup.day * 1000 : null;
  if (r.phase === 'reveal') { L.queue = seats().map((p) => p.id); nextTurn(); }
  if (r.phase === 'night') {
    if (L.judge) {
      const has = (f) => seats().find(f);
      L.steps = [{ k: 'mafia', p: r.killer() }, { k: 'silencer', p: has((p) => p.sub === 'silencer') }, { k: 'doctor', p: r.healer() || has((p) => p.role === 'doctor' || p.role === 'nurse') }, ...['guard', 'detective', 'sniper'].map((k) => ({ k, p: has((p) => p.role === k) }))].filter((s) => s.p);
      L.step = 0;
      rest(Math.max(setup.gap, 8));
    } else { L.queue = r.alive().map((p) => p.id); nextTurn(); }
  }
}
// الفاصل: الكل نايم، وبعدها بيبلش الدور اللي بعده لحاله
function rest(secs) {
  clearTimeout(L.restT);
  L.rest = true;
  until = performance.now() + secs * 1000;
  const room = L.room;
  L.restT = setTimeout(() => { if (L?.room === room && L.rest) wakeStep(); }, secs * 1000);
}
function wakeStep() { clearTimeout(L.restT); L.rest = false; until = null; sel = null; refresh(); }
function nextTurn() { L.who = L.queue.shift() || null; L.covered = true; sel = null; }

function refresh() {
  const r = L.room;
  const fresh = L.phaseId !== r.phaseId;
  if (fresh) onPhase();
  const step = L.steps && !L.rest && L.steps[L.step];
  const live = stepLive();
  const me = step ? (live ? step.p : WATCHER) : L.who && !L.covered ? cur() : WATCHER;
  S = r.view(me);
  S.local = true;
  if (L.steps) S.players = r.view(L.judge).players; // الكل مغمض، والحكم بشوف الأدوار
  for (const p of S.players) {
    delete p.voted;
    delete p.vote;
    // الشباك المفتوح: اللي عليه الدور، ولما يخلصوا الأدوار بيفتحوا كلهم
    p.awake = L.steps ? (!step ? p.alive && !L.rest : live && p.alive && (['mafia', 'silencer'].includes(step.k) ? p.role === 'mafia' : p.id === step.p.id)) : p.id === L.who;
  }
  freshSel();
  screen('room');
  render();
  paintCover();
  const at = [r.phaseId, L.who, L.covered, L.step, L.rest].join();
  if (L.at !== at) { L.at = at; $('stage').scrollTop = 0; }
  if (fresh) {
    if (r.phase !== 'reveal') { lastPhase = r.phase; announce(); }
  }
  // مع حكم: المعلّق بنادي كل دور بوقته، وبنيّم اللي قبله
  const saying = `${r.phaseId}.${L.step}.${L.rest}`;
  if (L.steps && L.said !== saying) {
    L.said = saying;
    const s = L.steps[L.step];
    const list = L.rest || s ? nightClips(L.rest, L.steps[L.step - 1]?.k, s?.k) : [];
    if (L.step) sfx.play('flip');
    if (speak) sfx.talk(list, L.step === 0 && L.rest ? 1200 : 250);
  }
}

function paintCover() {
  const { phase } = L.room;
  const passing = L.covered && !L.steps && ((phase === 'reveal') || (phase === 'night' && !L.judge));
  document.body.classList.toggle('covered', passing);
  if (!passing) return;
  const p = L.who && cur();
  let html;
  if (p) html = `<p>${phase === 'night' ? `الليلة ${L.room.round}. أعطوا الجوال لـ` : 'أعطوا الجوال لـ'}</p><h2>${esc(p.name)}</h2><p>${phase === 'night' ? 'والباقي مغمضين أو مش مطّلعين.' : 'بس هو اللي بشوف الشاشة الجاي.'}</p>${btn('localOpen', `أنا ${esc(p.name)}`, 'main big')}`;
  else if (phase === 'night') html = `<h2>خلص الليل</h2><p>حطوا الجوال بالنص، والكل يطّلع.</p>${btn('localNext', 'طلّع الصبح', 'main big')}`;
  else if (L.judge) html = `<h2>رجّعوا الجوال للحكم</h2><p>الكل عرف دوره. من هون الحكم بدير اللعبة.</p>${btn('localNext', 'أنا الحكم، ابدأ الليل', 'main big')}`;
  else html = `<h2>الكل عرف دوره</h2><p>هلأ بينزل الليل، والجوال بلف كمان مرة. الكل بختار حدا، حتى المواطن، عشان ما ينكشف مين إله دور.</p>${btn('localNext', 'ابدأ الليل', 'main big')}`;
  set($('cover'), html);
}

const JUDGE = {
  mafia: ['صحّي المافيا', 'كلهم بفتحوا عيونهم.'],
  silencer: ['المافيا لسا صاحيين', 'اسأل مافيا التسكيت: مين بده يسكّت بكرا؟'],
  doctor: ['صحّي الطبيب', 'مين بده يحمي الليلة؟'],
  guard: ['صحّي الحارس', 'مين بده يحرس الليلة؟ إذا المافيا هجمت عليه، الحارس بموت مكانه.'],
  detective: ['صحّي الشايب', 'عن مين بسأل؟ جاوبه بإشارة راس، بدون ما تحكي.'],
  sniper: ['صحّي القناص', 'بده يطخ حدا؟ معه رصاصة وحدة للعبة كلها.'],
};
const stepLive = () => { const s = !L.rest && L.steps?.[L.step]; return s && s.p.alive && !(s.k === 'sniper' && !s.p.bullet); };

function localWords() {
  const { phase } = S;
  if (L.steps) {
    const s = L.steps[L.step];
    if (L.rest) return [L.step === 0 ? 'نزل الليل' : 'الكل نايم', s ? `بعد شوي دور ${s.k === 'mafia' ? 'المافيا' : ROLES[s.k].n}.` : 'خلصوا الأدوار.'];
    if (!s) return ['خلص الليل', 'خلّي الكل يفتّح عيونه، وبعدها طلّع الصبح.'];
    if (!stepLive()) return [`نادي على ${(KINDS[s.k] || ROLES[s.k]).n}`, s.p.alive ? 'خلصت رصاصته. ناديه عادي، استنى شوي وكمّل.' : 'هو ميت، بس ناديه وكأنه عايش عشان ما حدا يعرف. استنى شوي وكمّل.'];
    if (s.k === 'mafia') return [JUDGE.mafia[0], `${JUDGE.mafia[1]} ${esc(s.p.name)}${s.p.sub === 'sheikh' ? '، شيخ المافيا،' : ''} هو اللي بختار الضحية.`];
    return JUDGE[s.k];
  }
  if (phase === 'night' && !S.me.role) return ['الحارة نايمة', '']; // الشاشة مغطاة
  if (phase === 'day') { const q = S.silenced ? `${name(S.silenced)} ساكت اليوم، بس بصوّت.` : 'لما تخلصوا نقاش، ابدأوا التصويت.'; return ['احكوا. مين المافيا؟', q]; }
  const crownNote = classic() && seats().some((p) => p.role === 'chief') ? ' إذا زعيم الصالحين كشف حاله، احسبوا صوته بثلاثة.' : '';
  if (phase === 'talk' || phase === 'defend') return [phase === 'talk' ? `${name(S.speaker)} بحكي` : `${name(S.speaker)} بدافع عن حاله`, `الباقي ساكتين.${S.nextUp ? ` بعده ${name(S.nextUp)}.` : ''}${S.silenced ? ` ${name(S.silenced)} المافيا سكّتته.` : ''}`];
  if (phase === 'vote' && L.picks) return ['على مين أكثر أصوات؟', `صوّتوا برفع الإيد. إذا تعادلوا، اختاروهم كلهم.${crownNote}`];
  if (phase === 'vote' && S.final) return ['التصويت الأخير', `بس على: ${S.accused.map(name).join(' أو ')}.${crownNote}`];
  if (phase === 'vote') return ['مين بطلع من الحارة؟', 'صوّتوا برفع الإيد، واضغطوا على اللي أخذ أكثر أصوات.'];
  if (phase === 'pull') return [`${name(S.puller)} ولد الصالحين`, 'اسألوه: مين شاكك إنه مافيا؟ اضغطوا على شباكه.'];
  if (phase === 'verdict' && !S.report.out) return ['ما حدا طلع', 'الليل نازل كمان مرة.'];
  return null;
}

function localPicks() { return L.steps ? stepLive() : S.phase === 'night' && L.who && !L.covered; }

function localActions() {
  const { phase, me } = S;
  const on = sel && P(sel);
  if (!me.role && !L.steps && (phase === 'reveal' || phase === 'night')) return ''; // الشاشة مغطاة
  if (phase === 'reveal') return card() + btn('localDone', 'عرفت دوري، خبّي الشاشة', 'main');
  if (phase === 'night') {
    if (L.steps) {
      const s = L.steps[L.step];
      if (L.rest) return btn('localWake', 'كمّل هلأ');
      if (!s) return btn('localNext', 'طلّع الصبح', 'main');
      if (!stepLive()) return btn('localStep', 'كمّل', 'main');
      if (s.k === 'detective' && me.target) { const n = me.notes.find((x) => x.round === S.round); return `<p class="note big ${n.mafia ? 'bad' : ''}">${esc(name(n.id))} ${said(n)}</p>` + btn('localStep', 'جاوبته، كمّل', 'main'); }
      return null;
    }
    const last = me.role === 'detective' && me.notes.find((n) => n.round === S.round);
    if (me.done && (last || sel === me.target)) {
      const said1 = last ? `<p class="note big ${last.mafia ? 'bad' : ''}">${esc(name(last.id))} ${said(last)}</p>` : `<p class="note">${me.target ? `اخترت ${me.target === me.id ? 'حالك' : esc(name(me.target))}.` : 'ما اخترت حدا.'}</p>`;
      return said1 + btn('localDone', 'خلصت، خبّي الشاشة', 'main');
    }
    return null;
  }
  if (phase === 'dawn' || phase === 'verdict') return btn('localNext', 'كمّل', 'main');
  if (phase === 'day') return btn('localNext', 'ابدأوا التصويت', 'main');
  if (phase === 'talk' || phase === 'defend') return btn('localNext', S.nextUp ? `خلص، دور ${esc(name(S.nextUp))}` : 'خلص', 'main');
  if (phase === 'vote' && L.picks) return btn('localAccuse', L.picks.size ? `${L.picks.size > 1 ? 'يدافعوا' : 'بدافع'}: ${[...L.picks].map((x) => esc(name(x))).join(' و')}` : 'اختاروا شباك', 'main', L.picks.size ? '' : 'disabled') + btn('localNone', 'ما حدا أخذ أصوات');
  if (phase === 'vote') return btn('localVote', on ? `طلّعوا ${esc(on.name)}` : 'اختاروا شباك', 'main', on ? '' : 'disabled') + btn('localNoVote', 'ما حدا طلع أو تعادل');
  if (phase === 'pull') return btn('localPull', on ? `اسحبوا ${esc(on.name)}` : 'اختاروا شباك', 'red', on ? '' : 'disabled') + btn('localNext', 'ما بده يسحب حدا');
  if (phase === 'ended') return btn('localAgain', 'لعبة جديدة بنفس الأسماء', 'main');
  return '';
}

function localDock() {
  return `${L.judge && S.phase !== 'ended' ? `<button data-do="localRoles">${IC.card}<span>أدوار اللاعبين</span></button>` : ''}<button data-do="guide">${IC.book}<span>الدليل</span></button>`;
}

function localSend(o) {
  if (o.t !== 'act') return;
  const s = L.steps?.[L.step];
  L.room.act(s ? s.p : cur(), o.id ?? null);
  if (s && !(s.k === 'detective' && o.id)) doIt.localStep();
}

function localClose() {
  sfx.hush();
  clearTimeout(L.restT);
  L.room.destroy();
  L = null;
  S = null;
  until = null;
  lastPhase = null;
  winEls.clear();
  $('wins').innerHTML = '';
  document.body.classList.remove('local', 'chatOff', 'covered');
  document.body.dataset.sky = 'night';
  delete document.body.dataset.phase;
  if ($('dlg').open) $('dlg').close();
  paintSetup();
  screen('setup');
  lock?.release?.().catch(() => {});
  lock = null;
}
function localExit() { dialog(`<h3>بدكم توقفوا اللعبة؟</h3><p>هاللعبة بتروح، بس الأسماء بتضل محفوظة.</p>${btn('localAgain', 'وقّفها', 'red')}${btn('close', 'كمّلوا')}`); }

Object.assign(doIt, {
  localSetup() { paintSetup(); screen('setup'); $('setup').scrollTop = 0; },
  localBack: () => screen('home'),
  localDrop(b) { const [n] = setup.names.splice(Number(b.dataset.i), 1); delete setup.looks[n]; saveSetup(); },
  localLooks(b) { editing = setup.names[Number(b.dataset.i)]; dialog(`<h3>شخصية ${esc(editing)}</h3>${lookGrid(setup.looks[editing], usedLooks(editing), 'localLook')}${btn('close', 'سكّر')}`); },
  localLook(b) { setup.looks[editing] = Number(b.dataset.n); $('dlg').close(); saveSetup(); },
  localJudge(b) { setup.judge = !!b.dataset.v; saveSetup(); },
  localStart: localBegin,
  localOpen() { sfx.play('flip'); L.covered = false; sel = null; refresh(); },
  localDone() { nextTurn(); refresh(); },
  localStep() {
    L.step++;
    sel = null;
    if (L.steps[L.step]?.k !== 'silencer') rest(setup.gap); // المافيا بيضلوا صاحيين للتسكيت
    refresh();
  },
  localWake: () => wakeStep(),
  localNext() { L.room.next(); },
  localVote() { sfx.play('ok'); const t = sel; const by = L.room.alive().find((p) => p.id !== t); L.room.votes.clear(); L.room.vote(by, t); L.room.next(); },
  localPull() { L.room.pull(L.room.players.get(L.room.puller), sel); },
  localAccuse() { sfx.play('ok'); L.room.startDefence([...L.picks]); },
  localNone() { L.room.votes.clear(); L.room.next(); },
  localNoVote() { L.room.votes.clear(); L.room.next(); },
  localAgain: localClose,
  localRoles() {
    dialog(`<h3>للحكم بس</h3><button class="card list" data-hold><span class="back">${IC.card}<b>اضغط مطوّل</b></span><span class="front"><ul>${seats().map((p) => `<li class="${p.role === 'mafia' ? 'bad' : ''}">${esc(p.name)}: ${info(p).n}${p.alive ? '' : ' (مات)'}</li>`).join('')}</ul></span></button>${btn('close', 'سكّر')}`);
  },
});
window.addEventListener('beforeunload', (e) => { if (L && L.room.phase !== 'ended') e.preventDefault(); });

// ---------- الدليل ----------
function guideHtml() {
  const role = (k, x) => `<li>${roleIcon(k)}<span><b>${x.n}</b>${x.d}</span></li>`;
  const town = ['citizen', 'doctor', 'detective', 'son', 'chief', 'sniper', 'guard', 'nurse', 'twin', ...(shop.open ? EXTRA : [])];
  return `<h3>دليل اللعبة</h3>
  <p>في الحارة مافيا متخبية بين الناس. الصالحين بدهم يكشفوهم، والمافيا بدها تخلّص على الباقي قبل ما تنكشف.</p>
  <details open><summary>كيف بتمشي اللعبة</summary><ol class="steps">
    <li><b>الأدوار:</b> كل واحد بشوف دوره لحاله. ما تفرجوه لحدا.</li>
    <li><b>الليل:</b> كل الشبابيك بتتسكّر. كل دور بيصحى لحاله، بفتح شباكه وبختار، وبرجع ينام. المافيا بيصحوا مع بعض: الشيخ بيقتل، والتسكيت بيسكّت، والإكسترا معهم بدون دور.</li>
    <li><b>الصبح:</b> بنعرف مين مات، ومين المافيا سكّتته. أونلاين، اللي مات بشوف كل الأدوار، وممنوع يخبّر.</li>
    <li><b>النقاش:</b> احكوا، اتهموا، ودافعوا عن حالكم. الكذب مسموح.</li>
    <li><b>التصويت:</b> اللي بياخد أكثر أصوات بطلع. التعادل يعني ما حدا بطلع.</li>
    <li>بترجعوا لليل، لحد ما يربح فريق.</li></ol></details>
  <details><summary>مين بربح</summary><ul class="plain">
    <li><b>الصالحين:</b> لما ما يضل ولا مافيا.</li>
    <li><b>المافيا:</b> لما يصير عددهم قد الباقيين أو أكثر.</li></ul></details>
  <details><summary>أدوار المافيا</summary><ul class="roles">${Object.entries(KINDS).map(([k, x]) => role(k, x)).join('')}${role('traitor', ROLES.traitor)}</ul></details>
  <details><summary>أدوار الصالحين</summary><ul class="roles">${town.map((k) => role(k, ROLES[k])).join('')}</ul></details>
  <details><summary>الأدوار حسب العدد</summary><ul class="plain">
    <li><b>المافيا:</b> واحد لحد 6 لاعبين، اثنين من 7، وثلاثة من 12.</li>
    ${Object.entries(Engine.FROM).map(([k, n]) => `<li><b>${ROLES[k].n}:</b> من ${n} لاعبين.</li>`).join('')}
    <li>والباقي مواطنين صالحين.</li></ul></details>
  <details><summary>طرق اللعب</summary><ul class="plain">
    <li><b>أونلاين:</b> واحد بفتح غرفة وببعت الكود، وكل واحد بفوت من جهازه.</li>
    <li><b>جوال واحد:</b> بتكتبوا الأسماء وبتمرّروا الجوال. كل واحد بشوف شاشته لحاله.</li>
    <li><b>مع حكم:</b> الحكم ما بلعب. على جوال واحد، الموقع بقلّه مين يصحّي وشو يسأل. وأونلاين، صاحب الغرفة بعيّنه من خانة «مين الحكم».</li></ul></details>
  <details><summary>الطريقة الكلاسيكية</summary><ol class="steps">
    <li>كل لاعب بحكي بدوره، وبس هو بينسمع. المايكات والشات عند الباقي بتسكّروا لحالهم.</li>
    <li>بتصوّتوا، واللي عليه أكثر أصوات بدافع عن حاله نص دقيقة. إذا تعادلوا، كلهم بدافعوا.</li>
    <li>تصويت أخير عليهم بس. إذا ضل تعادل، ما حدا بطلع.</li>
    <li><b>ولد الصالحين:</b> بسحب واحد معه سواء انقتل بالليل أو طلع بالتصويت.</li>
    <li><b>زعيم الصالحين:</b> صوته عادي لحد ما يكشف حاله، وبعدها بثلاثة.</li>
    <li><b>القناص:</b> إذا قتل واحد صالح، بموت معه.</li></ol></details>
  <details><summary>نصايح</summary><ul class="plain">
    <li>أول مرة؟ العبوا 6 أو 7، بالطبيب والشايب بس.</li>
    <li>إذا إنت الشايب، ما تكشف حالك من أول يوم.</li>
    <li>إذا إنت مافيا، ما تسكت كثير. الساكت بنشك فيه.</li>
    <li>اسأل كل واحد: مين شاكك فيه، وليش؟</li></ul></details>
  ${btn('close', 'فهمت', 'main')}`;
}
