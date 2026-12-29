'use strict';
(() => {
// محرك اللعبة: كل القواعد هون، والسيرفر هو الحكم. المتصفح ما بوصله إلا اللي مسموح للاعب يعرفه.
// عشوائية آمنة بتشتغل على السيرفر وبالمتصفح
const rnd = globalThis.crypto;
function randomInt(a, b) {
  const lo = b === undefined ? 0 : a;
  const n = (b === undefined ? a : b) - lo;
  const max = Math.floor(2 ** 32 / n) * n;
  const u = new Uint32Array(1);
  do rnd.getRandomValues(u); while (u[0] >= max);
  return lo + (u[0] % n);
}
const newToken = () => [...rnd.getRandomValues(new Uint8Array(18))].map((x) => x.toString(16).padStart(2, '0')).join('');

const MIN_PLAYERS = 4;
const MAX_PLAYERS = 24;
const EXTRA_ROLES = ['neighbor', 'mukhtar', 'stubborn']; // إضافات مدفوعة، بتشتغل لما يكون صاحب الغرفة مفعّل الباقة
const THEMES = ['stone', 'yafa', 'nablus', 'ramadan'];
const FIGURES = ['kufiya', 'thobe', 'elder', 'cat', 'chef'];
const SPECIALS = ['doctor', 'detective', ...EXTRA_ROLES, 'chief', 'son', 'sniper', 'guard', 'traitor', 'nurse', 'twin']; // حسب الأولوية لما يكون العدد قليل
// التوزيع التلقائي: كل دور من كم لاعب بيدخل
const FROM = { doctor: 4, detective: 4, son: 6, chief: 7, sniper: 8, guard: 10, nurse: 13, traitor: 15, twin: 16 };
const SEATS = (r) => (r === 'twin' ? 2 : 1);
const LOBBY_DROP_MS = 45_000;       // لاعب فصل وهو بغرفة الانتظار
const GAME_DROP_MS = 5 * 60_000;    // لاعب فصل بنص اللعبة
const HOST_DROP_MS = 60_000;        // صاحب الغرفة أو الحكم فصل
const BOT_NAMES = ['أبو العبد', 'أم خليل', 'سمسم', 'أبو صطيف', 'زعتر', 'أم فادي', 'فلفل', 'أبو شنب', 'ست الحسن', 'كركم', 'أبو زريق', 'نعنع', 'أم السعد', 'بندق', 'حلاوة', 'سماق', 'كعك', 'زبيب', 'ملبس', 'أم رزق', 'أبو ليل', 'قرفة', 'بابونج', 'أبو علي'];

// شكل مبدئي حسب الاسم، واللاعب بقدر يغيّره: 0-7 و16-19 شباب، والباقي بنات
const LOOKS = 24;
const HE = /^(حمزة|حمزه|أسامة|اسامة|أسامه|طلحة|عبيدة|قتيبة|عروة|معاوية|خليفة|حذيفة|رضا|زكريا|موسى|عيسى|مصطفى|يحيى)$/;
const SHE = /^(أم|ام|ست|خالتو|عمتو|تيتا)(\s|$)|^(مريم|زينب|هند|سعاد|نور|شهد|رهف|ريم|رنيم|مرام|أحلام|احلام|ابتسام|وعد|جنان|حنين|ياسمين|نرمين|شيرين|سوسن|سجود|تسنيم|ريماس|لين|ميس|هديل|أسيل|اسيل|رغد)$|(ة|ه|ا|اء|ى)$/;
const SHE_LOOK = (i) => (i >= 8 && i < 16) || i >= 20;
function guessLook(name, used) {
  const she = !HE.test(name) && !/^(أبو|ابو|عبد)/.test(name) && SHE.test(name);
  const free = Array.from({ length: LOOKS }, (_, i) => i).filter((i) => !used.has(i));
  const mine = free.filter((i) => SHE_LOOK(i) === she);
  return mine.length ? pick(mine) : free.length ? pick(free) : randomInt(LOOKS);
}

const pick = (a) => a[randomInt(a.length)];
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const MAX_MAFIA = 3;
const autoMafia = (n) => (n >= 12 ? 3 : n >= 7 ? 2 : 1);

function composition(n, s) {
  const cap = Math.max(1, Math.ceil(n / 2) - 1);
  const mafia = Math.min((!s.byCount && s.mafia) || autoMafia(n), cap, MAX_MAFIA);
  let room = Math.max(0, n - mafia - 1); // دايماً في مواطن واحد عالأقل
  const c = { mafia };
  for (const r of SPECIALS) {
    const want = s.byCount && FROM[r] ? n >= FROM[r] : s.roles[r];
    if (want && room >= SEATS(r)) { c[r] = SEATS(r); room -= SEATS(r); }
  }
  c.citizen = Math.max(0, n - Object.values(c).reduce((a, b) => a + b, 0));
  return c;
}

// أول واحد شيخ، والثاني تسكيت، والباقي إكسترا
function mafiaKinds(count, s) {
  const out = ['sheikh'];
  if ((s.byCount || s.kinds?.silencer) && count >= 2) out.push('silencer');
  while (out.length < count) out.push('extra');
  return out;
}

const clampInt = (v, lo, hi, d) => (Number.isInteger(v) ? Math.min(hi, Math.max(lo, v)) : d);

class Room {
  constructor(code, { onUpdate = () => {}, onChat = () => {} } = {}) {
    this.code = code;
    this.onUpdate = onUpdate;
    this.onChat = onChat;
    this.players = new Map();
    this.hostId = null;
    this.settings = {
      judge: null, chat: true, voice: true, reveal: true, ghost: true, mafia: 0,
      roles: { doctor: true, detective: true, sniper: true, chief: true, son: true, guard: false, traitor: false, nurse: false, twin: false, neighbor: false, mukhtar: false, stubborn: false },
      byCount: true, // توزيع الأدوار حسب العدد
      kinds: { silencer: true },
      theme: 'stone',
      style: 'free', // free: نقاش مفتوح، classic: كلام بالدور ودفاع وتصويت ثاني
      wake: 20, gap: 5, day: 120, // wake: وقت كل دور بالليل، gap: الفاصل بين الأدوار
      vote: 45, turn: 60,
    };
    this.phase = 'lobby';
    this.phaseId = 0;
    this.auto = true;
    this.round = 0;
    this.deadline = null;
    this.timer = null;
    this.actions = new Map();
    this.votes = new Map();
    this.killPick = undefined; // undefined: لسا ما اختار، null: تخطّى
    this.hushPick = undefined;
    this.steps = null;         // أدوار الليل ورا بعض
    this.step = 0;
    this.silenced = null;      // مين ساكت بالنهار
    this.ready = new Set();
    this.speaker = null;   // مين بحكي هلأ (الكلاسيكية)
    this.queue = [];
    this.turn = { i: 0, n: 0 };
    this.accused = [];
    this.final = false;
    this.puller = null;
    this.revealed = null;  // زعيم الصالحين بعد ما يكشف حاله
    this.report = null;
    this.winner = null;
    this.log = [];
    this.nextId = 1;
    this.botTimers = new Set();
    this.speed = 1; // للاختبارات
    this.local = false; // جوال واحد: بدون مؤقتات، والمراحل بتتنقل بالأزرار
  }

  // ---------- اللاعبين ----------
  add(name, bot = false) {
    if (this.phase !== 'lobby') return { error: 'اللعبة بلشت. استنى لتخلص الجولة وبعدين فوت.' };
    if (this.players.size >= MAX_PLAYERS + 1) return { error: 'الغرفة مليانة.' };
    name = cleanName(name);
    if (!name) return { error: 'اكتب اسمك أول.' };
    if ([...this.players.values()].some((p) => p.name === name)) return { error: 'هالاسم مأخوذ بالغرفة. اختار اسم ثاني.' };
    const p = {
      id: 'p' + this.nextId++, token: newToken(), name, bot,
      connected: true, alive: true, left: false, role: null, voice: 0,
      bullet: false, lastSaved: null, notes: [], dropTimer: null, sub: null, lastHush: null, shield: false, plus: 0, fig: null,
      look: guessLook(name, new Set([...this.players.values()].map((x) => x.look))),
    };
    this.players.set(p.id, p);
    if (!this.hostId && !bot) this.hostId = p.id;
    if (!bot) this.sys(`${name} دخل الغرفة`);
    return { player: p };
  }

  addBot() {
    const used = new Set([...this.players.values()].map((p) => p.name));
    const name = shuffle(BOT_NAMES.slice()).find((n) => !used.has(n));
    return name ? this.add(name, true) : { error: 'ما ضل أسماء.' };
  }

  setConnected(p, on) {
    p.connected = on;
    clearTimeout(p.dropTimer);
    if (on && !this.hostId && !p.bot) this.hostId = p.id;
    if (!on) {
      p.voice = 0;
      const inLobby = this.phase === 'lobby';
      const wait = inLobby ? LOBBY_DROP_MS : p.id === this.hostId || p.role === 'narrator' ? HOST_DROP_MS : GAME_DROP_MS;
      p.dropTimer = setTimeout(() => this.dropped(p), wait);
      p.dropTimer.unref?.();
      this.maybeFinish();
    }
    this.onUpdate();
  }

  dropped(p) {
    if (p.connected || p.left) return;
    const judging = p.role === 'narrator' && !this.auto;
    if (this.phase !== 'lobby' && (p.id === this.hostId || judging)) {
      if (p.id === this.hostId) this.passHost(p);
      if (p.role === 'narrator') this.narratorGone();
      p.dropTimer = setTimeout(() => this.dropped(p), GAME_DROP_MS);
      p.dropTimer.unref?.();
      return this.onUpdate();
    }
    this.leave(p);
  }

  leave(p) {
    if (p.left) return;
    clearTimeout(p.dropTimer);
    p.connected = false;
    p.voice = 0;
    p.left = true;
    if (this.phase === 'lobby') this.players.delete(p.id);
    if (this.settings.judge === p.id) this.settings.judge = null;
    if (!p.bot) this.sys(`${p.name} طلع من الغرفة`);
    if (this.hostId === p.id) this.passHost(p);
    if (this.playing()) {
      if (p.role === 'narrator') this.narratorGone();
      else if (p.alive) {
        p.alive = false;
        this.actions.delete(p.id);
        this.votes.delete(p.id);
        for (const [k, v] of this.votes) if (v === p.id) this.votes.delete(k);
        for (const [k, v] of this.actions) if (v === p.id) this.actions.delete(k);
        if (this.killPick === p.id) this.killPick = undefined;
        const w = this.checkWin();
        if (w && !this.winner && !this.puller) this.end(w);
        else if (this.speaker === p.id) this.next();
        else this.maybeFinish();
      }
    }
    this.onUpdate();
  }

  passHost(from) {
    const next = [...this.players.values()].find((x) => x !== from && !x.bot && !x.left && x.connected);
    if (!next && this.players.has(from.id) && !from.left) return;
    this.hostId = next ? next.id : null;
    this.trim();
    if (next) this.sys(`${next.name} صار صاحب الغرفة`);
  }

  narratorGone() {
    if (this.auto) return;
    this.auto = true;
    this.sys('الحكم غاب، والموقع بكمّل إدارة اللعبة');
    if (this.playing()) this.arm(this.duration(this.phase));
  }

  // ---------- الباقة المدفوعة ----------
  setPlus(p, until) {
    p.plus = until;
    if (!this.hasPlus(p)) p.fig = null;
    this.trim();
    this.onUpdate();
  }

  hasPlus(p) { return !!p && p.plus > Date.now(); }

  setLook(p, n) {
    if (this.playing() || !Number.isInteger(n) || n < 0 || n >= LOOKS) return;
    if ([...this.players.values()].some((x) => x !== p && x.look === n)) return;
    p.look = n;
    p.fig = null;
    this.onUpdate();
  }

  setFigure(p, fig) {
    if (this.playing()) return;
    p.fig = this.hasPlus(p) && FIGURES.includes(fig) ? fig : null;
    this.onUpdate();
  }

  // إضافات الغرفة تابعة لباقة صاحبها. ما بنشيل إشي بنص لعبة شغالة
  trim() {
    if (this.phase !== 'lobby' || this.hasPlus(this.players.get(this.hostId))) return;
    for (const r of EXTRA_ROLES) this.settings.roles[r] = false;
    this.settings.theme = 'stone';
  }

  playing() { return this.phase !== 'lobby' && this.phase !== 'ended'; }
  seats() { return [...this.players.values()].filter((p) => p.role !== 'narrator'); }
  alive() { return this.seats().filter((p) => p.alive); }
  narrator() { return [...this.players.values()].find((p) => p.role === 'narrator'); }

  // ---------- الإعدادات ----------
  configure(p, s) {
    if (p.id !== this.hostId || this.phase !== 'lobby' || !s || typeof s !== 'object') return;
    const c = this.settings;
    // الحكم: null يعني الموقع لحاله، وإلا أي لاعب حقيقي بالغرفة
    if (s.judge === null) c.judge = null;
    else if (typeof s.judge === 'string' && this.players.has(s.judge) && !this.players.get(s.judge).bot) c.judge = s.judge;
    for (const k of ['chat', 'voice', 'reveal', 'ghost', 'byCount']) if (typeof s[k] === 'boolean') c[k] = s[k];
    if (s.roles && typeof s.roles === 'object') for (const r of SPECIALS) if (typeof s.roles[r] === 'boolean') c.roles[r] = s.roles[r];
    if (THEMES.includes(s.theme)) c.theme = s.theme;
    this.trim();
    if (s.kinds && typeof s.kinds === 'object') if (typeof s.kinds.silencer === 'boolean') c.kinds.silencer = s.kinds.silencer;
    c.mafia = clampInt(s.mafia, 0, MAX_MAFIA, c.mafia);
    c.wake = clampInt(s.wake, 15, 60, c.wake);
    c.gap = clampInt(s.gap, 5, 30, c.gap);
    c.day = clampInt(s.day, 30, 600, c.day);
    c.vote = clampInt(s.vote, 15, 120, c.vote);
    c.turn = clampInt(s.turn, 15, 180, c.turn);
    if (s.style === 'free' || s.style === 'classic') c.style = s.style;
    if (!c.voice) for (const x of this.players.values()) x.voice = 0;
    this.onUpdate();
  }

  // ---------- سير اللعبة ----------
  start(p) {
    if (p.id !== this.hostId || this.phase !== 'lobby') return;
    this.trim();
    const judge = this.players.get(this.settings.judge);
    const manual = !!judge;
    const list = [...this.players.values()].filter((x) => x !== judge);
    if (list.length < MIN_PLAYERS) return { error: `بدكم ${MIN_PLAYERS} لاعبين عالأقل${manual ? ' غير الحكم' : ''}.` };
    if (list.length > MAX_PLAYERS) return { error: `أكثر عدد ${MAX_PLAYERS} لاعب.` };
    const deck = [];
    for (const [r, k] of Object.entries(composition(list.length, this.settings))) for (let i = 0; i < k; i++) deck.push(r);
    shuffle(deck);
    list.forEach((x, i) => Object.assign(x, { role: deck[i], alive: true, bullet: deck[i] === 'sniper', shield: deck[i] === 'stubborn', sub: null, lastHush: null, lastSaved: null, notes: [] }));
    const gang = shuffle(list.filter((x) => x.role === 'mafia'));
    mafiaKinds(gang.length, this.settings).forEach((k, i) => { gang[i].sub = k; });
    if (manual) Object.assign(judge, { role: 'narrator', alive: false, sub: null, notes: [] });
    this.auto = !manual && !this.local;
    this.round = 0;
    this.winner = null;
    this.report = null;
    this.speaker = this.puller = this.revealed = null;
    this.accused = [];
    this.final = false;
    this.log = [];
    this.enter('reveal');
  }

  duration(phase) {
    const s = this.settings;
    return { reveal: 10, night: s.wake, dawn: 8, day: s.day, vote: s.vote, pull: 25, talk: s.turn, defend: 30, verdict: 8 }[phase] * 1000 * this.speed;
  }

  arm(ms) {
    clearTimeout(this.timer);
    this.deadline = Date.now() + ms;
    const id = this.phaseId;
    this.timer = setTimeout(() => { if (id === this.phaseId) this.next(); }, ms);
  }

  enter(phase) {
    this.phaseId++;
    clearTimeout(this.timer);
    for (const t of this.botTimers) clearTimeout(t);
    this.botTimers.clear();
    this.deadline = null;
    this.phase = phase;
    if (phase === 'night') { this.round++; this.actions.clear(); this.report = null; this.killPick = this.hushPick = undefined; this.silenced = null; }
    this.steps = phase === 'night' && !this.local ? this.nightSteps() : null;
    this.step = 0;
    this.resting = !!this.steps; // الليل ببلش بفاصل، والكل نايم
    this.stepAt = Date.now();
    if (phase === 'day') this.ready.clear();
    if (phase === 'vote') this.votes.clear();
    if (phase !== 'talk' && phase !== 'defend') this.speaker = null;
    if (phase === 'night') { this.accused = []; this.final = false; this.puller = null; }
    if (phase !== 'ended' && phase !== 'lobby') {
      if (this.auto) {
        let d = this.steps ? this.stepMs() : this.duration(phase);
        if (phase === 'day' && !this.alive().some((p) => !p.bot)) d = 4000 * this.speed;
        this.arm(d);
      } else if (this.steps) this.arm(this.stepMs());
      else if (this.speaker) this.arm(this.duration(phase)); // وقت الكلام محسوب حتى مع حكم
      this.scheduleBots();
    }
    this.onUpdate();
  }

  next() {
    switch (this.phase) {
      case 'reveal': return this.enter('night');
      case 'night': return this.steps && !(this.resting && this.step >= this.steps.length) ? this.nextStep() : this.resolveNight();
      case 'dawn': return this.puller ? this.enter('pull') : this.winner ? this.end(this.winner) : this.startDay();
      case 'talk': case 'defend': return this.nextSpeaker(this.phase);
      case 'day': return this.enter('vote');
      case 'vote': return this.resolveVote();
      case 'pull': return this.finishPull(null);
      case 'verdict': return this.winner ? this.end(this.winner) : this.report.night ? this.startDay() : this.enter('night');
    }
  }

  // ---------- الكلام بالدور (الكلاسيكية) ----------
  get classic() { return this.settings.style === 'classic'; }

  startDay() {
    if (!this.classic) return this.enter('day');
    this.accused = [];
    this.final = false;
    const seats = this.seats();
    // بنبلش من بعد المسكّت، وإذا ما في مسكّت بنبدّل البداية كل يوم
    const from = this.silenced ? seats.findIndex((p) => p.id === this.silenced) + 1 : this.round - 1;
    this.speak('talk', seats.map((_, i) => seats[(from + i) % seats.length]));
  }

  speak(phase, list) {
    this.queue = list.filter((p) => p.alive && !p.bot && p.id !== this.silenced).map((p) => p.id);
    this.turn = { i: 0, n: this.queue.length };
    this.nextSpeaker(phase);
  }

  nextSpeaker(phase) {
    let p;
    do p = this.players.get(this.queue.shift()); while (this.queue.length && !(p?.alive && p.connected));
    if (p?.alive && p.connected) {
      this.speaker = p.id;
      this.turn.i++;
      return this.enter(phase);
    }
    this.speaker = null;
    if (phase === 'defend') this.final = true;
    this.enter('vote');
  }

  doneTalking(p) { if (this.speaker && this.speaker === p.id) this.next(); }

  startDefence(ids) {
    this.accused = ids;
    this.speak('defend', ids.map((id) => this.players.get(id)));
  }

  // زعيم الصالحين بكشف حاله، ومن بعدها صوته بثلاثة
  crown(p) {
    if (!this.classic || this.revealed || p.role !== 'chief' || !p.alive || !['talk', 'defend', 'vote'].includes(this.phase)) return;
    this.revealed = p.id;
    this.sys(`${p.name} كشف حاله: زعيم الصالحين`);
    this.onUpdate();
  }

  hostNext(p) {
    if (p.role === 'narrator' && !this.auto && this.playing()) this.next();
  }

  end(winner) {
    this.winner = winner;
    this.enter('ended');
  }

  reset(p) {
    if (p.id !== this.hostId || this.phase === 'lobby') return;
    for (const x of [...this.players.values()]) {
      if (x.left) { this.players.delete(x.id); continue; }
      Object.assign(x, { role: null, alive: true, bullet: false, shield: false, sub: null, lastHush: null, lastSaved: null, notes: [] });
      if (!x.connected) this.setConnected(x, false);
    }
    this.winner = null;
    this.report = null;
    this.auto = true;
    this.round = 0;
    this.enter('lobby');
    this.trim();
  }

  // ---------- الليل ----------
  nightSteps() {
    const has = (f) => this.seats().some(f);
    return ['mafia', ...['doctor', 'guard', 'detective', 'sniper', 'neighbor'].map((r) => has((p) => p.role === r || (r === 'doctor' && p.role === 'nurse')) && r)].filter(Boolean);
  }

  // القتل على الشيخ. إذا مات أو مش موجود، بستلم مافيا عادي، وآخر إشي مافيا التسكيت
  killer() {
    const rank = (p) => (p.connected ? 0 : 10) + (p.sub === 'sheikh' ? 0 : p.sub === 'silencer' ? 2 : 1);
    return this.alive().filter((p) => p.role === 'mafia').sort((a, b) => rank(a) - rank(b))[0];
  }

  // الممرضة بتستلم بعد ما يموت الطبيب
  healer() { return this.alive().find((p) => p.role === 'doctor') || this.alive().find((p) => p.role === 'nurse'); }

  // مين عليه يختار بهالدور. إذا مات صاحب الدور منستنى عالفاضي عشان ما ينكشف
  actor() {
    const k = this.steps?.[this.step];
    if (!k || this.resting) return null;
    const p = k === 'mafia' ? this.killer() : k === 'doctor' ? this.healer() : this.alive().find((x) => x.role === k && (k !== 'sniper' || x.bullet));
    return p?.connected ? p : null;
  }

  isAwake(p) {
    if (this.phase !== 'night' || !p.alive) return false;
    if (!this.steps) return true;
    if (this.resting) return false;
    return this.steps[this.step] === 'mafia' ? p.role === 'mafia' : this.actor() === p;
  }

  stepMs() {
    // أول فاصل أطول شوي، عشان المعلّق يلحق يعلن الليل
    if (this.resting) return Math.max(this.settings.gap, this.step === 0 ? 8 : 0) * 1000 * this.speed;
    const k = this.steps[this.step];
    return (this.actor() ? (this.settings.wake + (k === 'mafia' ? 10 : 0)) * 1000 : (k === 'mafia' ? 11000 : 6500) + randomInt(4000)) * this.speed;
  }

  // دور، فاصل، دور، فاصل...
  nextStep() {
    if (!this.resting) this.step++;
    this.resting = !this.resting;
    this.phaseId++;
    this.stepAt = Date.now();
    clearTimeout(this.timer);
    this.deadline = null;
    for (const t of this.botTimers) clearTimeout(t);
    this.botTimers.clear();
    if (this.auto || this.resting) this.arm(this.stepMs()); // الفاصل بيخلص لحاله حتى مع حكم
    this.scheduleBots();
    this.onUpdate();
  }

  // شو المطلوب من اللاعب هلأ. idle: على جوال واحد بس، عشان الكل يمسك الجوال نفس الوقت
  taskOf(p) {
    if (this.phase !== 'night' || !p.alive || !p.role || p.role === 'narrator') return null;
    if (this.steps && this.resting) return null;
    const now = (k) => !this.steps || this.steps[this.step] === k;
    const rest = this.steps ? null : 'idle';
    if (p.role === 'mafia') {
      if (!now('mafia')) return null;
      const both = p.sub === 'silencer' && this.killPick !== undefined; // إذا ضل لحاله: بيقتل وبعدها بيسكّت
      if (this.killer() === p && !both) return 'kill';
      return p.sub === 'silencer' ? 'hush' : rest;
    }
    if (p.role === 'sniper' && !p.bullet) return rest;
    if (p.role === 'nurse') return this.healer() === p && now('doctor') ? 'doctor' : rest;
    if (['doctor', 'guard', 'detective', 'sniper', 'neighbor'].includes(p.role)) return now(p.role) ? p.role : null;
    return rest;
  }

  pickOf(p, task) { return task === 'kill' ? this.killPick : task === 'hush' ? this.hushPick : this.actions.get(p.id); }

  canAct(p, target) {
    const task = this.taskOf(p);
    if (!task) return false;
    if (target === null) return true;
    const t = this.players.get(target);
    if (!t || !t.alive || t.role === 'narrator') return false;
    if (task === 'doctor') return t.id !== p.lastSaved;
    if (task === 'guard') return t !== p && t.id !== p.lastSaved;
    if (task === 'hush') return t.role !== 'mafia' && t.id !== p.lastHush;
    if (task === 'kill') return t.role !== 'mafia';
    return t !== p;
  }

  act(p, target) {
    if (!this.canAct(p, target)) return;
    const task = this.taskOf(p);
    if (task === 'detective' && this.actions.get(p.id)) return; // التحقيق نهائي
    if (task === 'kill') this.killPick = target;
    else if (task === 'hush') this.hushPick = target;
    else this.actions.set(p.id, target);
    if (task === 'detective' && target) {
      p.notes.push({ round: this.round, id: target, mafia: this.players.get(target).role === 'mafia' });
    }
    this.maybeFinish();
    this.onUpdate();
  }

  // إذا الكل خلّص، ما في داعي نستنى المؤقت
  maybeFinish() {
    if (!this.auto) return;
    const waiting = this.alive().filter((p) => p.connected);
    let done = false;
    if (this.phase === 'night') {
      const a = this.steps && this.actor();
      if (!a) return;
      const task = this.taskOf(a);
      // بدور المافيا منستنى الشيخ والتسكيت سوا
      const waitFor = this.alive().filter((p) => p.connected && !['idle', null].includes(this.taskOf(p)));
      if (waitFor.some((p) => this.pickOf(p, this.taskOf(p)) === undefined)) return;
      // منخلي المعلّق يخلص جملته، والشايب يلحق يقرا الجواب
      const least = this.stepAt + (this.step === 0 ? 10800 : 6000) * this.speed - Date.now();
      const rest = Math.max((task === 'detective' ? 4500 : 2000) * this.speed, least);
      if (this.deadline - Date.now() > rest) this.arm(rest);
      return;
    } else if (this.phase === 'vote') {
      done = waiting.length > 0 && waiting.every((p) => this.votes.has(p.id));
    } else if (this.phase === 'day') {
      const { n, need } = this.readiness();
      done = need > 0 && n >= need;
    }
    const grace = 2500 * this.speed;
    if (done && this.deadline - Date.now() > grace) this.arm(grace);
  }

  resolveNight() {
    const get = (r) => this.alive().find((p) => p.role === r);
    const killer = this.killer();
    const husher = this.alive().find((p) => p.sub === 'silencer');
    if (husher) husher.lastHush = this.hushPick || null;
    const hits = new Set();
    if (this.killPick) hits.add(this.killPick);
    const sn = get('sniper');
    const shot = sn && sn.bullet && this.actions.get(sn.id);
    if (shot) { hits.add(shot); sn.bullet = false; }
    const doc = this.healer();
    const safe = (doc && this.actions.get(doc.id)) || null;
    if (doc) doc.lastSaved = safe;
    let saved = safe !== null && hits.delete(safe);
    // الحارس بموت مكان اللي بحرسه إذا المافيا هجمت عليه
    const gd = get('guard');
    const kept = (gd && this.actions.get(gd.id)) || null;
    if (gd) gd.lastSaved = kept;
    if (kept && kept === this.killPick && kept !== shot && hits.delete(kept)) {
      if (safe === gd.id) saved = true; else hits.add(gd.id);
    }
    for (const id of hits) {
      const v = this.players.get(id);
      if (v.shield) { v.shield = false; hits.delete(id); saved = true; } // العنيد بنجو أول مرة
    }
    // الجارة بتعرف الصبح إذا الشخص طلع من بيته
    const nb = get('neighbor');
    const seen = nb && this.players.get(this.actions.get(nb.id));
    if (seen) {
      const went = seen.role === 'mafia' ? (seen === killer && this.killPick) || (seen === husher && this.hushPick)
        : seen === sn ? shot : ['doctor', 'nurse', 'guard', 'detective'].includes(seen.role) && this.actions.get(seen.id) !== seen.id && this.actions.get(seen.id);
      nb.notes.push({ round: this.round, id: seen.id, out: !!went });
    }
    const deaths = [...hits].filter((id) => this.players.get(id)?.alive);
    for (const id of deaths) this.players.get(id).alive = false;
    this.silenced = husher && this.players.get(this.hushPick)?.alive ? this.hushPick : null;
    // الكلاسيكية: القناص بموت مع الصالح اللي قتله
    if (this.classic && shot && sn.alive && deaths.includes(shot) && !['mafia', 'traitor'].includes(this.players.get(shot).role)) { sn.alive = false; deaths.push(sn.id); }
    this.report = { type: 'night', deaths, saved };
    this.log.push({ round: this.round, type: 'night', deaths, saved });
    this.puller = (this.classic && this.alive().length && deaths.find((id) => this.players.get(id).role === 'son')) || null;
    this.winner = this.puller ? null : this.checkWin();
    this.enter('dawn');
  }

  // ---------- النهار ----------
  readiness() {
    const humans = this.alive().filter((p) => !p.bot && p.connected);
    return { n: humans.filter((p) => this.ready.has(p.id)).length, need: humans.length ? Math.floor(humans.length / 2) + 1 : 0 };
  }

  setReady(p) {
    if (this.phase !== 'day' || !p.alive) return;
    if (!this.ready.delete(p.id)) this.ready.add(p.id);
    this.maybeFinish();
    this.onUpdate();
  }

  vote(p, target) {
    if (this.phase !== 'vote' || !p.alive) return;
    if (target !== null) {
      const t = this.players.get(target);
      if (!t || !t.alive || t === p || (this.final && !this.accused.includes(target))) return;
    }
    this.votes.set(p.id, target);
    this.maybeFinish();
    this.onUpdate();
  }

  resolveVote() {
    const tally = new Map();
    const WEIGHT = { chief: 3, mukhtar: 2 };
    const heavy = []; // أصوات محسوبة بأكثر من واحد
    for (const [k, v] of this.votes) {
      const { role } = this.players.get(k);
      const w = role === 'chief' && this.classic && this.revealed !== k ? 1 : WEIGHT[role] || 1;
      if (w > 1) heavy.push(role);
      tally.set(v, (tally.get(v) || 0) + w);
    }
    let out = null;
    let tie = false;
    if (tally.size) {
      const top = Math.max(...tally.values());
      const lead = [...tally].filter(([, v]) => v === top).map(([k]) => k);
      const named = lead.filter(Boolean);
      if (this.classic && !this.final && named.length) return this.startDefence(named);
      if (lead.length === 1) out = lead[0]; else tie = true;
    }
    if (out) this.players.get(out).alive = false;
    this.report = { type: 'vote', out, tie, heavy };
    this.log.push({ round: this.round, type: 'vote', out, tie });
    // ولد الصالحين إذا طلع بقدر يسحب معه واحد، وبعدها بس بنحسب مين ربح
    if (out && this.players.get(out).role === 'son' && this.alive().length) { this.puller = out; return this.enter('pull'); }
    this.winner = this.checkWin();
    this.enter('verdict');
  }

  pull(p, target) {
    if (this.phase !== 'pull' || this.puller !== p.id) return;
    const t = target === null ? null : this.players.get(target);
    if (t === undefined || (t && (!t.alive || t.role === 'narrator'))) return;
    this.finishPull(t);
  }

  finishPull(t) {
    const atNight = this.report.type === 'night';
    if (atNight) this.report = { type: 'vote', night: true, out: this.puller, tie: false, heavy: [] };
    this.puller = null;
    if (t) {
      t.alive = false;
      this.report.pulled = t.id;
      this.log[this.log.length - 1].pulled = t.id;
    }
    this.winner = this.checkWin();
    if (atNight && !t) return this.winner ? this.end(this.winner) : this.startDay();
    this.enter('verdict');
  }

  checkWin() {
    const a = this.alive();
    const m = a.filter((p) => p.role === 'mafia').length;
    if (m === 0) return 'town';
    const bad = m + a.filter((p) => p.role === 'traitor').length; // الخائن محسوب مع المافيا
    return bad >= a.length - bad ? 'mafia' : null;
  }

  // ---------- لاعبين آليين (للاختبارات بس، مش موجودين باللعبة) ----------
  scheduleBots() {
    if (!['night', 'vote', 'pull'].includes(this.phase)) return;
    const id = this.phaseId;
    const movers = this.phase === 'pull' ? [this.players.get(this.puller)] : this.phase === 'night' ? (this.actor() ? this.alive().filter((p) => this.taskOf(p)) : []) : this.alive();
    for (const b of movers) {
      if (!b.bot) continue;
      const t = setTimeout(() => {
        this.botTimers.delete(t);
        if (id === this.phaseId && (b.alive || this.phase === 'pull')) this.botMove(b);
      }, (1500 + randomInt(5000)) * this.speed);
      this.botTimers.add(t);
    }
  }

  botMove(b) {
    const others = this.alive().filter((p) => p !== b);
    if (this.phase === 'pull') return this.pull(b, pick(others).id);
    if (this.phase === 'night') {
      if (b.role === 'sniper' && b.bullet && (this.round === 1 || randomInt(3))) return this.act(b, null);
      const opts = this.alive().filter((p) => this.canAct(b, p.id));
      const fresh = opts.filter((p) => !b.notes.some((n) => n.id === p.id));
      const was = this.taskOf(b);
      this.act(b, opts.length ? pick(fresh.length ? fresh : opts).id : null);
      if (this.phase === 'night' && was === 'kill' && this.taskOf(b) === 'hush') this.botMove(b);
      return;
    }
    if (this.final) {
      const c = this.accused.filter((id) => id !== b.id && this.players.get(id)?.alive && !(b.role === 'mafia' && this.players.get(id).role === 'mafia'));
      return this.vote(b, c.length ? pick(c) : null);
    }
    const known = b.role === 'detective' && b.notes.find((n) => n.mafia && this.players.get(n.id)?.alive);
    if (known) return this.vote(b, known.id);
    const ok = others.filter((p) => !(b.role === 'mafia' && p.role === 'mafia') && !b.notes.some((n) => n.id === p.id && n.mafia === false));
    const led = ok.filter((p) => [...this.votes.values()].includes(p.id));
    this.vote(b, !ok.length ? null : pick(led.length && randomInt(2) ? led : ok).id);
  }

  // ---------- الشات والصوت ----------
  channel(p) {
    if (p.left) return null;
    const open = this.settings.chat ? 'all' : null;
    if (!this.playing() || p.role === 'narrator') return open;
    if (!p.alive) return 'dead';
    if (p.id === this.silenced) return null;
    if (this.speaker) return p.id === this.speaker ? open : null; // بس صاحب الدور
    if (this.phase === 'night') return p.role === 'mafia' && this.isAwake(p) ? 'mafia' : null;
    return this.phase === 'reveal' ? null : open;
  }

  say(p, text) {
    const ch = this.channel(p);
    text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    if (!ch || !text) return;
    let to = null;
    if (ch !== 'all') {
      to = [...this.players.values()]
        .filter((x) => x.role === 'narrator' || (ch === 'mafia' ? x.role === 'mafia' && x.alive : !x.alive))
        .map((x) => x.id);
    }
    this.onChat({ from: p.id, name: p.name, text, ch, at: Date.now() }, to);
  }

  sys(text) { this.onChat({ sys: true, text, ch: 'all', at: Date.now() }, null); }

  setVoice(p, on) {
    if (on && !this.settings.voice) return;
    p.voice = on ? this.nextId++ : 0; // رقم جديد لكل مكالمة
    this.onUpdate();
  }

  // لمين مسموح صوت هاللاعب يوصل هلأ
  voiceTo(p) {
    if (!p.voice) return [];
    const others = [...this.players.values()].filter((x) => x !== p && x.voice);
    let ok = () => true;
    if (this.playing() && p.role !== 'narrator') {
      if (!p.alive) ok = (x) => !x.alive; // الحكم محسوب معهم
      else if (this.phase === 'night') ok = (x) => p.role === 'mafia' && this.isAwake(p) && (x.role === 'narrator' || (x.role === 'mafia' && x.alive));
      else if (this.phase === 'reveal' || p.id === this.silenced || (this.speaker && this.speaker !== p.id)) ok = () => false;
    }
    return others.filter(ok).map((x) => x.id);
  }

  // ---------- شو بشوف كل لاعب ----------
  view(me) {
    const over = this.phase === 'ended';
    // الميت بشوف كل الأدوار، إلا ولد الصالحين قبل ما يختار مين يسحب
    const pulling = this.puller === me.id;
    const ghost = this.settings.ghost && this.playing() && !!me.role && !me.alive && !pulling;
    const all = me.role === 'narrator' || over || ghost;
    const night = this.phase === 'night';
    const task = this.taskOf(me);
    const showVotes = this.phase === 'vote' || this.phase === 'verdict';
    const lobbyCount = this.players.size - (this.players.has(this.settings.judge) ? 1 : 0);
    return {
      t: 'state', code: this.code, phase: this.phase, phaseId: this.phaseId, round: this.round,
      left: this.deadline && !(this.steps && !this.isAwake(me) && me.role !== 'narrator') ? Math.max(0, this.deadline - Date.now()) : null,
      auto: this.auto, settings: this.settings, hostId: this.hostId,
      // الكل بعرف دور مين هلأ، بس الحكم لحاله بعرف إذا في حدا صاحي
      step: this.steps && { i: this.step, n: this.steps.length, k: this.steps[this.step] || null, rest: this.resting, prev: this.steps[this.step - 1] || null, live: me.role === 'narrator' ? !!this.actor() : undefined },
      killer: night && (me.role === 'narrator' || (me.role === 'mafia' && me.alive)) ? this.killer()?.id : null,
      kill: night && (me.role === 'narrator' || (me.role === 'mafia' && me.alive)) ? this.killPick ?? null : null,
      silenced: this.silenced, speaker: this.speaker, turn: this.turn, nextUp: this.speaker ? this.queue[0] || null : null,
      accused: this.accused, final: this.final, puller: this.phase === 'pull' ? this.puller : null, revealed: this.revealed,
      me: {
        id: me.id, role: me.role, sub: me.sub, lastHush: me.lastHush,
        task, done: !!task && this.pickOf(me, task) !== undefined, target: task ? this.pickOf(me, task) ?? null : null, alive: me.alive, bullet: me.bullet, shield: me.shield, plus: this.hasPlus(me) ? me.plus : 0, fig: me.fig, lastSaved: me.lastSaved, notes: me.notes,
        voted: this.votes.has(me.id) && this.phase === 'vote', ready: this.ready.has(me.id),
        voice: me.voice, voiceTo: this.voiceTo(me), channel: this.channel(me),
      },
      players: [...this.players.values()].map((p) => {
        const mate = me.role === 'mafia' && p.role === 'mafia';
        const seen = p === me || all || mate || (me.role === 'twin' && p.role === 'twin') || p.role === 'narrator' || (this.playing() && this.revealed === p.id) || (this.playing() && this.settings.reveal && !p.alive);
        const o = { id: p.id, name: p.name, bot: p.bot, on: p.connected, alive: p.alive, left: p.left, voice: p.voice, fig: p.fig, look: p.look, role: seen ? p.role : null, sub: seen ? p.sub : null };
        // الشباك المفتوح بالليل بشوفه صاحبه، وشركاؤه وهم صاحيين سوا، والحكم والأموات
        if (this.steps && this.isAwake(p) && (p === me || all || (mate && this.isAwake(me)))) o.awake = true;
        if (night && me.role === 'narrator' && this.actions.has(p.id)) { o.acted = true; o.target = this.actions.get(p.id); }
        if (showVotes && this.votes.has(p.id)) { o.voted = true; o.vote = this.votes.get(p.id); }
        return o;
      }),
      hush: night && (me.role === 'narrator' || (me.role === 'mafia' && this.isAwake(me))) ? this.hushPick : undefined, killed: night && me.role === 'narrator' ? this.killPick : undefined,
      report: this.report, winner: over ? this.winner : null, log: over ? this.log : null,
      comp: this.phase === 'lobby' ? composition(Math.max(MIN_PLAYERS, lobbyCount), this.settings) : null,
      kinds: this.phase === 'lobby' ? mafiaKinds(composition(Math.max(MIN_PLAYERS, lobbyCount), this.settings).mafia, this.settings) : null,
      count: lobbyCount, min: MIN_PLAYERS, readiness: this.phase === 'day' ? this.readiness() : null,
    };
  }

  destroy() {
    clearTimeout(this.timer);
    for (const t of this.botTimers) clearTimeout(t);
    for (const p of this.players.values()) clearTimeout(p.dropTimer);
    this.phaseId++;
  }
}

function cleanName(s) {
  return String(s || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

const Engine = { Room, FIGURES, mafiaKinds, composition, FROM, MIN_PLAYERS, MAX_PLAYERS, guessLook };
if (typeof module !== 'undefined') module.exports = Engine;
else globalThis.Engine = Engine;
})();
