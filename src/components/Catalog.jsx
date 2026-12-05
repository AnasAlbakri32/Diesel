import { useMemo, useState } from 'react';
import { Cog, Search } from 'lucide-react';
import { useLoad } from './ui.jsx';
import { call } from '../lib/api.js';
import { money } from '../lib/fmt.js';
import { useData } from '../App.jsx';

/** بطاقات المواد: النقر يضيف المادة، ويمكن سحب البطاقة وإفلاتها على جدول الفاتورة */
export default function Catalog({ onAdd, typeId, machineId }) {
  const { cats } = useData();
  const [parts] = useLoad(() => call('parts_list', { f: {} }), []);
  const [cat, setCat] = useState(0);
  const [q, setQ] = useState('');
  const fits = (p) => (typeId && JSON.parse(p.type_ids || '[]').includes(+typeId)) || (machineId && JSON.parse(p.machine_ids || '[]').includes(+machineId));
  const shown = useMemo(() => (parts ?? [])
    .filter((p) => (!cat || p.category_id === cat) && (!q || p.name.includes(q) || (p.code || '').includes(q) || (p.brand || '').includes(q)))
    .sort((a, b) => (fits(b) ? 1 : 0) - (fits(a) ? 1 : 0)), [parts, cat, q, typeId, machineId]); // eslint-disable-line

  return (
    <div className="flex flex-col gap-3 min-h-0 h-full">
      <div className="relative">
        <Search size={16} className="absolute top-1/2 -translate-y-1/2 right-3 text-muted" />
        <input className="ctl pr-9" placeholder="ابحث في المواد" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-1 shrink-0">
        {[{ id: 0, name: 'الكل' }, ...cats].map((c) => (
          <button key={c.id} onClick={() => setCat(c.id)} className={`tag h-8 !px-3 border shrink-0 transition ${cat === c.id ? 'bg-accent text-accent-ink border-transparent' : 'border-line text-muted hover:text-ink'}`}>{c.name}</button>
        ))}
      </div>
      <div className="flex-1 min-h-0 overflow-auto grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2.5 content-start pl-1">
        {shown.length === 0 && parts && <p className="col-span-full text-center text-muted py-10">لا توجد مواد مطابقة</p>}
        {shown.map((p) => (
          <button key={p.id} draggable onClick={() => onAdd(p)}
            onDragStart={(e) => { e.dataTransfer.setData('text/part', JSON.stringify(p)); e.dataTransfer.effectAllowed = 'copy'; }}
            className="box !shadow-none p-2 text-right flex flex-col gap-1.5 cursor-grab active:cursor-grabbing transition hover:!border-accent hover:-translate-y-0.5 relative">
            {fits(p) && <span className="absolute top-3 left-3 tag bg-good text-white !text-[10.5px] z-10">مناسبة</span>}
            <div className="h-20 rounded-ctl bg-soft/70 grid place-items-center overflow-hidden">
              {p.image ? <img src={p.image} alt="" className="w-full h-full object-cover" draggable={false} /> : <Cog size={28} className="text-accent/60" />}
            </div>
            <span className="font-semibold text-[13px] leading-snug line-clamp-2">{p.name}</span>
            <span className="text-[11.5px] text-muted truncate">{[p.brand, p.unit].filter(Boolean).join(' · ') || '—'}</span>
            <span className="num font-bold text-accent text-[13.5px]">{money(p.price)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
