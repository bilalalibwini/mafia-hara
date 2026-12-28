'use strict';
// أكواد التفعيل: الكود نفسه فيه تاريخ انتهائه وتوقيع سري، فما في داعي لقاعدة بيانات.
// 100 بت = 16 تاريخ + 24 رقم الكود + 60 توقيع، مكتوبة بـ 20 حرف.
const { createHmac, randomInt, timingSafeEqual } = require('crypto');

const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // بدون 0 و 1 و I و O
const DAY = 86_400_000;
const EPOCH = Date.UTC(2026, 0, 1);

class Codes {
  constructor(secret, revoked = '') {
    this.secret = secret && secret.length >= 24 ? secret : null;
    this.revoked = new Set(revoked.split(/[\s,]+/).filter(Boolean).map(Number));
  }

  get on() { return !!this.secret; }

  sign(head) {
    const mac = createHmac('sha256', this.secret).update('hara-plus:' + head.toString(16)).digest();
    return mac.readBigUInt64BE(0) >> 4n;
  }

  issue(days, now = Date.now()) {
    const end = Math.ceil((now - EPOCH) / DAY) + days;
    const id = randomInt(1, 2 ** 24);
    const head = (BigInt(end) << 24n) | BigInt(id);
    let n = (head << 60n) | this.sign(head);
    let s = '';
    for (let i = 0; i < 20; i++) { s = ABC[Number(n & 31n)] + s; n >>= 5n; }
    // البادئة بتخلي الكود ينقرأ بالترتيب الصح جوّا رسالة عربية
    return { code: 'HARA-' + s.match(/.{5}/g).join('-'), id, until: EPOCH + end * DAY };
  }

  // بترجع { id, until } أو { error }
  check(text, now = Date.now()) {
    if (!this.on) return { error: 'الإضافات مش مفعّلة على هالموقع.' };
    const s = String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^HARA(?=.{20}$)/, '');
    if (s.length !== 20) return { error: 'الكود ناقص أو زايد. انسخه زي ما وصلك.' };
    let n = 0n;
    for (const c of s) {
      const v = ABC.indexOf(c);
      if (v < 0) return { error: 'الكود مش صحيح. انسخه زي ما وصلك.' };
      n = (n << 5n) | BigInt(v);
    }
    const head = n >> 60n;
    const a = Buffer.alloc(8);
    const b = Buffer.alloc(8);
    a.writeBigUInt64BE(n & ((1n << 60n) - 1n));
    b.writeBigUInt64BE(this.sign(head));
    if (!timingSafeEqual(a, b)) return { error: 'الكود مش صحيح. انسخه زي ما وصلك.' };
    const id = Number(head & 0xffffffn);
    const until = EPOCH + Number(head >> 24n) * DAY;
    if (this.revoked.has(id)) return { error: 'هالكود موقوف. احكي مع اللي باعك إياه.' };
    if (until <= now) return { error: 'هالكود خلصت مدته.' };
    return { id, until };
  }
}

module.exports = { Codes };
