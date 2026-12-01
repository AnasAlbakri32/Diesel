import { useEffect, useState } from 'react';
import { Check, DatabaseBackup, Upload, ImagePlus, Sparkles } from 'lucide-react';
import Appearance from '../components/Appearance.jsx';
import { Page, Field, Input, Area, Phones, Tabs, useUI } from '../components/ui.jsx';
import { Workshops } from './BaseData.jsx';
import { call, pickSave, pickOpen } from '../lib/api.js';
import { THEMES, applyTheme, savedTheme } from '../lib/theme.js';
import { today } from '../lib/fmt.js';
import { useData, savedZoom, fitScreen } from '../App.jsx';

export default function SettingsPage({ arg }) {
  const [tab, setTab] = useState(arg?.tab === 'workshops' ? 'workshops' : 'current');
  const { ws, refresh, workshops } = useData();
  const { say, confirm } = useUI();
  const [s, setS] = useState(ws);
  const [look, setLook] = useState(() => { try { return { theme: 'warm', accent: 'a', bg: 'charcoal', ...savedTheme(), ...JSON.parse(ws.theme || '{}') }; } catch { return { theme: 'warm', accent: 'a', ...savedTheme() }; } });
  const [path, setPath] = useState('');
  useEffect(() => { call('db_path').then(setPath).catch(() => {}); }, []);
  const set = (k) => (e) => setS({ ...s, [k]: e.target.value });

  const saveInfo = () => {
    if (!s.name?.trim()) return say('اكتب اسم الورشة', true);
    const { jobs, invoices, workers, ...item } = s;
    call('workshop_save', { item }).then(() => { refresh(); say('حُفظت بيانات الورشة'); }).catch((e) => say(e, true));
  };
  // المظهر يُحفظ للورشة الحالية فقط
  const [custom, setCustom] = useState(false);
  const choose = (patch) => {
    const n = { ...look, ...patch };
    // تبديل الهوية يلغي الألوان المخصصة ويُبقي الخطوط والمسافات
    if (patch.theme && n.custom?.colors) n.custom = { ...n.custom, colors: undefined };
    setLook(n); applyTheme(n);
    call('workshop_save', { item: { id: ws.id, name: ws.name, theme: JSON.stringify(n) } }).catch(() => {});
  };
  const [zoom, setZoom] = useState(savedZoom());
  const pickZoom = (z) => { setZoom(z); try { localStorage.setItem('zoom', z); } catch {} fitScreen(z); };

  // تصغير الصورة قبل حفظها حتى لا تثقل قاعدة البيانات
  const image = (key, max, type = 'image/png') => (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = Object.assign(document.createElement('canvas'), { width: img.width * k, height: img.height * k });
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      setS((o) => ({ ...o, [key]: cv.toDataURL(type, 0.85) }));
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
  };
  const backup = async () => {
    const p = await pickSave(`نسخة ورشة الديزل ${today()}.db`, 'db');
    if (p) call('backup', { path: p }).then(() => say('حُفظت النسخة الاحتياطية')).catch((e) => say(e, true));
  };
  const restore = async () => {
    const p = await pickOpen('db');
    if (!p || !(await confirm('ستُستبدل جميع البيانات الحالية بمحتوى النسخة المختارة. هل تريد المتابعة؟'))) return;
    call('restore', { path: p }).then(() => { refresh(); say('استُرجعت البيانات'); }).catch((e) => say(e, true));
  };

  return (
    <Page title="الإعدادات" sub="بيانات الورشة الحالية والمظهر والنسخ الاحتياطي، وإدارة الورش"
      actions={<Tabs value={tab} onChange={setTab} items={[['current', 'الورشة الحالية والمظهر'], ['workshops', `إدارة الورش (${workshops.length})`]]} />}>
      {tab === 'workshops' ? <Workshops /> : <div className="overflow-auto -mx-2 px-2 grid grid-cols-2 gap-3 items-start">
        <section className="box p-4 flex flex-col gap-3">
          <h3 className="font-bold">بيانات الورشة الحالية</h3>
          <div className="flex gap-3 items-center">
            <label className="w-20 h-20 shrink-0 rounded-box border border-dashed border-line grid place-items-center cursor-pointer overflow-hidden bg-raise hover:border-accent">
              {s.logo ? <img src={s.logo} alt="" className="w-full h-full object-contain" /> : <ImagePlus className="text-muted" />}
              <input type="file" accept="image/*" hidden onChange={image('logo', 320)} />
            </label>
            <div className="text-[13px] text-muted">الشعار يظهر في رأس الفواتير وبطاقات الصيانة، وكعلامة مائية خفيفة في خلفيتها.
              {s.logo && <button className="block text-bad mt-1" onClick={() => setS({ ...s, logo: '' })}>إزالة الشعار</button>}</div>
          </div>
          <Field label="اسم الورشة أو الشركة"><Input value={s.name} onChange={set('name')} placeholder="ورشة الديزل" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="أرقام الهاتف"><Phones value={s.phone} onChange={(phone) => setS({ ...s, phone })} /></Field>
            <Field label="العنوان"><Input value={s.address} onChange={set('address')} /></Field>
            <Field label="اسم المدير المفوض"><Input value={s.manager} onChange={set('manager')} /></Field>
            <Field label="الرقم الضريبي"><Input value={s.tax_no} onChange={set('tax_no')} /></Field>
          </div>
          <div>
            <span className="lbl">صورة الهوية الضريبية (تظهر مصغّرة أسفل فواتير البيع)</span>
            <div className="grid grid-cols-2 gap-3">
              {[['tax_id_front', 'الوجه'], ['tax_id_back', 'الظهر']].map(([k, l]) => (
                <label key={k} className="h-28 rounded-box border border-dashed border-line grid place-items-center cursor-pointer overflow-hidden bg-raise hover:border-accent relative">
                  {s[k] ? <img src={s[k]} alt="" className="w-full h-full object-contain" /> : <span className="flex flex-col items-center gap-1 text-muted text-[13px]"><ImagePlus size={20} />{l}</span>}
                  {s[k] && <button type="button" className="absolute top-1.5 left-1.5 tag bg-raise border border-line text-bad" onClick={(e) => { e.preventDefault(); setS({ ...s, [k]: '' }); }}>إزالة</button>}
                  <input type="file" accept="image/*" hidden onChange={image(k, 900, 'image/jpeg')} />
                </label>
              ))}
            </div>
          </div>
          <Field label="ملاحظة أسفل المطبوعات"><Area rows={2} value={s.print_note} onChange={set('print_note')} placeholder="مثال: البضاعة المباعة لا ترد بعد التركيب" /></Field>
          <button className="can-edit btn btn-main self-start" onClick={saveInfo}>حفظ البيانات</button>
        </section>

        <div className="flex flex-col gap-3">
          <section className="box p-4">
            <h3 className="font-bold mb-1">مظهر الورشة</h3>
            <p className="text-[12.5px] text-muted mb-4">لكل ورشة مظهرها الخاص، ويُطبّق عند فتحها.</p>
            <div className="grid grid-cols-3 gap-3">
              {THEMES.map((t) => (
                <button key={t.id} onClick={() => choose({ theme: t.id, accent: 'a' })}
                  className={`rounded-box border-2 p-3 text-right transition ${look.theme === t.id ? 'border-accent' : 'border-line hover:border-muted'}`}>
                  <div className="h-16 rounded-ctl mb-2 p-2 flex gap-1.5" style={{ background: t.swatch[0] }}>
                    <span className="w-1/3 rounded-[6px]" style={{ background: t.swatch[1], border: '1px solid #0001' }} />
                    <span className="flex-1 flex flex-col gap-1.5">
                      <span className="h-3 rounded-full w-2/3" style={{ background: t.swatch[2] }} />
                      <span className="h-3 rounded-full w-1/2" style={{ background: t.swatch[1], border: '1px solid #0001' }} />
                    </span>
                  </div>
                  <div className="font-semibold flex items-center gap-1">{look.theme === t.id && <Check size={15} className="text-accent" />}{t.name}</div>
                  <div className="text-[12px] text-muted leading-snug">{t.note}</div>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3 mt-4 text-[13.5px]">
              <span className="text-muted">اللون المميز</span>
              {THEMES.find((t) => t.id === look.theme).accents.map((a, i) => {
                const id = i ? 'b' : 'a';
                return (
                  <button key={a} onClick={() => choose({ accent: id })}
                    className={`tag h-8 !px-3 border ${look.accent === id ? 'border-accent text-ink' : 'border-line text-muted'}`}>
                    <i className="w-3 h-3 rounded-full" style={{ background: THEMES.find((t) => t.id === look.theme).swatch[2 + i] }} />{a}
                  </button>
                );
              })}
              {look.theme === 'dark' && (
                <button onClick={() => choose({ bg: look.bg === 'forest' ? 'charcoal' : 'forest' })}
                  className={`tag h-8 !px-3 border ${look.bg === 'forest' ? 'border-accent' : 'border-line text-muted'}`}>خلفية أخضر الغابات</button>
              )}
            </div>
            <div className="mt-4 pt-3 border-t border-line flex items-center gap-3">
              <button className="can-edit btn" onClick={() => setCustom(true)}><Sparkles size={16} className="text-accent" />تخصيص شامل للواجهة</button>
              <span className="text-[12px] text-muted">الخطوط وأحجامها، الألوان، الخلفيات، الزوايا والمسافات، والقائمة الجانبية.</span>
            </div>
          </section>

          <section className="box p-4">
            <h3 className="font-bold mb-1">حجم العرض</h3>
            <p className="text-[12.5px] text-muted mb-3">«تلقائي» يضبط أحجام الشاشات والكائنات حسب شاشة الجهاز. يمكنك أيضاً استخدام Ctrl مع + أو −.</p>
            <div className="flex flex-wrap gap-1.5">
              {[['auto', 'تلقائي'], ['0.8', '80%'], ['0.9', '90%'], ['1', '100%'], ['1.1', '110%'], ['1.25', '125%'], ['1.4', '140%']].map(([k, l]) => (
                <button key={k} onClick={() => pickZoom(k)} className={`tag h-8 !px-3.5 border ${zoom === k ? 'bg-accent text-accent-ink border-transparent' : 'border-line text-muted hover:text-ink'}`}>{l}</button>
              ))}
            </div>
          </section>
          <section className="box p-4">
            <h3 className="font-bold mb-1">النسخ الاحتياطي</h3>
            <p className="text-[13px] text-muted mb-4">احفظ نسخة من قاعدة البيانات على قرص خارجي بشكل دوري.</p>
            <div className="flex gap-2">
              <button className="can-edit btn btn-main" onClick={backup}><DatabaseBackup size={17} />حفظ نسخة احتياطية</button>
              <button className="can-edit btn" onClick={restore}><Upload size={17} />استرجاع نسخة</button>
            </div>
            {path && <p className="text-[12px] text-muted mt-4 selectable" dir="ltr">{path}</p>}
          </section>
        </div>
      </div>}
      {custom && <Appearance look={look} onClose={() => setCustom(false)} onSave={(c) => { choose({ custom: c }); setCustom(false); say('حُفظ تخصيص الواجهة لهذه الورشة'); }} />}
    </Page>
  );
}
