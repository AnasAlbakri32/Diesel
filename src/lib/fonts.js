// خطوط Google المتاحة دون إنترنت (مضمّنة مع البرنامج) وتُحمَّل عند اختيارها فقط
export const FONT_LIST = [
  ['IBM Plex Sans Arabic', 'آي بي إم بلكس'],
  ['Readex Pro', 'ريدكس'],
  ['Cairo', 'القاهرة'],
  ['Tajawal', 'تجوال'],
  ['Almarai', 'المراعي'],
  ['Noto Kufi Arabic', 'نوتو كوفي'],
  ['Noto Sans Arabic', 'نوتو سانس'],
  ['Noto Naskh Arabic', 'نوتو نسخ'],
  ['Changa', 'تشانغا'],
  ['El Messiri', 'المسيري'],
  ['Amiri', 'أميري'],
  ['Scheherazade New', 'شهرزاد'],
  ['Lateef', 'لطيف'],
  ['Markazi Text', 'مركزي'],
  ['Reem Kufi', 'ريم كوفي'],
  ['Kufam', 'كوفام'],
  ['Harmattan', 'هرمتان'],
  ['Mada', 'مدى'],
  ['Vazirmatn', 'وزيرمتن'],
  ['Alexandria', 'الإسكندرية'],
  ['Rubik', 'روبيك'],
  ['Baloo Bhaijaan 2', 'بالو بهايجان'],
  ['Zain', 'زين'],
  ['Marhey', 'مرحي'],
  ['Playpen Sans Arabic', 'بلاي بن'],
  ['Aref Ruqaa', 'عارف رقعة'],
  ['Lalezar', 'لاله‌زار'],
  ['Rakkas', 'رقّاص'],
  ['Blaka', 'بلاكا'],
];

const LOAD = {
  'IBM Plex Sans Arabic': () => [import('@fontsource/ibm-plex-sans-arabic/arabic-400.css'), import('@fontsource/ibm-plex-sans-arabic/arabic-500.css'), import('@fontsource/ibm-plex-sans-arabic/arabic-600.css'), import('@fontsource/ibm-plex-sans-arabic/arabic-700.css'), import('@fontsource/ibm-plex-sans-arabic/latin-400.css'), import('@fontsource/ibm-plex-sans-arabic/latin-700.css')],
  'Readex Pro': () => [import('@fontsource/readex-pro/arabic-400.css'), import('@fontsource/readex-pro/arabic-500.css'), import('@fontsource/readex-pro/arabic-600.css'), import('@fontsource/readex-pro/arabic-700.css'), import('@fontsource/readex-pro/latin-400.css'), import('@fontsource/readex-pro/latin-700.css')],
  'Cairo': () => [import('@fontsource/cairo/arabic-400.css'), import('@fontsource/cairo/arabic-600.css'), import('@fontsource/cairo/arabic-700.css'), import('@fontsource/cairo/arabic-800.css'), import('@fontsource/cairo/latin-400.css'), import('@fontsource/cairo/latin-700.css')],
  'Tajawal': () => [import('@fontsource/tajawal/arabic-400.css'), import('@fontsource/tajawal/arabic-500.css'), import('@fontsource/tajawal/arabic-700.css'), import('@fontsource/tajawal/arabic-800.css'), import('@fontsource/tajawal/latin-400.css'), import('@fontsource/tajawal/latin-700.css')],
  'Almarai': () => [import('@fontsource/almarai/arabic-400.css'), import('@fontsource/almarai/arabic-700.css'), import('@fontsource/almarai/arabic-800.css'), import('@fontsource/almarai/latin-400.css'), import('@fontsource/almarai/latin-700.css')],
  'Noto Kufi Arabic': () => [import('@fontsource/noto-kufi-arabic/arabic-400.css'), import('@fontsource/noto-kufi-arabic/arabic-600.css'), import('@fontsource/noto-kufi-arabic/arabic-700.css'), import('@fontsource/noto-kufi-arabic/arabic-800.css'), import('@fontsource/noto-kufi-arabic/latin-400.css'), import('@fontsource/noto-kufi-arabic/latin-700.css')],
  'Noto Sans Arabic': () => [import('@fontsource/noto-sans-arabic/arabic-400.css'), import('@fontsource/noto-sans-arabic/arabic-600.css'), import('@fontsource/noto-sans-arabic/arabic-700.css'), import('@fontsource/noto-sans-arabic/arabic-800.css'), import('@fontsource/noto-sans-arabic/latin-400.css'), import('@fontsource/noto-sans-arabic/latin-700.css')],
  'Noto Naskh Arabic': () => [import('@fontsource/noto-naskh-arabic/arabic-400.css'), import('@fontsource/noto-naskh-arabic/arabic-500.css'), import('@fontsource/noto-naskh-arabic/arabic-600.css'), import('@fontsource/noto-naskh-arabic/arabic-700.css'), import('@fontsource/noto-naskh-arabic/latin-400.css'), import('@fontsource/noto-naskh-arabic/latin-700.css')],
  'Changa': () => [import('@fontsource/changa/arabic-400.css'), import('@fontsource/changa/arabic-600.css'), import('@fontsource/changa/arabic-700.css'), import('@fontsource/changa/arabic-800.css'), import('@fontsource/changa/latin-400.css'), import('@fontsource/changa/latin-700.css')],
  'El Messiri': () => [import('@fontsource/el-messiri/arabic-400.css'), import('@fontsource/el-messiri/arabic-500.css'), import('@fontsource/el-messiri/arabic-600.css'), import('@fontsource/el-messiri/arabic-700.css'), import('@fontsource/el-messiri/latin-400.css'), import('@fontsource/el-messiri/latin-700.css')],
  'Amiri': () => [import('@fontsource/amiri/arabic-400.css'), import('@fontsource/amiri/arabic-700.css'), import('@fontsource/amiri/latin-400.css'), import('@fontsource/amiri/latin-700.css')],
  'Scheherazade New': () => [import('@fontsource/scheherazade-new/arabic-400.css'), import('@fontsource/scheherazade-new/arabic-500.css'), import('@fontsource/scheherazade-new/arabic-600.css'), import('@fontsource/scheherazade-new/arabic-700.css'), import('@fontsource/scheherazade-new/latin-400.css'), import('@fontsource/scheherazade-new/latin-700.css')],
  'Lateef': () => [import('@fontsource/lateef/arabic-400.css'), import('@fontsource/lateef/arabic-600.css'), import('@fontsource/lateef/arabic-700.css'), import('@fontsource/lateef/arabic-800.css'), import('@fontsource/lateef/latin-400.css'), import('@fontsource/lateef/latin-700.css')],
  'Markazi Text': () => [import('@fontsource/markazi-text/arabic-400.css'), import('@fontsource/markazi-text/arabic-500.css'), import('@fontsource/markazi-text/arabic-600.css'), import('@fontsource/markazi-text/arabic-700.css'), import('@fontsource/markazi-text/latin-400.css'), import('@fontsource/markazi-text/latin-700.css')],
  'Reem Kufi': () => [import('@fontsource/reem-kufi/arabic-400.css'), import('@fontsource/reem-kufi/arabic-500.css'), import('@fontsource/reem-kufi/arabic-600.css'), import('@fontsource/reem-kufi/arabic-700.css'), import('@fontsource/reem-kufi/latin-400.css'), import('@fontsource/reem-kufi/latin-700.css')],
  'Kufam': () => [import('@fontsource/kufam/arabic-400.css'), import('@fontsource/kufam/arabic-600.css'), import('@fontsource/kufam/arabic-700.css'), import('@fontsource/kufam/arabic-800.css'), import('@fontsource/kufam/latin-400.css'), import('@fontsource/kufam/latin-700.css')],
  'Harmattan': () => [import('@fontsource/harmattan/arabic-400.css'), import('@fontsource/harmattan/arabic-500.css'), import('@fontsource/harmattan/arabic-600.css'), import('@fontsource/harmattan/arabic-700.css'), import('@fontsource/harmattan/latin-400.css'), import('@fontsource/harmattan/latin-700.css')],
  'Mada': () => [import('@fontsource/mada/arabic-400.css'), import('@fontsource/mada/arabic-600.css'), import('@fontsource/mada/arabic-700.css'), import('@fontsource/mada/arabic-800.css'), import('@fontsource/mada/latin-400.css'), import('@fontsource/mada/latin-700.css')],
  'Vazirmatn': () => [import('@fontsource/vazirmatn/arabic-400.css'), import('@fontsource/vazirmatn/arabic-600.css'), import('@fontsource/vazirmatn/arabic-700.css'), import('@fontsource/vazirmatn/arabic-800.css'), import('@fontsource/vazirmatn/latin-400.css'), import('@fontsource/vazirmatn/latin-700.css')],
  'Alexandria': () => [import('@fontsource/alexandria/arabic-400.css'), import('@fontsource/alexandria/arabic-600.css'), import('@fontsource/alexandria/arabic-700.css'), import('@fontsource/alexandria/arabic-800.css'), import('@fontsource/alexandria/latin-400.css'), import('@fontsource/alexandria/latin-700.css')],
  'Rubik': () => [import('@fontsource/rubik/arabic-400.css'), import('@fontsource/rubik/arabic-600.css'), import('@fontsource/rubik/arabic-700.css'), import('@fontsource/rubik/arabic-800.css'), import('@fontsource/rubik/latin-400.css'), import('@fontsource/rubik/latin-700.css')],
  'Baloo Bhaijaan 2': () => [import('@fontsource/baloo-bhaijaan-2/arabic-400.css'), import('@fontsource/baloo-bhaijaan-2/arabic-600.css'), import('@fontsource/baloo-bhaijaan-2/arabic-700.css'), import('@fontsource/baloo-bhaijaan-2/arabic-800.css'), import('@fontsource/baloo-bhaijaan-2/latin-400.css'), import('@fontsource/baloo-bhaijaan-2/latin-700.css')],
  'Zain': () => [import('@fontsource/zain/arabic-400.css'), import('@fontsource/zain/arabic-700.css'), import('@fontsource/zain/arabic-800.css'), import('@fontsource/zain/latin-400.css'), import('@fontsource/zain/latin-700.css')],
  'Marhey': () => [import('@fontsource/marhey/arabic-400.css'), import('@fontsource/marhey/arabic-500.css'), import('@fontsource/marhey/arabic-600.css'), import('@fontsource/marhey/arabic-700.css'), import('@fontsource/marhey/latin-400.css'), import('@fontsource/marhey/latin-700.css')],
  'Playpen Sans Arabic': () => [import('@fontsource/playpen-sans-arabic/arabic-400.css'), import('@fontsource/playpen-sans-arabic/arabic-600.css'), import('@fontsource/playpen-sans-arabic/arabic-700.css'), import('@fontsource/playpen-sans-arabic/arabic-800.css'), import('@fontsource/playpen-sans-arabic/latin-400.css'), import('@fontsource/playpen-sans-arabic/latin-700.css')],
  'Aref Ruqaa': () => [import('@fontsource/aref-ruqaa/arabic-400.css'), import('@fontsource/aref-ruqaa/arabic-700.css'), import('@fontsource/aref-ruqaa/latin-400.css'), import('@fontsource/aref-ruqaa/latin-700.css')],
  'Lalezar': () => [import('@fontsource/lalezar/arabic-400.css'), import('@fontsource/lalezar/latin-400.css')],
  'Rakkas': () => [import('@fontsource/rakkas/arabic-400.css'), import('@fontsource/rakkas/latin-400.css')],
  'Blaka': () => [import('@fontsource/blaka/arabic-400.css'), import('@fontsource/blaka/latin-400.css')],
};

// خطوط ويندوز الجاهزة لا تحتاج تحميلاً
export const SYSTEM_FONTS = [['Segoe UI', 'سيغو'], ['Tahoma', 'تاهوما'], ['Arial', 'آريال'], ['Sakkal Majalla', 'سكّال مجلة'], ['Traditional Arabic', 'العربي التقليدي'], ['Simplified Arabic', 'العربي المبسط']];
export const ALL_FONTS = [...FONT_LIST, ...SYSTEM_FONTS];

const done = new Map();
export function loadFontFace(f) {
  if (!LOAD[f]) return Promise.resolve();
  if (!done.has(f)) done.set(f, Promise.all(LOAD[f]()).catch(() => {}));
  return done.get(f);
}
export const loadAllFonts = () => Promise.all(Object.keys(LOAD).map(loadFontFace));
