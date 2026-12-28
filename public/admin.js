'use strict';
const $ = (id) => document.getElementById(id);
const day = (t) => new Date(t).toLocaleDateString('ar-PS-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
let list = [];
try { list = JSON.parse(localStorage.getItem('issued')) || []; } catch { /* فاضي */ }
function paint() {
  $('list').replaceChildren(...list.map((c) => {
    const li = document.createElement('li');
    const code = document.createElement('code');
    code.textContent = c.code;
    li.append(`${c.who || 'بدون اسم'}، لحد ${day(c.until)}، رقم ${c.id}`, document.createElement('br'), code);
    return li;
  }));
}
fetch('/api/shop').then((r) => r.json()).then((s) => {
  $('state').textContent = s.open ? `صفحة الشراء مفتوحة. السعر ${s.price}، والتحويل على ${s.payTo}.` : 'صفحة الشراء مسكّرة لحد ما تحط PAY_TO و WHATSAPP بإعدادات الاستضافة.';
});
$('make').onsubmit = async (e) => {
  e.preventDefault();
  $('err').textContent = '';
  try {
    const r = await fetch('/api/codes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: $('pw').value, days: Number($('days').value) }) });
    const m = await r.json();
    if (m.error) { $('err').textContent = m.error; return; }
    list.unshift({ ...m, who: $('who').value.trim() });
    try { localStorage.setItem('issued', JSON.stringify(list)); } catch { $('err').textContent = 'المتصفح ما حفظ القائمة. انسخ الكود هلأ.'; }
    $('msg').textContent = `أهلاً، هاد كود إضافات الحارة:\n${m.code}\n\nشغال لحد ${day(m.until)}. افتح ${location.origin} واضغط «إضافات الحارة» والصقه هناك.`;
    $('out').hidden = false;
    $('who').value = '';
    paint();
  } catch { $('err').textContent = 'السيرفر ما رد. تأكد من النت وجرب كمان مرة.'; }
};
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('msg').textContent); $('copy').textContent = 'انتسخت'; setTimeout(() => { $('copy').textContent = 'انسخ الرسالة للزبون'; }, 2000); } catch { $('err').textContent = 'ما قدرنا ننسخ. علّم على الرسالة وانسخها.'; } };
paint();
