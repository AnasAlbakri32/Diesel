import { createRoot } from 'react-dom/client';
import './styles/app.css';
import App from './App.jsx';
import { applyTheme, savedTheme } from './lib/theme.js';
import { call } from './lib/api.js';
import { modalOpen } from './components/ui.jsx';

// لا قائمة لزر الماوس الأيمن، ولا اختصارات المتصفح التي تعيد التحميل أو تطبع الشاشة كما هي
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (e.key === 'F11') { e.preventDefault(); call('full_screen').catch(() => {}); return; }
  // Ctrl+P خارج النوافذ: زر الطباعة في الشاشة الحالية
  if (e.ctrlKey && k === 'p' && !modalOpen()) { e.preventDefault(); document.querySelector('main [data-print]')?.click(); return; }
  if (e.key === 'F5' || e.key === 'F12' || e.key === 'F3' || e.key === 'F7'
    || (e.ctrlKey && ['r', 'p', 'f', 'g', 'u', 'j', 's'].includes(k)) || (e.ctrlKey && e.shiftKey && ['i', 'c'].includes(k))) e.preventDefault();
});

// تُطبَّق الهوية والخطوط أولاً، ثم تُرسم الواجهة؛ النافذة تظهر عند اكتمال أول صفحة
applyTheme(savedTheme()).then(() => createRoot(document.getElementById('root')).render(<App />));
