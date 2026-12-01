/** قراءة صورة من ملف وتصغيرها قبل الحفظ حتى لا تثقل قاعدة البيانات */
export function readImage(file, max = 800, type = 'image/jpeg') {
  return new Promise((res, rej) => {
    if (!file) return rej();
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(img.src);
      res(cv.toDataURL(type, 0.85));
    };
    img.onerror = rej;
    img.src = URL.createObjectURL(file);
  });
}
