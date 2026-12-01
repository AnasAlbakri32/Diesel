// تفقيط المبالغ بالعربية بأسلوب الفواتير العراقية: «ثلاثة عشر مليون وثمانمائة وخمسون ألف دينار»
const ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة',
  'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
const TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const HUNDREDS = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
const SCALES = [['ألف', 'ألفان', 'آلاف'], ['مليون', 'مليونان', 'ملايين'], ['مليار', 'ملياران', 'مليارات']];

function small(n) {
  const h = Math.floor(n / 100), r = n % 100;
  const rest = r < 20 ? ONES[r] : [ONES[r % 10], TENS[Math.floor(r / 10)]].filter(Boolean).join(' و');
  return [HUNDREDS[h], rest].filter(Boolean).join(' و');
}

export function toWords(value, currency = 'دينار') {
  let n = Math.round(Math.abs(+value || 0));
  if (!n) return `صفر ${currency}`;
  const parts = [];
  for (let i = 0; n > 0; i++, n = Math.floor(n / 1000)) {
    const g = n % 1000;
    if (!g) continue;
    if (i === 0) { parts.unshift(small(g)); continue; }
    const [one, two, many] = SCALES[i - 1];
    parts.unshift(g === 1 ? one : g === 2 ? two : g <= 10 ? `${small(g)} ${many}` : `${small(g)} ${one}`);
  }
  return `${parts.join(' و')} ${currency}`;
}
