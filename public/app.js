'use strict';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const store = (kind) => ({
  get(k) { try { return JSON.parse(window[kind].getItem(k)); } catch { return null; } },
  set(k, v) { try { v === null ? window[kind].removeItem(k) : window[kind].setItem(k, JSON.stringify(v)); } catch { /* التخزين مسكّر */ } },
});
const tab = store('sessionStorage');
const disk = store('localStorage');

// ---------- الأدوار ----------
const ROLES = {
  mafia: { n: 'مافيا', d: 'بتعرف شركاءك وبتساعدهم بالشات. إذا مات الشيخ، القتل بصير على واحد منكم.', i: '<path d="M4 30h40M12 29l3-15c5 3 13 3 18 0l3 15z"/><path d="M13 24c7 3 15 3 22 0"/>' },
  doctor: { n: 'الطبيب', d: 'كل ليلة بتحمي شخص واحد من القتل. بتقدر تحمي حالك، بس مش نفس الشخص ليلتين ورا بعض.', i: '<path d="M18 6h12v12h12v12H30v12H18V30H6V18h12z"/>' },
  detective: { n: 'الشايب', d: 'إنت المحقق. كل ليلة بتسأل عن شخص وبتعرف إذا هو مافيا أو لأ.', i: '<circle cx="20" cy="20" r="13"/><path d="M30 30l13 13"/>' },
  sniper: { n: 'القناص', d: 'معك رصاصة وحدة للعبة كلها. استعملها بالليل على اللي متأكد منه.', i: '<circle cx="24" cy="24" r="14"/><path d="M24 4v12M24 32v12M4 24h12M32 24h12"/>' },
  guard: { n: 'الحارس', d: 'كل ليلة بتحرس شخص. إذا المافيا هجمت عليه، بتموت مكانه. ما بتقدر تحرس نفس الشخص ليلتين ورا بعض.', i: '<path d="M24 5l16 6v12c0 10-7 17-16 20C15 40 8 33 8 23V11z"/><path d="M17 24l5 5 10-11"/>' },
  traitor: { n: 'الخائن', d: 'إنت مع المافيا، بس لا بتعرفهم ولا بعرفوك، والشايب بشوفك مش مافيا. بتربح إذا هم ربحوا، فشتّت الشك عنهم.', i: '<circle cx="24" cy="24" r="18"/><path d="M24 6v36M15 20v4M33 18l-4 8M14 33c3-3 6-3 10 0"/>' },
  nurse: { n: 'الممرضة', d: 'إذا مات الطبيب، بتستلمي مكانه وبتحمي كل ليلة.', i: '<path d="M24 42C8 31 5 22 9 14c4-7 12-6 15 1 3-7 11-8 15-1 4 8 1 17-15 28z"/><path d="M24 20v12M18 26h12"/>' },
  twin: { n: 'التوأم', d: 'إنتو اثنين، وكل واحد بعرف إن الثاني صالح. ثقوا ببعض.', i: '<circle cx="16" cy="15" r="7"/><circle cx="33" cy="15" r="7"/><path d="M4 42c0-11 4-16 12-16 4 0 7 2 8.500 5C26 28 29 26 33 26c7 0 11 5 11 16"/>' },
  chief: { n: 'زعيم الصالحين', d: 'صوتك بالتصويت محسوب بثلاثة. ما تكشف حالك، لأن المافيا رح تدوّر عليك.', i: '<path d="M8 34L5 14l11 9 8-15 8 15 11-9-3 20z"/><path d="M9 41h30"/>' },
  son: { n: 'ولد الصالحين', d: 'إذا الحارة طلّعتك بالتصويت، بتقدر تسحب معك واحد شاكك إنه مافيا.', i: '<circle cx="18" cy="13" r="7"/><path d="M6 42c0-13 5-19 12-19s12 6 12 19M30 26h13M37 20l6 6-6 6"/>' },
  citizen: { n: 'مواطن صالح', d: 'ما معك غير عقلك وصوتك. لاقي المافيا بالنهار وصوّت عليها.', i: '<path d="M6 23L24 7l18 16M11 20v22h26V20"/><path d="M20 42V30h8v12"/>' },
  neighbor: { n: 'الجارة', d: 'كل ليلة بتراقبي بيت من الشباك. الصبح بتعرفي إذا صاحبه طلع ولا ضل نايم.', i: '<path d="M4 24c10-15 30-15 40 0-10 15-30 15-40 0z"/><circle cx="24" cy="24" r="6"/>' },
  mukhtar: { n: 'المختار', d: 'كلمتك مسموعة: صوتك بالتصويت محسوب بصوتين، وما حدا بعرف إنك إنت.', i: '<path d="M14 26l4-16h12l4 16zM10 27h28M24 10c6-5 9-2 12 6"/><path d="M12 42c3-8 21-8 24 0"/>' },
  stubborn: { n: 'العنيد', d: 'أول مرة بحاولوا يقتلوك بالليل، بتنجو. بعدها إنت زي أي مواطن.', i: '<path d="M24 5l16 6v12c0 10-7 17-16 20C15 40 8 33 8 23V11z"/>' },
  narrator: { n: 'الحكم', d: 'بتشوف كل الأدوار وبتنقل اللعبة من مرحلة لمرحلة.', i: '<path d="M33 7a18 18 0 1 0 9 26A15 15 0 0 1 33 7z"/>' },
};
const KINDS = {
  sheikh: { n: 'شيخ المافيا', d: 'إنت كبيرهم، والقتل عليك لحالك: كل ليلة بتختار الضحية وشركاؤك صاحيين معك. انتبه من الشايب، لأنه بكشفك.', i: '<path d="M10 24c0-20 28-20 28 0v8H10z"/><path d="M8 18q16-9 32 0M8 23q16-9 32 0M17 34q7 12 14 0"/>' },
  silencer: { n: 'مافيا التسكيت', d: 'كل ليلة بتصحى مع المافيا وبتسكّت واحد: ما بقدر يحكي ولا يكتب كل النهار.', i: '<path d="M8 10h32v22H22l-9 8v-8H8zM16 15l16 12M32 15L16 27"/>' },
  extra: { n: 'مافيا إكسترا', d: 'بتصحى مع المافيا وبتعرفهم، بس ما بتختار إشي بالليل. شغلك بالنهار: دافع عنهم وشتّت الشك. إذا مات الشيخ، القتل بصير عليك.', i: '<path d="M2 32h30M8 31l3-14c4 3 9 3 14 0l3 14M39 12v14M32 19h14"/>' },
};
const info = (p) => KINDS[p.sub] || ROLES[p.role];
// أدوار بتختلف بالطريقة الكلاسيكية
const CLASSIC = {
  chief: 'بتقدر تكشف حالك بالنهار بأي وقت، ومن بعدها صوتك بصير بثلاثة. بس المافيا كمان رح تعرفك.',
  son: 'إذا متت، بالليل أو بالتصويت، بتسحب معك واحد شاكك إنه مافيا.',
  sniper: 'معك رصاصة وحدة للعبة كلها. إذا طخيت واحد صالح، بتموت معه.',
};
const classic = () => S?.settings.style === 'classic';
const desc = (p) => (classic() && CLASSIC[p.role]) || info(p).d;
const roleIcon = (r) => `<svg class="ri" viewBox="0 0 48 48" aria-hidden="true">${(KINDS[r] || ROLES[r]).i}</svg>`;
const icon = (d) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC = {
  x: icon('<path d="M6 6l12 12M18 6L6 18"/>'),
  exit: icon('<path d="M10 4H5v16h5M14 8l5 4-5 4M19 12H9"/>'),
  mic: icon('<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4"/>'),
  off: icon('<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M4 3l16 18"/>'),
  phone: icon('<path d="M3 14c5-6 13-6 18 0l-2 3-4-2v-2.500a12 12 0 0 0-6 0V15l-4 2z"/>'),
  book: icon('<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14"/>'),
  loud: icon('<path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>'),
  hush: icon('<path d="M4 9v6h4l5 4V5L8 9zM16 9l5 6M21 9l-5 6"/>'),
  chat: icon('<path d="M4 5h16v11H10l-5 4v-4H4z"/>'),
  card: icon('<path d="M6 3h12v18H6zM12 9l2 3-2 3-2-3z"/>'),
};

// ---------- الحالة ----------
let ws, S = null, until = null, session = null, sel = null, lastPhase = null, unread = 0, retry = 0, wantOut = false;
let speak = disk.get('speak') !== false;
let msgs = [];
const winEls = new Map();
let L = null; // لعبة الجوال الواحد (local.js)
const send = (o) => (L ? localSend(o) : netSend(o));
const netSend = (o) => ws && ws.readyState === 1 && ws.send(JSON.stringify(o));
const voice = new Voice({
  send, box: $('audio'),
  onLevel: (loud) => winEls.forEach((el, id) => el.classList.toggle('loud', loud.has(id))),
  onNeedTap: () => toast('اضغط بأي مكان عشان يشتغل الصوت.'),
});
document.addEventListener('pointerdown', () => voice.on && voice.resume());

// ---------- الاتصال ----------
let pending = null;
function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onopen = () => {
    retry = 0;
    document.body.classList.remove('offline');
    if (session) send({ t: 'resume', ...session });
    if (pending) { send(pending); pending = null; }
  };
  ws.onmessage = (e) => { const m = JSON.parse(e.data); on[m.t]?.(m); };
  ws.onclose = () => {
    if (wantOut) return;
    if (session) document.body.classList.add('offline');
    setTimeout(connect, Math.min(8000, 500 * 2 ** retry++));
  };
}
const request = (o) => { if (ws.readyState === 1) send(o); else { pending = o; toast('بنتصل بالسيرفر…'); } };
setInterval(() => session && netSend({ t: 'ping' }), 25_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (session && ws.readyState === 1) netSend({ t: 'ping' }); keepAwake(); } });

let lock = null;
async function keepAwake() {
  if (!(session || L) || document.hidden || (lock && !lock.released)) return;
  try { lock = await navigator.wakeLock?.request('screen'); } catch { /* مش مدعوم */ }
}

const on = {
  joined(m) {
    session = { code: m.code, id: m.id, token: m.token };
    tab.set('session', session);
    disk.set('session', session);
    voice.ice = m.iceServers;
    msgs = m.chat;
    unread = 0;
    paintChat();
    document.body.dataset.screen = 'room';
    history.replaceState(null, '', '/?r=' + m.code);
    voice.rejoin();
    if (Number.isInteger(disk.get('look'))) send({ t: 'look', n: disk.get('look') });
    if (plusSaved()) send({ t: 'plus', code: plusSaved().code });
    keepAwake();
  },
  state(m) {
    const fresh = !S || S.phaseId !== m.phaseId;
    const cast = (x) => x.players.filter((p) => p.voted).length;
    if (!fresh && m.phase === 'vote' && cast(m) > cast(S)) sfx.play('vote');
    if (!fresh && m.phase === 'lobby' && m.players.length > S.players.length) sfx.play('join');
    S = m;
    until = m.left === null ? null : performance.now() + m.left;
    freshSel();
    if (fresh) { if (m.phase === 'reveal' && $('dlg').open) $('dlg').close(); }
    if (sel && !m.players.some((p) => p.id === sel && p.alive)) sel = null;
    if (!m.settings.voice && voice.on) voice.leave(false);
    voice.sync(m);
    render();
    if (fresh) $('stage').scrollTop = 0;
    if (fresh && lastPhase !== null) announce();
    lastPhase = m.phase;
  },
  chat({ m }) {
    msgs.push(m);
    if (msgs.length > 250) msgs.shift();
    if (!m.sys && m.from !== S?.me.id && !chatVisible()) { unread++; dock(); sfx.play('chat'); }
    paintChat();
  },
  signal: (m) => voice.signal(m),
  error(m) { toast(m.text); if (m.code === 'noroom') $('code').focus(); },
  gone() { goHome(); },
  kicked() { goHome(); toast('صاحب الغرفة طلّعك.'); },
  replaced() { wantOut = true; voice.leave(false); session = null; goHome(true); toast('فتحت اللعبة من مكان ثاني. حدّث الصفحة إذا بدك ترجع لهون.'); },
};

function goHome(keep) {
  voice.leave(false);
  sfx.hush();
  session = S = null;
  lastPhase = null;
  tab.set('session', null);
  if (!keep) disk.set('session', null);
  winEls.clear();
  $('wins').innerHTML = '';
  if ($('dlg').open) $('dlg').close();
  document.body.dataset.screen = 'home';
  document.body.dataset.sky = 'night';
  delete document.body.dataset.theme;
  document.body.classList.remove('offline', 'chatOpen');
  lock?.release?.().catch(() => {});
  lock = null;
}

// ---------- الرئيسية ----------
const digits = (s) => s.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/\D/g, '');
$('name').value = disk.get('name') || '';
$('code').value = digits(new URLSearchParams(location.search).get('r') || '');
$('code').oninput = (e) => { e.target.value = digits(e.target.value); };
const myName = () => {
  const n = $('name').value.trim();
  if (!n) { toast('اكتب اسمك أول.'); $('name').focus(); return null; }
  disk.set('name', n);
  return n;
};
$('enter').onsubmit = (e) => {
  e.preventDefault();
  const name = myName();
  if (!name) return;
  if ($('code').value.length !== 5) { toast('الكود 5 أرقام.'); return $('code').focus(); }
  request({ t: 'join', name, code: $('code').value });
};
$('create').onclick = () => { const name = myName(); if (name) request({ t: 'create', name }); };

// ---------- الرسم ----------
const P = (id) => S.players.find((p) => p.id === id);
const name = (id) => P(id)?.name ?? 'لاعب طلع';
const stepName = () => (!S.step.k ? '' : S.step.k === 'mafia' ? 'المافيا' : (KINDS[S.step.k] || ROLES[S.step.k]).n);
let selKey = '';
// كل مهمة بتبلش باختيارها هي، مش باختيار اللي قبلها
function freshSel() { const k = [S.phaseId, S.me.id, S.me.task].join(); if (k !== selKey) { selKey = k; sel = S.me.target ?? null; } }
const isHost = () => S.me.id === S.hostId;
const set = (el, html) => { if (el._h !== html) { el._h = html; el.innerHTML = html; } };
const btn = (what, text, cls = '', attr = '') => `<button class="btn ${cls}" data-do="${what}" ${attr}>${text}</button>`;
const PHASES = { lobby: 'غرفة الانتظار', reveal: 'توزيع الأدوار', night: 'الليلة', dawn: 'الصبح', day: 'النقاش', talk: 'الكلام بالدور', defend: 'الدفاع', vote: 'التصويت', pull: 'ولد الصالحين', verdict: 'نتيجة التصويت', ended: 'خلصت اللعبة' };

function render() {
  if (!S) return;
  const { phase, me } = S;
  document.body.dataset.sky = phase === 'night' || phase === 'reveal' || phase === 'lobby' || (phase === 'ended' && S.winner === 'mafia') ? 'night' : 'day';
  document.body.dataset.phase = phase;
  document.body.dataset.theme = S.settings.theme;
  $('phase').textContent = PHASES[phase] + (phase === 'night' || phase === 'day' ? ` ${S.round}` : '');
  const [h, s] = words();
  $('head').textContent = h;
  $('sub').textContent = s;
  windows();
  set($('acts'), actions());
  set($('extra'), phase === 'lobby' ? lobby() : phase === 'ended' ? story() : narratorPanel());
  $('extra').querySelectorAll('select[data-v]').forEach((x) => { x.value = x.dataset.v; });
  dock();
  const ch = me.channel;
  $('chatName').textContent = { all: 'شات الكل', mafia: 'شات المافيا', dead: 'شات الأموات' }[ch] || 'الشات';
  $('text').disabled = !ch;
  $('text').placeholder = ch ? 'اكتب رسالة' : S.silenced === me.id ? 'المافيا سكّتتك اليوم' : S.speaker && me.alive ? `بس ${name(S.speaker)} بحكي هلأ` : phase === 'night' ? 'الشات مسكّر بالليل' : 'الشات مسكّر هلأ';
  $('say').querySelector('button').disabled = !ch;
  document.body.classList.toggle('chatOff', !S.settings.chat && (!ch || ch === 'all'));
}

function words() {
  const mine = L && localWords();
  if (mine) return mine;
  const { phase, me, report, winner } = S;
  const nar = me.role === 'narrator';
  if (phase === 'lobby') {
    const miss = S.min - S.count;
    return [S.code, miss > 0 ? `ابعت الكود لصحابك. ناقصكم ${miss === 1 ? 'لاعب' : miss === 2 ? 'لاعبين' : miss + ' لاعبين'} عالأقل.` : isHost() ? `إنتو ${S.count}. ابدأ لما تكونوا جاهزين.` : 'بنستنى صاحب الغرفة يبدأ.'];
  }
  if (phase === 'reveal') return nar ? ['إنت الحكم', 'الكل بشوف دوره هلأ. انقل عالليل لما يجهزوا.'] : ['شوف دورك', 'اضغط عالبطاقة وخلّي إصبعك عليها. انتبه مين قاعد جنبك.'];
  if (phase === 'night') {
    if (S.step?.rest) return [S.step.i === 0 ? 'نزل الليل' : 'الكل نايم', S.step.k ? `بعد شوي دور ${stepName()}.` : 'خلصوا الأدوار. الصبح قرّب.'];
    if (nar) return [`دور ${stepName()}`, S.step.live ? 'استنى الاختيار، وبعدها انقل للي بعده.' : 'ما حدا صاحي بهالدور. استنى شوي وانقل، عشان ما ينكشف إشي.'];
    if (!me.alive) return [`دور ${stepName()}`, S.settings.ghost ? 'إنت ميت، وبتشوف كل الأدوار. ما تخبّر العايشين.' : 'إنت ميت. احكي مع الأموات بالشات.'];
    if (!me.task && P(me.id).awake) return ['المافيا صاحيين', `${name(S.killer)} بيقتل${S.players.some((p) => p.sub === 'silencer' && p.alive) ? '، ومافيا التسكيت بيسكّت' : ''}. إنت معهم بالشات.`];
    if (!me.task) return ['غمّض عيونك', `هلأ دور ${stepName()}.`];
    if (me.task === 'hush') return ['مين بدك تسكّت؟', `بكرا ما بقدر يحكي ولا يكتب، بس بقدر يصوّت.${me.lastHush && P(me.lastHush)?.alive ? ` ${name(me.lastHush)} كان ساكت اليوم، فما بزبط.` : ''}`];
    if (me.task === 'idle') return ['مين شاكك فيه؟', 'اختيارك ما بأثر على إشي. الكل بختار حدا عشان ما ينكشف مين صاحي.'];
    return {
      kill: ['مين الضحية؟', S.players.filter((p) => p.role === 'mafia' && p.alive).length > 1 ? 'القرار إلك لحالك. شركاؤك صاحيين معك وبقدروا يكتبولك.' : 'إنت المافيا الوحيد اللي ضل.'],
      guard: ['مين بدك تحرس؟', `إذا المافيا هجمت عليه، بتموت مكانه.${me.lastSaved && P(me.lastSaved)?.alive ? ` حرست ${name(me.lastSaved)} الليلة الماضية، فما بزبط الليلة.` : ''}`],
      doctor: [me.role === 'nurse' ? 'الطبيب مات، وإنتي مكانه' : 'مين بدك تحمي؟', me.lastSaved && P(me.lastSaved)?.alive ? `حميت ${me.lastSaved === me.id ? 'حالك' : name(me.lastSaved)} الليلة الماضية، فما بزبط الليلة.` : 'بتقدر تحمي حالك.'],
      detective: ['عن مين بدك تسأل؟', 'سؤال واحد بالليلة، وما بتقدر تغيّره.'],
      neighbor: ['مين بدك تراقبي؟', 'الصبح بتعرفي إذا طلع من بيته.'],
      sniper: ['بدك تطخ حدا؟', classic() ? 'معك رصاصة وحدة. إذا طخيت واحد صالح، بتموت معه.' : 'معك رصاصة وحدة للعبة كلها.'],
    }[me.task];
  }
  const was = (id) => { const p = P(id); return p?.role && S.settings.reveal ? ` (${info(p).n})` : ''; };
  const roleOf = (id) => (P(id)?.role ? info(P(id)).n : 'مخفي');
  const q = !S.silenced ? '' : S.silenced === me.id ? ' المافيا سكّتتك اليوم، بس بتقدر تصوّت.' : ` المافيا سكّتت ${name(S.silenced)} اليوم.`;
  if (phase === 'dawn') {
    const d = report.deaths;
    if (!d.length) return ['ما حدا مات الليلة', (report.saved ? 'في حدا انضرب، بس نجا.' : 'الليلة مرّت هادية.') + q];
    return [d.length === 1 ? `مات ${name(d[0])}` : `مات ${d.map(name).join(' و')}`, (!S.settings.reveal ? 'الأدوار بتضل سر لآخر اللعبة.' : d.length === 1 ? `كان دوره: ${roleOf(d[0])}.` : d.map((id) => name(id) + was(id)).join('، ') + '.') + q];
  }
  if (phase === 'day' && q) return ['احكوا. مين المافيا؟', q.trim()];
  if (phase === 'day') return ['احكوا. مين المافيا؟', !me.alive && !nar ? S.settings.ghost ? 'إنت ميت، وبتشوف كل الأدوار. ما تخبّر العايشين.' : 'إنت ميت. بتسمع وبتشوف، بس ما بتأثر.' : S.auto ? 'إذا أغلبكم جاهز، بنبلش التصويت قبل ما يخلص الوقت.' : nar ? 'انقل عالتصويت لما يخلص النقاش.' : 'الحكم بقرر متى يبلش التصويت.'];
  if (phase === 'talk' || phase === 'defend') {
    const more = S.nextUp ? ` بعده ${name(S.nextUp)}.` : '';
    if (S.speaker === me.id) return phase === 'talk' ? ['دورك تحكي', 'الكل ساكت وسامعك لحالك.'] : ['دافع عن حالك', 'أقنعهم إنك بريء. بعدها في تصويت أخير.'];
    return [phase === 'talk' ? `${name(S.speaker)} بحكي` : `${name(S.speaker)} بدافع عن حاله`, (me.id === S.silenced ? 'المافيا سكّتتك اليوم.' : 'المايكات والشات مسكّرين لحد ما يخلص.') + more];
  }
  if (phase === 'vote' && S.final) return ['التصويت الأخير', `بس على: ${S.accused.map(name).join(' أو ')}. التعادل يعني ما حدا بطلع.`];
  if (phase === 'vote' && classic()) return ['على مين شاكك؟', 'اللي بياخد أكثر أصوات بدافع عن حاله، وبعدها في تصويت أخير.'];
  if (phase === 'vote') return ['مين بطلع من الحارة؟', me.alive ? 'التصويت مكشوف للكل. التعادل يعني ما حدا بطلع.' : 'الأحياء بصوّتوا هلأ.'];
  if (phase === 'verdict') {
    const two = (report.heavy.includes('chief') ? ' صوت زعيم الصالحين انحسب بثلاثة.' : '') + (report.heavy.includes('mukhtar') ? ' صوت المختار انحسب بصوتين.' : '');
    if (report.pulled) return [`${report.night ? 'مات' : 'طلع'} ${name(report.out)} وسحب ${name(report.pulled)}`, S.settings.reveal ? `${name(report.pulled)} كان دوره: ${roleOf(report.pulled)}.` : 'الأدوار بتضل سر لآخر اللعبة.'];
    if (report.out) return [`طلع ${name(report.out)}`, (S.settings.reveal ? `كان دوره: ${roleOf(report.out)}.` : 'دوره بضل سر لآخر اللعبة.') + two];
    return ['ما حدا طلع', (report.tie ? 'الأصوات تعادلت.' : 'أغلبكم اختار ما يطلّع حدا.') + two];
  }
  if (phase === 'pull') return S.puller === me.id ? ['مين بدك تسحب معك؟', 'إنت ولد الصالحين. اختار واحد شاكك إنه مافيا.'] : [`${name(S.puller)} ولد الصالحين`, 'هلأ بختار واحد يسحبه معه.'];
  if (phase === 'ended') return { town: ['ربحوا الصالحين', 'ما ضل ولا مافيا بالحارة.'], mafia: ['ربحت المافيا', 'صار عددهم قد الباقيين، والحارة صارت إلهم.'] }[winner];
  return ['', ''];
}

const canPick = (p) => {
  if (L && !localPicks()) return L.voting ? p.alive && (!S.final || S.phase !== 'vote' || S.accused.includes(p.id)) : false;
  const { phase, me } = S;
  if (p.role === 'narrator' || p.left) return false;
  if (phase === 'lobby') return isHost() && p.id !== me.id;
  if (phase === 'pull') return S.puller === me.id && p.alive;
  if (!me.alive || !p.alive) return false;
  if (phase === 'vote') return p.id !== me.id && (!S.final || S.accused.includes(p.id));
  if (phase !== 'night') return false;
  if (!me.task || (me.task === 'detective' && me.target)) return false;
  if (me.task === 'hush') return p.role !== 'mafia' && p.id !== me.lastHush;
  if (me.task === 'doctor') return p.id !== me.lastSaved;
  if (me.task === 'guard') return p.id !== me.id && p.id !== me.lastSaved;
  return p.id !== me.id && !(me.role === 'mafia' && p.role === 'mafia');
};

function windows() {
  const { phase, me } = S;
  const list = S.players.filter((p) => phase === 'lobby' || p.role !== 'narrator');
  const box = $('wins');
  const cols = list.length > 16 ? 5 : list.length > 6 ? 4 : 3;
  const empty = phase === 'lobby' ? Math.max(0, Math.ceil(Math.max(S.min, list.length) / cols) * cols - list.length) : 0;
  const keys = [...list.map((p) => p.id), ...Array.from({ length: empty }, (_, i) => 'e' + i)];
  for (const [id, el] of winEls) if (!keys.includes(id)) { el.remove(); winEls.delete(id); }
  box.dataset.cols = cols;
  keys.forEach((id, i) => {
    let el = winEls.get(id);
    if (!el) {
      el = document.createElement('button');
      el.className = 'win';
      el.dataset.do = 'pick';
      el.dataset.id = id;
      el.innerHTML = '<span class="arch"><i class="who"></i><i class="sh a"></i><i class="sh b"></i></span><b class="tally"></b><span class="nm"></span><span class="tag"></span>';
      winEls.set(id, el);
    }
    if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null);
    const p = list[i];
    el.disabled = !p || !canPick(p);
    const cls = { shut: !p || !p.alive && p.role !== 'narrator', sel: p && (sel === id || L?.picks?.has(id)) && !el.disabled, spk: p && S.speaker === id, zz: p && phase === 'night' && p.alive && !p.awake, off: p && !p.on && !p.bot, me: p && id === me.id, vc: p && p.voice };
    for (const k in cls) el.classList.toggle(k, !!cls[k]);
    if (!p) { el.children[2].textContent = ''; el.children[3].textContent = ''; el.setAttribute('aria-label', 'شباك فاضي'); return; }
    set(el.querySelector('.who'), people.of(p));
    el.classList.toggle('mum', S.silenced === id && p.alive && phase !== 'ended');
    let n = 0;
    if (phase === 'vote' || phase === 'verdict') n = S.players.filter((x) => x.voted && x.vote === id).length;
    if (phase === 'night' && S.kill === id && P(me.id)?.awake) n = '✕';
    el.children[1].textContent = n || '';
    el.children[2].textContent = p.name;
    const plan = phase === 'night' && me.role === 'mafia' && P(me.id)?.awake ? [S.kill === id && 'الضحية', S.hush === id && 'رح يسكت'].filter(Boolean).join('، ') : '';
    const mum = S.silenced === id && p.alive && phase !== 'ended';
    const peek = L && !L.steps && p.alive && phase !== 'ended'; // الجوال بالنص: ما بنكتب دور حدا عايش
    const tag = p.left ? 'غادر' : plan ? plan : mum ? (id === me.id ? 'إنت، ساكت' : 'ساكت اليوم') : p.role && !peek && (id !== me.id || L?.steps || phase === 'ended') ? info(p).n : id === me.id && !L?.steps ? 'إنت' : !p.on && !p.bot ? 'فصل' : phase === 'lobby' ? (id === S.hostId ? 'صاحب الغرفة' : '') : p.voted && phase === 'vote' ? 'صوّت' : p.alive ? '' : 'مات';
    el.children[3].textContent = tag;
    el.children[3].classList.toggle('bad', p.role === 'mafia' && tag === info(p).n);
    el.setAttribute('aria-label', [p.name, tag, n && n + ' أصوات'].filter(Boolean).join('، '));
    el.setAttribute('aria-pressed', !!cls.sel);
  });
}

const said = (n) => ('out' in n ? (n.out ? 'طلع من بيته' : 'ضل ببيته') : n.mafia ? 'مافيا' : 'مش مافيا');
const card = () => `<button class="card" data-hold><span class="back">${IC.card}<b>اضغط مطوّل</b></span><span class="front ${S.me.role}">${roleIcon(S.me.sub || S.me.role)}<b>${info(S.me).n}</b><span>${desc(S.me)}</span>${mates()}${notes()}</span></button>`;
const mates = () => { const t = S.me.role === 'twin' && S.players.find((p) => p.role === 'twin' && p.id !== S.me.id); if (t) return `<span>توأمك: ${esc(t.name)}</span>`; const m = S.me.role === 'mafia' ? S.players.filter((p) => p.role === 'mafia' && p.id !== S.me.id) : []; return m.length ? `<span>شركاؤك: ${m.map((p) => esc(p.name) + (p.sub ? ` (${info(p).n})` : '')).join('، ')}</span>` : ''; };
const notes = () => (S.me.notes.length ? `<span>${S.me.notes.map((n) => `${esc(name(n.id))}: ${said(n)}`).join('<br>')}</span>` : '');

function actions() {
  const mine = L ? localActions() : null;
  if (mine !== null) return mine;
  const { phase, me } = S;
  const picked = sel && P(sel);
  const who = picked && (sel === me.id ? 'حالك' : esc(picked.name));
  if (phase === 'lobby') {
    if (!isHost()) return btn('share', 'ابعت رابط الغرفة') + btn('looks', 'غيّر شخصيتك');
    if (picked) return btn('kick', `طلّع ${who} من الغرفة`, 'red') + btn('unpick', 'خليه');
    return btn('start', 'ابدأ اللعبة', 'main', S.count < S.min ? 'disabled' : '') + btn('share', 'ابعت الرابط') + btn('looks', 'غيّر شخصيتك');
  }
  if (phase === 'reveal' && me.role !== 'narrator') return card();
  if (phase === 'ended') return isHost() ? btn('reset', 'لعبة جديدة بنفس الغرفة', 'main') : '<p class="note">بنستنى صاحب الغرفة يفتح لعبة جديدة.</p>';
  if (me.role === 'narrator') {
    if (S.auto) return '';
    return btn('next', { reveal: 'ابدأ الليل', night: S.step?.rest ? 'كمّل هلأ' : 'خلص دوره، نيّمه', dawn: 'كمّل', day: 'ابدأ التصويت', talk: 'اللي بعده', defend: 'خلص دفاعه', vote: 'سكّر التصويت', pull: 'كمّل بدون سحب', verdict: 'كمّل' }[phase], 'main');
  }
  if (phase === 'dawn' && me.role === 'neighbor') {
    const w = me.notes.find((n) => n.round === S.round);
    return w ? `<p class="note big">${esc(name(w.id))} ${said(w)} الليلة</p>` : '';
  }
  if (phase === 'pull' && S.puller === me.id) return btn('pull', picked ? `اسحب ${who}` : 'اختار شباك', 'red', picked ? '' : 'disabled') + btn('nopull', 'ما بدي أسحب حدا');
  if (!me.alive) return '';
  const crown = classic() && me.role === 'chief' && !S.revealed && ['talk', 'defend', 'vote'].includes(phase) ? btn('crown', 'اكشف إني زعيم الصالحين') : '';
  if (phase === 'talk' || phase === 'defend') return (S.speaker === me.id ? btn('done', 'خلصت كلامي', 'main') : '') + crown;
  if (phase === 'night') {
    if (!me.task) return '';
    const last = me.task === 'detective' && me.notes.find((n) => n.round === S.round);
    if (last) return `<p class="note big ${last.mafia ? 'bad' : ''}">${esc(name(last.id))} ${last.mafia ? 'مافيا!' : 'مش مافيا'}</p>`;
    const verb = { idle: 'شاكك بـ', kill: 'اقتل', hush: 'سكّت', guard: 'احرس', doctor: 'احمي', detective: 'اسأل عن', sniper: 'طخ', neighbor: 'راقبي' }[me.task];
    const sp = me.task === 'idle' ? '' : ' ';
    const skip = { sniper: 'وفّر الرصاصة', hush: 'ما بدي أسكّت حدا' }[me.task] || 'ما بدي أختار';
    if (me.done && sel === me.target) return `<p class="note">${me.target ? `اخترت ${who}.` : 'تخطّيت الليلة.'} بتقدر تغيّر رأيك لحد ما يخلص دورك.</p>`;
    return btn('act', picked ? `${verb}${sp}${who}` : 'اختار شباك', 'main', picked ? '' : 'disabled') + btn('skip', skip);
  }
  if (phase === 'day') {
    const { n, need } = S.readiness;
    return S.auto ? btn('ready', me.ready ? 'رجعت بكلامي، بدي أكمّل نقاش' : 'أنا جاهز للتصويت', me.ready ? '' : 'main') + `<p class="note">${n} من ${need} جاهزين</p>` : '';
  }
  if (phase === 'vote') {
    const mine = P(me.id);
    if (me.voted && sel === (mine.vote ?? null)) return `<p class="note">${mine.vote ? `صوتك على ${who}.` : 'صوّتت إنه ما حدا يطلع.'} بتقدر تغيّره لحد ما يخلص الوقت.</p>` + crown;
    return btn('vote', picked ? `صوّت على ${who}` : 'اختار شباك', 'main', picked ? '' : 'disabled') + btn('novote', 'ما حدا يطلع') + crown;
  }
  return '';
}

const opts = (key, list) => `<select data-set="${key}" data-v="${S.settings[key] ?? ''}" ${isHost() ? '' : 'disabled'}>${list.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>`;
const check = (key, text, val) => `<label class="row"><span>${text}</span><input type="checkbox" class="sw" data-set="${key}" ${val ? 'checked' : ''} ${isHost() ? '' : 'disabled'}></label>`;
function lobby() {
  const s = S.settings;
  const secs = (a) => a.map((v) => [v, v <= 10 ? `${v} ثواني` : v < 60 ? `${v} ثانية` : v === 60 ? 'دقيقة' : v === 120 ? 'دقيقتين' : v % 60 ? `${Math.floor(v / 60)} دقيقة ونص` : `${v / 60} دقايق`]);
  const comp = [...S.kinds.map((k) => [k, 1]), ...Object.entries(S.comp).map(([r, k]) => [r, r === 'mafia' ? k - S.kinds.length : k])].filter(([, k]) => k).map(([r, k]) => `<li class="${KINDS[r] ? 'mafia' : r}">${roleIcon(r)}<span>${(KINDS[r] || ROLES[r]).n}${k > 1 ? ` × ${k}` : ''}</span></li>`).join('');
  return `<h3>الأدوار ${S.count < S.min ? `(لو كنتوا ${S.min})` : ''}</h3><ul class="comp">${comp}</ul>
  <div class="sets">
    ${check('byCount', 'وزّع الأدوار حسب العدد', s.byCount)}
    ${s.byCount ? '' : BASE.map((r) => check('role.' + r, ROLES[r].n, s.roles[r])).join('') + `
    <label class="row"><span>عدد المافيا</span>${opts('mafia', [[0, 'حسب العدد'], [1, '1'], [2, '2'], [3, '3']])}</label>
    ${check('kind.silencer', KINDS.silencer.n, s.kinds.silencer)}`}
  </div>
  ${s.byCount ? '<p class="note">كل ما زاد العدد، بيدخلوا أدوار جديدة لحالهم. طفّيها إذا بدك تختار بإيدك.</p>' : ''}
  <p class="note">أكثر إشي 3 مافيا: الشيخ بيقتل، والتسكيت بيسكّت، والإكسترا معهم بدون دور بالليل.</p>
  ${extras()}
  <h3>طريقة اللعب</h3>
  <div class="sets">
    <label class="row"><span>طريقة النهار</span>${opts('style', [['free', 'نقاش مفتوح'], ['classic', 'الكلاسيكية']])}</label>
    ${s.style === 'classic' ? '<p class="note">كل واحد بحكي بدوره والباقي مسكّرين، وبعد التصويت في دفاع وتصويت أخير. وولد الصالحين والزعيم والقناص بتتغيّر قوانينهم، شوف الدليل.</p>' : ''}
    <label class="row"><span>مين الحكم</span>${opts('judge', [['', 'الموقع لحاله'], ...S.players.filter((p) => !p.bot).map((p) => [p.id, p.id === S.me.id ? `${esc(p.name)} (إنت)` : esc(p.name)])])}</label>
    ${check('chat', 'شات مكتوب', s.chat)}${check('voice', 'مكالمة صوتية', s.voice)}${check('reveal', 'اكشف دور اللي بطلع', s.reveal)}${check('ghost', 'الميت بشوف كل الأدوار', s.ghost)}
    ${!s.judge ? `<label class="row"><span>وقت كل دور بالليل</span>${opts('wake', secs([15, 20, 30, 45]))}</label>
    <label class="row"><span>الفاصل بين الأدوار بالليل</span>${opts('gap', secs([5, 8, 10, 15]))}</label>
    ${s.style === 'classic' ? `<label class="row"><span>وقت كل لاعب بالكلام</span>${opts('turn', secs([30, 45, 60, 90]))}</label>` : `<label class="row"><span>وقت النقاش</span>${opts('day', secs([60, 120, 180, 300, 600]))}</label>`}
    <label class="row"><span>وقت التصويت</span>${opts('vote', secs([30, 45, 60, 90]))}</label>` : ''}
  </div>
  <p class="note">الحكم ما بلعب: بشوف كل الأدوار، وبنقل اللعبة من مرحلة لمرحلة على مهله.</p>
  <p class="note">قاعدين سوا أو على ديسكورد؟ سكّروا الشات والصوت من هون.</p>
<div class="sets"><label class="row"><span>المعلّق الصوتي على هالجهاز</span><input type="checkbox" class="sw" id="speak" ${speak ? 'checked' : ''}></label></div>`;
}

// ---------- الإضافات المدفوعة ----------
const BASE = ['doctor', 'detective', 'son', 'chief', 'sniper', 'guard', 'traitor', 'nurse', 'twin'];
const EXTRA = ['neighbor', 'mukhtar', 'stubborn'];
const THEMES = { stone: 'حارة الحجر', yafa: 'يافا', nablus: 'نابلس', ramadan: 'ليالي رمضان' };
const FIGS = { kufiya: 'أبو كوفية', thobe: 'أم التوب', elder: 'الختيار', cat: 'بسة الحارة', chef: 'الكنفاني' };
const figSvg = people.fig;
let shop = { price: '10 شيكل', days: 30, open: false };
fetch('/api/shop').then((r) => r.json()).then((s) => { shop = s; $('shopLink').hidden = !shop.open; render(); }).catch(() => {});
const plusSaved = () => { const p = disk.get('plus'); return p && p.until > Date.now() ? p : null; };
const day = (t) => new Date(t).toLocaleDateString('ar-PS-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });

const lookGrid = (cur, taken, act) => `<div class="looks">${Array.from({ length: people.count }, (_, n) => `<button data-do="${act}" data-n="${n}" aria-label="شخصية ${n + 1}${taken.has(n) ? '، مأخوذة' : ''}" aria-pressed="${n === cur}" ${taken.has(n) ? 'disabled' : ''}><span class="arch"><i class="who">${people.look(n)}</i></span></button>`).join('')}</div>`;
function extras() {
  const mine = !!S.me.plus;
  const s = S.settings;
  const figs = `<h3>شخصيات الإضافات</h3><div class="figs">${[null, ...Object.keys(FIGS)].map((f) => `<button data-do="fig" data-fig="${f || ''}" aria-pressed="${S.me.fig === f}"><span class="arch"><i class="who">${f ? figSvg(f) : people.look(P(S.me.id).look)}</i></span>${f ? FIGS[f] : 'العادي'}</button>`).join('')}</div>`;
  const theme = `<label class="row"><span>شكل العمارة</span>${opts('theme', Object.entries(THEMES))}</label>`;
  if (!mine && !shop.open) return ''; // النسخة المجانية: ما بنعرض إشي للبيع
  if (!mine) return `<div class="plusRow"><p><b>إضافات الحارة</b><br>أدوار جديدة، وعمارات يافا ونابلس ورمضان، وشخصيات للشباك.</p>${btn('shop', 'شوف الإضافات')}</div>`;
  return `${isHost() ? `<h3>إضافات الغرفة</h3><div class="sets">${EXTRA.map((r) => check('role.' + r, ROLES[r].n, s.roles[r])).join('')}${theme}</div>` : ''}${figs}`;
}

function shopHtml() {
  const p = plusSaved();
  const wa = `https://wa.me/${shop.whatsapp}?text=${encodeURIComponent(`مرحبا، حوّلت ${shop.price} لباقة الحارة. الاسم اللي حوّلت منه: `)}`;
  const buy = shop.open ? `<h4>كيف تشتري</h4><ol class="steps">
      <li>حوّل <b>${esc(shop.price)}</b> عن طريق آي براق من تطبيق بنكك أو محفظتك على:<div class="pay"><b dir="ltr">${esc(shop.payTo)}</b>${btn('copyPay', 'انسخ')}</div>${shop.payName ? `<span>بالاسم: ${esc(shop.payName)}. تأكد من الاسم قبل ما تحوّل.</span>` : ''}</li>
      <li>ابعتلنا على واتساب الاسم اللي حوّلت منه.<br><a class="btn" href="${wa}" target="_blank" rel="noopener">افتح واتساب</a></li>
      <li>بعد ما نتأكد من وصول المبلغ، بيوصلك كود. اكتبه هون.</li></ol>`
    : '<p class="note">الشراء لسا مش مفتوح. إذا معك كود، فعّله من هون.</p>';
  return `<h3>إضافات الحارة</h3>
  <p>اللعبة مجانية وبتضل مجانية. هاي الإضافات للي حابب يزيد عليها، وما بتعطي حدا أفضلية بالفوز.</p>
  <ul class="perks">
    <li>${EXTRA.map(roleIcon).join('')}<span><b>3 أدوار جديدة</b> الجارة والمختار والعنيد. كل اللي بغرفتك بلعبوا فيها.</span></li>
    <li><span class="sw3"><i class="yafa"></i><i class="nablus"></i><i class="ramadan"></i></span><span><b>3 عمارات</b> يافا ونابلس وليالي رمضان.</span></li>
    <li><span class="minis">${['kufiya', 'thobe', 'cat'].map((f) => `<i class="who">${figSvg(f)}</i>`).join('')}</span><span><b>5 شخصيات للشباك</b> أبو كوفية وأم التوب والختيار وبسة الحارة والكنفاني.</span></li>
  </ul>
  ${p ? `<p class="note ok">الباقة مفعّلة عندك لحد ${day(p.until)}.</p>` : `<p class="price"><b>${esc(shop.price)}</b> لـ ${shop.days} يوم، بدون تجديد تلقائي</p>${buy}`}
  <form id="redeem"><label for="pcode">${p ? 'معك كود جديد؟' : 'كود التفعيل'}</label><div><input id="pcode" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="HARA-…"><button class="btn main">فعّل</button></div><p id="perr" class="bad" role="alert"></p></form>
  ${p ? '' : '<p class="note">المدة بتبلش من يوم إصدار الكود. الكود بشتغل على جهاز واحد بنفس الوقت. إذا عمرك أقل من 18، اسأل أهلك قبل ما تحوّل.</p>'}
  ${btn('close', 'سكّر')}`;
}
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'redeem') return;
  e.preventDefault();
  tryCode = $('pcode').value;
  $('perr').textContent = '';
  request({ t: 'plus', code: tryCode });
});
let tryCode = null;
on.plus = (m) => {
  if (m.moved) return toast('كود الإضافات اشتغل على جهاز ثاني، فوقف هون.');
  if (m.error) {
    if (tryCode && $('perr')) $('perr').textContent = m.error;
    else { disk.set('plus', null); toast(m.error); }
    tryCode = null;
    return;
  }
  if (tryCode) {
    disk.set('plus', { code: tryCode, until: m.until });
    tryCode = null;
    if ($('dlg').open) $('dlg').close();
    toast(`تفعّلت الإضافات لحد ${day(m.until)}.`);
  } else { const p = disk.get('plus'); if (p) disk.set('plus', { ...p, until: m.until }); }
  if (session && disk.get('fig')) send({ t: 'fig', id: disk.get('fig') });
};

function narratorPanel() {
  if (S.me.role !== 'narrator' || S.phase !== 'night') return '';
  const does = { kill: 'بقتل', silencer: 'بسكّت', doctor: 'بحمي', nurse: 'بتحمي', guard: 'بحرس', detective: 'بسأل عن', sniper: 'بطخ', neighbor: 'بتراقب' };
  const rows = [];
  const row = (p, k, t) => p && rows.push(`<li><b>${esc(p.name)}</b> <span>${info(p).n}</span> <em>${t === undefined ? 'لسا ما اختار' : t ? `${does[k]} ${esc(name(t))}` : 'تخطّى'}</em></li>`);
  const live = S.players.filter((p) => p.alive);
  row(P(S.killer), 'kill', S.killed);
  row(live.find((p) => p.sub === 'silencer'), 'silencer', S.hush);
  const doctorAlive = live.some((p) => p.role === 'doctor');
  for (const p of live) if (does[p.role] && !(p.role === 'nurse' && doctorAlive)) row(p, p.role, p.acted ? p.target : undefined);
  return `<ul class="story">${rows.join('')}</ul>`;
}

function story() {
  return `<h3>شو صار</h3><ul class="story">${S.log.map((l) => `<li><b>${l.type === 'night' ? 'ليلة' : 'نهار'} ${l.round}</b> <em>${l.type === 'night' ? (l.deaths.length ? 'مات ' + l.deaths.map((d) => esc(name(d))).join(' و') : l.saved ? 'واحد انضرب ونجا' : 'ما حدا مات') : l.out ? `طلع ${esc(name(l.out))}${l.pulled ? ` وسحب ${esc(name(l.pulled))}` : ''}` : l.tie ? 'تعادل، ما حدا طلع' : 'ما حدا طلع'}</em></li>`).join('')}</ul>`;
}

function dock() {
  if (!S) return;
  if (L) return set($('dock'), localDock());
  const { me, settings } = S;
  let h = '';
  if (settings.voice) h += voice.on
    ? `<button data-do="mute" class="${voice.muted ? '' : 'live'}">${voice.muted ? IC.off : IC.mic}<span>${voice.muted ? 'مكتوم' : 'المايك'}</span></button><button data-do="hang">${IC.phone}<span>سكّر الصوت</span></button>`
    : `<button data-do="call">${IC.mic}<span>ادخل الصوت</span></button>`;
  if (me.role && S.phase !== 'ended') h += `<button data-do="role">${IC.card}<span>دوري</span></button>`;
  h += `<button data-do="guide">${IC.book}<span>الدليل</span></button>`;
  h += `<button data-do="chat" class="chatBtn">${IC.chat}<span>الشات</span>${unread ? `<b>${unread > 9 ? '9+' : unread}</b>` : ''}</button>`;
  set($('dock'), h);
}

// ---------- الشات ----------
const wide = matchMedia('(min-width: 900px)');
const chatVisible = () => wide.matches || document.body.classList.contains('chatOpen');
function paintChat() {
  const box = $('msgs');
  const stick = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  set(box, msgs.length ? msgs.map((m) => (m.sys ? `<li class="sys">${esc(m.text)}</li>` : `<li class="${m.ch} ${m.from === session?.id ? 'mine' : ''}"><b>${esc(m.name)}</b>${esc(m.text)}</li>`)).join('') : '<li class="sys">لسا ما حدا حكى إشي.</li>');
  if (stick) box.scrollTop = box.scrollHeight;
}
$('say').onsubmit = (e) => {
  e.preventDefault();
  if ($('text').value.trim()) { send({ t: 'chat', text: $('text').value }); $('text').value = ''; }
};

// ---------- الأزرار ----------
const doIt = {
  sound() { sfx.toggle(); paintSound(); },
  pick(b) { if (L?.picks) { const id = b.dataset.id; sfx.play('tap'); if (!L.picks.delete(id)) L.picks.add(id); return render(); } if (S.phase !== 'night') sfx.play('tap'); sel = sel === b.dataset.id ? null : b.dataset.id; render(); },
  unpick() { sel = null; render(); },
  kick() { send({ t: 'kick', id: sel }); sel = null; },
  start() { sfx.play('ok'); send({ t: 'start' }); },
  next: () => send({ t: 'next' }),
  reset: () => send({ t: 'reset' }),
  ready: () => send({ t: 'ready' }),
  act: () => send({ t: 'act', id: sel }),
  skip() { sel = null; send({ t: 'act', id: null }); render(); },
  vote() { sfx.play('ok'); send({ t: 'vote', id: sel }); },
  done: () => send({ t: 'done' }),
  crown() { dialog(`<h3>بدك تكشف حالك؟</h3><p>الكل رح يعرف إنك زعيم الصالحين، وصوتك بصير بثلاثة. ما بتقدر ترجع بكلامك.</p>${btn('crownYes', 'اكشف حالي', 'main')}${btn('close', 'مش هلأ')}`); },
  crownYes() { send({ t: 'crown' }); $('dlg').close(); },
  pull() { sfx.play('ok'); send({ t: 'pull', id: sel }); },
  nopull: () => send({ t: 'pull', id: null }),
  novote() { sel = null; send({ t: 'vote', id: null }); render(); },
  async share() {
    const url = `${location.origin}/?r=${S.code}`;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ title: 'مافيا فلسطين', text: `تعال العب مافيا معنا. كود الغرفة ${S.code}`, url }).catch(() => {});
    try { await navigator.clipboard.writeText(url); toast('انتسخ الرابط.'); } catch { toast(url); }
  },
  chat() { document.body.classList.toggle('chatOpen'); unread = 0; dock(); $('msgs').scrollTop = 1e9; if (wide.matches) $('text').focus(); },
  role() { dialog(card() + btn('close', 'سكّر')); },
  close: () => $('dlg').close(),
  guide() { dialog(guideHtml()); $('dlg').scrollTop = 0; },
  shop() { dialog(shopHtml()); $('dlg').scrollTop = 0; },
  looks() {
    const taken = new Set(S.players.filter((p) => p.id !== S.me.id).map((p) => p.look));
    dialog(`<h3>اختار شخصيتك</h3>${lookGrid(P(S.me.id).look, taken, 'look')}${btn('close', 'سكّر')}`);
  },
  look(b) { const n = Number(b.dataset.n); disk.set('look', n); send({ t: 'look', n }); $('dlg').close(); },
  fig(b) { disk.set('fig', b.dataset.fig); send({ t: 'fig', id: b.dataset.fig }); },
  async copyPay() { try { await navigator.clipboard.writeText(shop.payTo); toast('انتسخ الرقم.'); } catch { toast(shop.payTo); } },
  exit() { if (L) return localExit(); dialog(`<h3>بدك تطلع من الغرفة؟</h3><p>${S.phase === 'lobby' || S.phase === 'ended' || S.me.role === 'narrator' || !S.me.alive ? 'بتقدر ترجع بالكود لما تكون الغرفة بالانتظار.' : 'إذا طلعت هلأ، شخصيتك بتموت وما بتقدر ترجع لهالجولة.'}</p>${btn('leave', 'اطلع', 'red')}${btn('close', 'ضل')}`); },
  leave() { send({ t: 'leave' }); },
  async call() { try { await voice.join(); dock(); } catch (e) { toast(e.message); } },
  mute() { voice.mute(!voice.muted); dock(); },
  hang() { voice.leave(); dock(); },
};
function dialog(html) { const d = $('dlg'); d._h = null; set(d, html); d.showModal(); }
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]');
  if (b && !b.disabled) doIt[b.dataset.do]?.(b);
  else if (e.target === $('dlg')) $('dlg').close();
});
$('extra').addEventListener('change', (e) => {
  const x = e.target;
  if (x.id === 'speak') { speak = x.checked; disk.set('speak', speak); if (speak) sfx.talk(['day']); else sfx.hush(); return; }
  const k = x.dataset.set;
  if (!k) return;
  const v = x.type === 'checkbox' ? x.checked : k === 'judge' ? x.value || null : k === 'theme' || k === 'style' ? x.value : Number(x.value);
  send({ t: 'settings', s: k.startsWith('role.') ? { roles: { [k.slice(5)]: v } } : k.startsWith('kind.') ? { kinds: { [k.slice(5)]: v } } : { [k]: v } });
});

// البطاقة بتنكشف طول ما إصبعك عليها
const hold = (v) => (e) => { const c = v ? e.target.closest?.('[data-hold]') : null; if (v && !c) return; document.querySelectorAll('[data-hold]').forEach((x) => { if (x.classList.contains('open') !== (x === c)) { x.classList.toggle('open', x === c); sfx.play('flip'); } }); };
document.addEventListener('pointerdown', hold(true));
for (const ev of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(ev, hold(false));
document.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') hold(true)(e); });
document.addEventListener('keyup', hold(false));
document.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-hold]')) e.preventDefault(); });

// ---------- المعلّق ----------
// بنادي على كل الأدوار اللي باللعبة، حتى لو صاحب الدور مات، عشان ما ينكشف إشي
const hasSilencer = () => Engine.mafiaKinds(Engine.composition(S.players.filter((p) => p.role !== 'narrator').length, S.settings).mafia, S.settings).includes('silencer');
// بالفاصل: إعلان الليل أو تنييم اللي خلص دوره. وبعده منصحّي اللي عليه الدور
const nightClips = (rest, prev, k) => (rest
  ? [prev ? `${prev === 'silencer' ? 'mafia' : prev}_s` : S.round > 1 ? 'night2' : 'night']
  : k === 'mafia' ? ['mafia', 'sheikh', ...(!L && hasSilencer() ? ['silencer'] : [])] : [k]);
function announce() {
  const later = S.phase === 'night' && S.step && !(S.step.rest && S.step.i === 0);
  if (later) sfx.play('flip'); else sfx.phase(S);
  const r = S.report;
  const list = {
    reveal: ['reveal'], night: S.step ? nightClips(S.step.rest, S.step.prev, S.step.k) : [S.round > 1 ? 'night2' : 'night'], day: ['day'], talk: S.turn.i === 1 ? ['talk'] : null, defend: ['defend'], vote: [S.final ? 'final' : 'vote'], pull: ['son'],
    dawn: r && [(r.deaths?.length ? 'dead' : 'safe') + (S.round % 2 ? '' : '2'), S.silenced && 'mute'],
    verdict: r && [r.pulled ? 'pulled' : r.out ? 'out' : 'none'],
    ended: [S.winner === 'mafia' ? 'mafiawin' : 'town'],
  }[S.phase];
  if (speak && list) sfx.talk(list.filter(Boolean), later ? 250 : S.phase === 'night' ? 1800 : 1200); else sfx.hush();
  if (navigator.vibrate && ['dawn', 'vote'].includes(S.phase)) navigator.vibrate(80);
}

let lastSec = 0;
let toastT;
function toast(t) { $('toast').textContent = t; $('toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('show'), 4000); }
setInterval(() => {
  const c = $('clock');
  if (!S || until === null) { c.textContent = ''; return; }
  const s = Math.max(0, Math.ceil((until - performance.now()) / 1000));
  if (s !== lastSec && s > 0 && s <= 5 && ['day', 'vote', 'night', 'talk', 'defend'].includes(S.phase)) sfx.play('tick');
  lastSec = s;
  c.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  c.classList.toggle('hurry', s <= 10);
}, 200);

const paintSound = () => { $('snd').innerHTML = sfx.on ? IC.loud : IC.hush; $('snd').setAttribute('aria-pressed', sfx.on); };

document.querySelector('#bar .ico').innerHTML = IC.exit;
document.querySelector('.chatTop .ico').innerHTML = IC.x;
session = tab.get('session');
const old = !session && disk.get('session');
const wanted = $('code').value;
if (session && wanted && wanted !== session.code) session = null;
if (old && (!wanted || wanted === old.code)) {
  $('back').hidden = false;
  $('back').textContent = `ارجع لغرفتك ${old.code}`;
  $('back').onclick = () => { session = old; send({ t: 'resume', ...old }); $('back').hidden = true; };
}
connect();
document.querySelectorAll('[data-look]').forEach((w) => { w.innerHTML = people.look(Number(w.dataset.look)); });
