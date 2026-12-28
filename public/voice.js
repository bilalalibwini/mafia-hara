'use strict';
// صوت مباشر بين اللاعبين (WebRTC). كل جهاز ببعت صوته بس للي السيرفر سمحله يسمعه.
class Voice {
  constructor({ send, box, onLevel, onNeedTap }) {
    Object.assign(this, { send, box, onLevel, onNeedTap });
    this.peers = new Map();
    this.on = false;
    this.muted = false;
    this.ice = [];
    this.sid = 0;
    this.meters = new Map();
  }

  async join() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('الصوت بشتغل بس على رابط https.');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) {
      throw new Error(e.name === 'NotAllowedError' ? 'المتصفح مانع المايك. اسمحله من إعدادات الموقع وجرب كمان مرة.' : 'ما لقينا مايك شغال على هالجهاز.');
    }
    this.track = this.stream.getAudioTracks()[0];
    this.on = true;
    this.muted = false;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.ctx.resume();
    this.meter('me', this.stream);
    this.loop = setInterval(() => this.levels(), 160);
    this.send({ t: 'voice', on: true });
  }

  leave(tell = true) {
    if (!this.on) return;
    this.on = false;
    clearInterval(this.loop);
    for (const id of [...this.peers.keys()]) this.drop(id);
    this.stream.getTracks().forEach((t) => t.stop());
    this.meters.clear();
    this.ctx.close();
    this.sid = 0;
    if (tell) this.send({ t: 'voice', on: false });
  }

  // انقطع الاتصال ورجع: منطلب مكالمة جديدة بنفس المايك
  rejoin() { if (this.on) { this.sid = 0; this.send({ t: 'voice', on: true }); } }

  mute(m) { this.muted = m; if (this.track) this.track.enabled = !m; }

  sync(state) {
    if (!this.on) return;
    const me = state.me;
    if (!me.voice) return;
    if (me.voice !== this.sid) { for (const id of [...this.peers.keys()]) this.drop(id); this.sid = me.voice; }
    this.meId = me.id;
    this.allowed = new Set(me.voiceTo);
    const live = new Map(state.players.filter((p) => p.voice && p.id !== me.id).map((p) => [p.id, p.voice]));
    for (const [id, x] of this.peers) if (live.get(id) !== x.sid) this.drop(id);
    for (const [id, sid] of live) if (!this.peers.has(id)) this.connect(id, sid);
    for (const [id, x] of this.peers) this.gate(id, x);
  }

  gate(id, x) {
    const want = this.allowed.has(id) ? this.track : null;
    if (x.sender && x.sender.track !== want) x.sender.replaceTrack(want).catch(() => {});
  }

  connect(id, sid) {
    const pc = new RTCPeerConnection({ iceServers: this.ice });
    const x = { pc, sid, sender: null, ice: [], chain: Promise.resolve(), offers: Number(this.meId.slice(1)) < Number(id.slice(1)) };
    this.peers.set(id, x);
    const out = (data) => this.send({ t: 'signal', to: id, toSid: sid, data });
    pc.onicecandidate = (e) => { if (e.candidate) out({ ice: e.candidate }); };
    pc.ontrack = (e) => {
      const s = new MediaStream([e.track]);
      const a = document.createElement('audio');
      a.autoplay = true;
      a.srcObject = s;
      this.box.append(a);
      a.play().catch(() => this.onNeedTap());
      x.audio = a;
      this.meter(id, s);
    };
    const offer = async (restart) => {
      await pc.setLocalDescription(await pc.createOffer({ iceRestart: restart }));
      out({ sdp: pc.localDescription });
    };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && x.offers) offer(true).catch(() => {}); };
    if (x.offers) {
      x.sender = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender;
      offer(false).catch(() => {});
    }
  }

  signal(m) {
    const x = this.peers.get(m.from);
    if (!this.on || !x || x.sid !== m.sid || m.toSid !== this.sid) return;
    x.chain = x.chain.then(() => this.handle(m, x)).catch(() => {});
  }

  async handle({ from, data }, x) {
    if (!data) return;
    if (data.sdp) {
      await x.pc.setRemoteDescription(data.sdp);
      for (const c of x.ice.splice(0)) await x.pc.addIceCandidate(c);
      if (data.sdp.type === 'offer') {
        const tr = x.pc.getTransceivers()[0];
        tr.direction = 'sendrecv';
        x.sender = tr.sender;
        this.gate(from, x);
        await x.pc.setLocalDescription(await x.pc.createAnswer());
        this.send({ t: 'signal', to: from, toSid: x.sid, data: { sdp: x.pc.localDescription } });
      }
    } else if (data.ice) {
      if (x.pc.remoteDescription) await x.pc.addIceCandidate(data.ice); else x.ice.push(data.ice);
    }
  }

  drop(id) {
    const x = this.peers.get(id);
    if (!x) return;
    this.peers.delete(id);
    this.meters.delete(id);
    x.pc.onconnectionstatechange = null;
    x.pc.close();
    x.audio?.remove();
  }

  resume() { this.ctx?.state === 'suspended' && this.ctx.resume(); this.box.querySelectorAll('audio').forEach((a) => a.play().catch(() => {})); }

  meter(id, stream) {
    const an = this.ctx.createAnalyser();
    an.fftSize = 512;
    this.ctx.createMediaStreamSource(stream).connect(an);
    this.meters.set(id, { an, buf: new Uint8Array(an.fftSize) });
  }

  levels() {
    const loud = new Set();
    for (const [id, { an, buf }] of this.meters) {
      if (id === 'me' && this.muted) continue;
      an.getByteTimeDomainData(buf);
      let s = 0;
      for (const v of buf) s += (v - 128) ** 2;
      if (Math.sqrt(s / buf.length) > 4) loud.add(id === 'me' ? this.meId : id);
    }
    this.onLevel(loud);
  }
}
