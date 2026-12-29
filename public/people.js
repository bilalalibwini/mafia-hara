'use strict';
// سكان الحارة: شخصيات كرتونية مرسومة بالكود. 24 شخصية مجانية (0-7 و16-19 شباب، والباقي بنات) و5 إضافات
const people = (() => {
  const INK = '#2b1d16';
  const SKIN = { a: ['#f6cfa8', '#eeb08a'], b: ['#e8b48a', '#d8936a'], c: ['#cf9468', '#b87650'], d: ['#a86f48', '#8d5936'] };
  const LOOKS = [
    { s: 'b', hair: '#2a1b14', h: 'side', shirt: '#2f7fb5', top: 'collar', face: 'stache' },
    { s: 'a', hair: '#6b3f22', h: 'curly', shirt: '#e0a02e', top: 'hoodie', glasses: 1 },
    { s: 'c', hair: '#1d1512', h: 'short', shirt: '#4d8c57', top: 'tee', face: 'beard' },
    { s: 'b', hair: '#1d1512', h: 'short', hat: 'cap', hc: '#c8403a', shirt: '#efe7d6', top: 'tee' },
    { s: 'a', hair: '#8b8f96', h: 'bald', shirt: '#7b5a8e', top: 'collar', face: 'stache', glasses: 1 },
    { s: 'd', hair: '#17100d', h: 'spiky', shirt: '#d9653b', top: 'hoodie' },
    { s: 'b', hair: '#3a241a', h: 'short', hat: 'tarboosh', hc: '#a8272c', shirt: '#2e3b52', top: 'suit', face: 'stache' },
    { s: 'c', hair: '#241712', h: 'side', hat: 'beanie', hc: '#3f7f8c', shirt: '#8a4b36', top: 'tee', face: 'stubble' },
    { s: 'a', hijab: '#c65a7a', shirt: '#8c3553', f: 1 },
    { s: 'b', hair: '#2a1914', h: 'long', shirt: '#d8574a', top: 'tee', f: 1, ear: 1 },
    { s: 'c', hijab: '#3e8c86', shirt: '#235a58', f: 1, glasses: 1 },
    { s: 'a', hair: '#a8562a', h: 'bun', shirt: '#4c74b8', top: 'collar', f: 1, ear: 1 },
    { s: 'd', hair: '#17100d', h: 'afro', shirt: '#e6b53a', top: 'tee', f: 1, ear: 1 },
    { s: 'b', hijab: '#efe3cc', shirt: '#6f7fa8', f: 1 },
    { s: 'a', hair: '#1d1512', h: 'bob', shirt: '#5c9a63', top: 'hoodie', f: 1, glasses: 1 },
    { s: 'c', hijab: '#7a5aa6', shirt: '#4b3570', f: 1 },
    { s: 'a', hair: '#c98a3a', h: 'side', shirt: '#3f6f5a', top: 'hoodie', face: 'beard' },
    { s: 'd', hair: '#17100d', h: 'curly', shirt: '#c8403a', top: 'tee', face: 'stache' },
    { s: 'c', hair: '#4a4f57', h: 'short', shirt: '#2f3f63', top: 'suit', face: 'beard', glasses: 1 },
    { s: 'b', hair: '#3a241a', h: 'spiky', hat: 'cap', hc: '#2f6f8f', shirt: '#e0a02e', top: 'hoodie', face: 'stubble' },
    { s: 'b', hijab: '#2f3f63', shirt: '#1d2a45', f: 1, glasses: 1 },
    { s: 'c', hair: '#3b2016', h: 'long', shirt: '#7a5aa6', top: 'hoodie', f: 1, glasses: 1 },
    { s: 'a', hijab: '#e0a02e', shirt: '#a8641c', f: 1 },
    { s: 'd', hair: '#5a2a1c', h: 'bun', shirt: '#3e8c86', top: 'collar', f: 1, ear: 1 },
  ];
  const P = (d, fill, sw = 2) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const C = (x, y, r, fill, sw = 2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="${sw}"/>`;
  const L = (d, c = INK, sw = 2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;

  // عيون مفتوحة بالنهار ومغمضة بالليل، وتم عادي أو بحكي أو مسكّر
  function features({ f, brow = INK, y = 47, lip = '#8d3b33', noMouth }) {
    const eye = (x) => `<ellipse cx="${x}" cy="${y}" rx="4.800" ry="5.600" fill="#fff" stroke="${INK}" stroke-width="1.500"/><circle cx="${x}" cy="${y + 0.8}" r="2.900" fill="${INK}"/><circle cx="${x + 1.1}" cy="${y - 0.7}" r="1.100" fill="#fff"/>${f ? L(`M${x < 50 ? x - 4.5 : x + 4.5} ${y - 3} l${x < 50 ? -2.5 : 2.5} -2.200`, INK, 1.8) : ''}`;
    return `<g class="eo">${eye(41)}${eye(59)}</g>
      <g class="ec">${L(`M36 ${y + 1}q5 4 10 0M54 ${y + 1}q5 4 10 0`, INK, 2.4)}</g>
      ${L(`M35 ${y - 9.5}q6 -4 11 -1M54 ${y - 10.5}q6 -3 11 1`, brow, f ? 2 : 3)}
      ${L(`M50 ${y + 3}q-3.500 6 .8 6.500`, 'rgb(80 40 20 / .6)', 1.8)}
      ${noMouth ? '' : `<g class="mo">${f ? P(`M43 ${y + 15}q7 6.500 14 0q-7 -2.500 -14 0z`, '#c9484a', 1.4) : L(`M43 ${y + 15}q7 6 14 0`, lip, 2.4)}</g>`}
      <g class="mt"><ellipse cx="50" cy="${y + 17}" rx="6" ry="5" fill="#6d1f22" stroke="${INK}" stroke-width="1.600"/><path d="M46.500 ${y + 20}q3.500 -3 7 0z" fill="#e8787a"/></g>
      <g class="mx"><path d="M39 ${y + 12.500}l22 -1v8l-22 1z" fill="#e9e4d8" stroke="${INK}" stroke-width="1.600"/>${L(`M43 ${y + 13}l3 6M49 ${y + 13}l3 6M55 ${y + 12.6}l3 6`, '#b9b2a2', 1.4)}</g>`;
  }
  const cheeks = (y = 47) => `<g fill="#e8705f" opacity=".32"><ellipse cx="34.500" cy="${y + 9}" rx="4" ry="2.800"/><ellipse cx="65.500" cy="${y + 9}" rx="4" ry="2.800"/></g>`;
  const glasses = `<g fill="rgb(255 255 255 / .18)" stroke="${INK}" stroke-width="2.200"><rect x="32.500" y="40" width="15.500" height="14" rx="6"/><rect x="52" y="40" width="15.500" height="14" rx="6"/><path d="M48 46q2 -2 4 0M32.500 45l-4 -1M67.500 45l4 -1" fill="none"/></g>`;

  function body(shirt, top) {
    const base = P('M10 112C10 88 24 80 40 77H60C76 80 90 88 90 112z', shirt);
    if (top === 'collar') return base + P('M40 76L50 88L38 94L33 80z', '#fff') + P('M60 76L50 88L62 94L67 80z', '#fff') + `<circle cx="50" cy="97" r="1.500" fill="${INK}"/>`;
    if (top === 'suit') return base + P('M41 76L50 100L59 76z', '#fff') + P('M47 84h6l1.500 14l-4.500 6l-4.500 -6z', '#a8272c', 1.5) + L('M40 77L46 106M60 77L54 106');
    if (top === 'hoodie') return base + P('M34 80C36 94 64 94 66 80C60 84 40 84 34 80z', shirt) + L('M44 90v12M56 90v12', '#fff', 2.4);
    return base + L('M39 78C42 86 58 86 61 78', INK, 2.4);
  }
  const HAIR = {
    short: (c) => P('M29 45C25 17 75 17 71 45C69 35 63 32 50 32C37 32 31 35 29 45z', c),
    side: (c) => P('M29 47C22 14 78 11 71 46C70 36 62 37 47 28C44 36 33 36 29 47z', c),
    spiky: (c) => P('M29 45L26 28L36 30L38 16L47 25L55 13L60 25L70 18L69 31L75 33L71 45C66 34 34 34 29 45z', c),
    curly: (c) => `<g fill="${c}" stroke="${INK}" stroke-width="2">${[[30, 38, 7], [70, 38, 7], [33, 28, 8], [67, 28, 8], [42, 22, 9], [58, 22, 9], [50, 20, 9]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g><path d="M31 34C36 24 64 24 69 34C60 30 40 30 31 34z" fill="${c}"/>`,
    bald: (c) => P('M29 50C25 42 27 35 32 33C32 40 32 45 29 50z', c) + P('M71 50C75 42 73 35 68 33C68 40 68 45 71 50z', c) + L('M42 28q5 -3 10 -1', '#fff', 3),
    long: (c) => P('M29 48C24 16 76 14 71 48C69 38 63 36 54 27C48 36 34 36 29 48z', c),
    bob: (c) => P('M28 50C22 14 78 14 72 50C70 42 70 38 68 34H32C30 38 30 42 28 50z', c),
    bun: (c) => C(50, 14, 9, c) + P('M29 46C25 17 75 17 71 46C68 34 60 30 50 28C40 30 32 34 29 46z', c),
    afro: (c) => P('M31 40C36 28 64 28 69 40C62 34 38 34 31 40z', c, 0),
  };
  const BACK = {
    long: (c) => P('M25 46C18 8 82 8 75 46C76 66 80 80 80 90H20C20 80 24 66 25 46z', c),
    bob: (c) => P('M25 44C20 10 80 10 75 44L78 68C70 74 30 74 22 68z', c),
    afro: (c) => `<circle cx="50" cy="36" r="31" fill="${c}" stroke="${INK}" stroke-width="2"/>`,
  };
  const HAT = {
    cap: (c) => P('M28 36C27 12 73 12 72 36z', c) + P('M27 36C40 30 62 30 84 38C78 42 50 39 27 38z', c) + C(50, 18, 2, c),
    tarboosh: (c) => P('M34 31L37 8C44 5 56 5 63 8L66 31C56 35 44 35 34 31z', c) + L('M50 7C60 5 66 10 67 22', '#1d1512', 2.4) + P('M65 21h4l1 8h-6z', '#1d1512', 1),
    beanie: (c) => P('M29 34C28 8 72 8 71 34z', c) + P('M27 30H73V39H27z', c) + L('M36 31v7M45 31v7M55 31v7M64 31v7', 'rgb(0 0 0 / .35)', 2) + C(50, 10, 5, '#efe7d6'),
  };
  const FACE = {
    stache: (c) => P('M37 61C41 54 47 55 50 58C53 55 59 54 63 61C58 64 53 62 50 61C47 62 42 64 37 61z', c, 1.4),
    beard: (c) => P('M30 50C29 78 42 80 50 80C58 80 71 78 70 50C67 58 60 56 50 57C40 56 33 58 30 50z', c),
    stubble: () => '<path d="M31 55C33 74 44 73 50 73C56 73 67 74 69 55C62 61 38 61 31 55z" fill="#3a2a22" opacity=".28"/>',
  };
  const svg = (x) => `<svg viewBox="11 2 78 96" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${x}</svg>`;

  function look(n) {
    const o = LOOKS[n] || LOOKS[0];
    const [skin, shade] = SKIN[o.s];
    const neck = P('M42 64H58V79C54 84 46 84 42 79z', shade);
    const head = `<ellipse cx="50" cy="48" rx="21" ry="24" fill="${skin}" stroke="${INK}" stroke-width="2"/>`;
    if (o.hijab) {
      return svg(body(o.shirt) + P('M22 50C16 6 84 6 78 50C80 70 76 82 68 90C58 98 42 98 32 90C24 82 20 70 22 50z', o.hijab)
        + `<ellipse cx="50" cy="49" rx="18.500" ry="22" fill="${skin}" stroke="${INK}" stroke-width="2"/>` + P('M32 42C34 24 66 24 68 42C60 33 40 33 32 42z', o.hijab, 1.6)
        + cheeks() + features({ f: 1 }) + (o.glasses ? glasses : '') + L('M34 76C44 84 60 82 70 70M36 86C48 92 60 88 68 82', 'rgb(0 0 0 / .28)', 2.2));
    }
    const ears = C(28.5, 50, 4.5, skin) + C(71.5, 50, 4.5, skin);
    const hat = o.hat ? HAT[o.hat](o.hc) : '';
    return svg((BACK[o.h]?.(o.hair) || '') + body(o.shirt, o.top) + neck + ears + head + cheeks()
      + (o.face ? FACE[o.face](o.hair) : '') + features({ f: o.f, brow: o.hair === '#8b8f96' ? '#6d7178' : INK, noMouth: o.face === 'stache' })
      + (o.hat === 'tarboosh' || !o.hat || o.hat === 'cap' ? HAIR[o.h](o.hair) : '') + hat + (o.glasses ? glasses : '')
      + (o.ear ? C(27.5, 57, 2.4, '#f0c04c', 1.2) + C(72.5, 57, 2.4, '#f0c04c', 1.2) : ''));
  }

  const [sk, sh] = SKIN.b;
  const neck = P('M42 64H58V79C54 84 46 84 42 79z', sh);
  const head = `<ellipse cx="50" cy="48" rx="21" ry="24" fill="${sk}" stroke="${INK}" stroke-width="2"/>`;
  const FIG = {
    kufiya: () => body('#e9e2d2', 'tee') + P('M22 46C16 6 84 6 78 46L84 88C72 100 28 100 16 88z', '#fbf8f0')
      + L('M24 60l10 10M20 72l14 14M76 60l-10 10M80 72l-14 14M30 58l-10 12M34 70l-14 14M70 58l10 12M66 70l14 14', INK, 1.6) + `<ellipse cx="50" cy="49" rx="19" ry="23" fill="${sk}" stroke="${INK}" stroke-width="2"/>`
      + P('M30 42C30 18 70 18 70 42C62 32 38 32 30 42z', '#fbf8f0') + L('M36 30l6 -8M44 27l5 -8M56 27l-5 -8M64 30l-6 -8', INK, 1.4) + L('M27 27C36 17 64 17 73 27M27 32C36 22 64 22 73 32', '#15100d', 4.5) + cheeks() + FACE.stache('#1d1512') + features({ noMouth: 1 }),
    thobe: () => P('M10 112C10 88 24 80 40 77H60C76 80 90 88 90 112z', '#1c1a22') + P('M20 52C14 6 86 6 80 52C82 74 80 86 86 96C70 104 30 104 14 96C20 86 18 74 20 52z', '#fbf6ea') + P('M36 84H64V112H36z', '#a8272c')
      + '<g fill="#f3c64f"><path d="M50 86l5 5-5 5-5-5zM50 98l5 5-5 5-5-5zM40 87l3 3-3 3-3-3zM60 87l3 3-3 3-3-3zM40 100l3 3-3 3-3-3zM60 100l3 3-3 3-3-3z"/></g>' + `<ellipse cx="50" cy="49" rx="18.500" ry="22" fill="${sk}" stroke="${INK}" stroke-width="2"/>`
      + P('M32 42C34 24 66 24 68 42C60 33 40 33 32 42z', '#a8272c', 1.6) + '<g fill="#f3c64f"><circle cx="41" cy="33" r="2"/><circle cx="50" cy="30.500" r="2"/><circle cx="59" cy="33" r="2"/></g>' + cheeks() + features({ f: 1 }),
    elder: () => body('#7d6a50', 'collar') + neck + C(28.5, 50, 4.5, sk) + C(71.5, 50, 4.5, sk) + head + P('M29 48C26 88 42 96 50 97C58 96 74 88 71 48C68 60 60 57 50 58C40 57 32 60 29 48z', '#f4f1ea') + cheeks()
      + features({ brow: '#d9d5ca', noMouth: 1 }) + P('M35 62C41 54 47 56 50 59C53 56 59 54 65 62C58 66 53 63 50 62C47 63 42 66 35 62z', '#fff', 1.4) + P('M28 38C26 14 74 14 72 38C60 31 40 31 28 38z', '#fbf8f0') + L('M37 27l4 5M46 24l3 6M56 24l-3 6M64 27l-4 5', '#c9c2b2', 1.6) + L('M90 112V74C90 64 78 64 78 73', '#8a5a2f', 5),
    cat: () => P('M22 112C22 88 34 80 50 80C66 80 78 88 78 112z', '#e8963c') + P('M24 44L20 12L42 26z', '#e8963c') + P('M76 44L80 12L58 26z', '#e8963c') + P('M27 32L25 20L35 27z', '#f7c9b4', 1) + P('M73 32L75 20L65 27z', '#f7c9b4', 1)
      + '<ellipse cx="50" cy="50" rx="30" ry="27" fill="#e8963c" stroke="#2b1d16" stroke-width="2"/>' + L('M50 24v9M42 25l2 8M58 25l-2 8', '#a85a1c', 3.4) + '<ellipse cx="50" cy="64" rx="14" ry="10" fill="#fff3e0"/>'
      + `<g class="eo"><ellipse cx="37" cy="48" rx="7" ry="8" fill="#d9ec7a" stroke="${INK}" stroke-width="1.800"/><ellipse cx="63" cy="48" rx="7" ry="8" fill="#d9ec7a" stroke="${INK}" stroke-width="1.800"/><ellipse cx="37" cy="48" rx="2.400" ry="6" fill="${INK}"/><ellipse cx="63" cy="48" rx="2.400" ry="6" fill="${INK}"/></g><g class="ec">${L('M30 49q7 6 14 0M56 49q7 6 14 0', INK, 2.6)}</g>`
      + P('M46 58h8l-4 5z', '#d8605c', 1.4) + `<g class="mo">${L('M50 63q-1 6 -7 5M50 63q1 6 7 5', INK, 2)}</g><g class="mt"><ellipse cx="50" cy="69" rx="5" ry="4.500" fill="#6d1f22" stroke="${INK}" stroke-width="1.600"/></g><g class="mx"><path d="M39 64l22 -1v8l-22 1z" fill="#e9e4d8" stroke="${INK}" stroke-width="1.600"/></g>` + L('M34 62L16 59M34 66L17 69M66 62L84 59M66 66L83 69', INK, 1.5),
    chef: () => body('#f7f3ea', 'tee') + neck + C(28.5, 50, 4.5, sk) + C(71.5, 50, 4.5, sk) + head + cheeks() + FACE.stache('#2a1b14') + features({ noMouth: 1 }) + P('M31 34C14 28 22 6 38 12C42 0 58 0 62 12C78 6 86 28 69 34z', '#fff') + P('M31 30H69V39H31z', '#fff')
      + P('M22 96H78L72 110H28z', '#e07f2a') + '<g fill="#5f8f3a"><circle cx="36" cy="101" r="2"/><circle cx="46" cy="100" r="2"/><circle cx="56" cy="101" r="2"/><circle cx="66" cy="100" r="2"/></g>',
  };
  return { count: LOOKS.length, look, fig: (k) => (FIG[k] ? svg(FIG[k]()) : ''), of: (p) => (FIG[p.fig] ? svg(FIG[p.fig]()) : look(p.look)) };
})();
