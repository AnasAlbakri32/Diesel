import { createRoot } from 'react-dom/client';
import './styles/app.css';
import App from './App.jsx';
import { applyTheme, savedTheme } from './lib/theme.js';

// تُطبَّق الهوية والخطوط أولاً، ثم تُرسم الواجهة؛ النافذة تظهر عند اكتمال أول صفحة
applyTheme(savedTheme()).then(() => createRoot(document.getElementById('root')).render(<App />));
