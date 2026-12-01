/**
 * تجهيز صور المطبوعات: تصغيرها إلى الحجم الذي تُطبع به ودمج الشفافية في ألوانها.
 * الصور الكبيرة والشفافية عبر CSS هي ما يجعل معاينة الطباعة بطيئة ومتقطعة عند التمرير.
 */
const cache = new Map();
const key = (src, o) => `${o.max}|${o.alpha ?? 1}|${o.white ? 1 : 0}|${src.length}|${src.slice(-48)}`;

export function bake(src, o = {}) {
  if (!src || !src.startsWith('data:')) return Promise.resolve(src);
  const k = key(src, o);
  if (!cache.has(k)) {
    cache.set(k, new Promise((res) => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, (o.max || 600) / Math.max(img.width, img.height));
        const cv = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(img.width * s)), height: Math.max(1, Math.round(img.height * s)) });
        const g = cv.getContext('2d');
        if (o.white) { g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); }
        g.globalAlpha = o.alpha ?? 1;
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, 0, 0, cv.width, cv.height);
        // صورة معتمة على خلفية بيضاء تُحفظ JPEG (أخف بكثير)، وما يحتاج شفافية يبقى PNG
        const out = o.white ? cv.toDataURL('image/jpeg', 0.9) : cv.toDataURL('image/png');
        cache.get(k).v = out;
        res(out);
      };
      img.onerror = () => res(src);
      img.src = src;
    }));
  }
  return cache.get(k);
}

/** النسخة المجهزة إن كانت جاهزة، وإلا الأصل */
export const baked = (src, o) => (src && cache.get(key(src, o))?.v) || src;

// إعدادات كل نوع من الصور
export const IMG = {
  logo: { max: 420 },
  ids: { max: 700, white: true },
  stamp: { max: 420, alpha: 0.9 },
  mark: (alpha) => ({ max: 900, alpha, white: true }),
  docMark: { max: 600, alpha: 0.06 },
};

/** علامة مائية: صورة مدمجة الشفافية إن تجهزت، وإلا الأصل مع شفافية CSS */
export function markOf(src, alpha) {
  const b = src && cache.get(key(src, IMG.mark(alpha)))?.v;
  return b ? { src: b, op: 1 } : { src, op: alpha };
}
export function docMarkOf(src) {
  const b = src && cache.get(key(src, IMG.docMark))?.v;
  return b ? { src: b, op: 1 } : { src, op: 0.06 };
}
export function stampOf(src) {
  const b = src && cache.get(key(src, IMG.stamp))?.v;
  return b ? { src: b, op: 1 } : { src, op: 0.9 };
}

/** تجهيز كل صور الورشة والنموذج قبل الطباعة */
export function warm(s = {}, d) {
  return Promise.all([
    bake(s.logo, IMG.logo), bake(s.tax_id_front, IMG.ids), bake(s.tax_id_back, IMG.ids), bake(s.logo, IMG.docMark),
    d?.footer?.stamp && bake(d.footer.stamp, IMG.stamp), d?.mark?.kind === 'logo' && bake(s.logo, IMG.mark(d.mark.opacity ?? 0.07)),
  ]);
}

/** نسخة من بيانات الورشة بصور مصغرة للطباعة */
export const printSettings = (s) => ({ ...s, logo: baked(s.logo, IMG.logo), tax_id_front: baked(s.tax_id_front, IMG.ids), tax_id_back: baked(s.tax_id_back, IMG.ids), markSrc: s.logo });
