import { useState } from 'react';
import { Plus, Pencil, Trash2, ShieldCheck, Clock } from 'lucide-react';
import { Page, Modal, Field, Input, useLoad, useUI } from '../components/ui.jsx';
import { call } from '../lib/api.js';
import { MODULES, LEVELS, ROLES } from '../lib/perms.js';
import { useData } from '../App.jsx';

const COLORS = ['#D97757', '#3D5A45', '#0E7490', '#7B1E3A', '#5E35B1', '#B7791F', '#37474F', '#C62828'];
const parse = (x, d) => { try { return JSON.parse(x); } catch { return d; } };

export default function Users() {
  const { user: me } = useData();
  const { say, confirm } = useUI();
  const [list, reload] = useLoad(() => call('users_list'), []);
  const [edit, setEdit] = useState(null);
  const del = async (u) => {
    if (!(await confirm(`حذف حساب «${u.name}»؟`))) return;
    call('user_delete', { id: u.id }).then(reload).catch((e) => say(e, true));
  };

  return (
    <Page title="المستخدمون والصلاحيات" sub="حسابات الدخول، ودور كل مستخدم، والأقسام والورش المسموح له بها"
      actions={<button className="btn btn-main" onClick={() => setEdit({ role: 'accountant', active: 1, color: COLORS[(list?.length ?? 0) % COLORS.length], workshops: '*' })}><Plus size={17} />مستخدم جديد</button>}>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-3 content-start overflow-auto">
        {list?.map((u) => {
          const p = parse(u.perms, {});
          const open = u.role === 'admin' ? MODULES.length : MODULES.filter(([k]) => (p[k] ?? 0) > 0).length;
          return (
            <article key={u.id} className={`box p-4 flex flex-col gap-3 ${u.active ? '' : 'opacity-55'}`}>
              <div className="flex items-center gap-3">
                <span className="w-12 h-12 rounded-full grid place-items-center text-white text-[19px] font-bold head" style={{ background: u.color }}>{u.name.trim()[0]}</span>
                <div className="flex-1 min-w-0">
                  <div className="font-bold truncate">{u.name}{u.id === me.id && <span className="text-muted font-normal text-[12px]"> (أنت)</span>}</div>
                  <div className="text-[12.5px] text-muted num" dir="ltr" style={{ textAlign: 'right' }}>@{u.username}</div>
                </div>
                {u.role === 'admin' && <ShieldCheck size={20} className="text-accent" />}
              </div>
              <div className="flex flex-wrap gap-1.5 text-[12px]">
                <span className="tag bg-soft text-accent">{ROLES[u.role]?.name || 'مخصص'}</span>
                <span className="tag bg-raise border border-line">{open} من {MODULES.length} أقسام</span>
                {!u.active && <span className="tag bg-bad/12 text-bad">موقوف</span>}
              </div>
              <div className="text-[12px] text-muted flex items-center gap-1.5"><Clock size={13} />آخر دخول: <span className="num">{u.last_login || 'لم يدخل بعد'}</span></div>
              <div className="flex gap-1 border-t border-line pt-2">
                <button className="btn btn-sm flex-1 justify-center" onClick={() => setEdit(u)}><Pencil size={14} />تعديل الصلاحيات</button>
                {u.id !== me.id && <button className="btn btn-ghost btn-sm text-bad" onClick={() => del(u)}><Trash2 size={15} /></button>}
              </div>
            </article>
          );
        })}
      </div>
      {edit && <UserForm item={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </Page>
  );
}

function UserForm({ item, onClose, onSaved }) {
  const { allWorkshops } = useData();
  const { say } = useUI();
  const [u, setU] = useState({ ...item });
  const [perms, setPerms] = useState(() => parse(item.perms, null) ?? { ...ROLES[item.role || 'accountant'].perms });
  const [wsAll, setWsAll] = useState(!item.workshops || item.workshops === '*');
  const [ws, setWs] = useState(() => (wsAll ? [] : parse(item.workshops, [])));
  const [pass, setPass] = useState('');
  const admin = u.role === 'admin';

  const role = (r) => { setU({ ...u, role: r }); if (ROLES[r]) setPerms({ ...ROLES[r].perms }); };
  const save = () => {
    if (!u.name?.trim() || !u.username?.trim()) return say('اكتب الاسم واسم المستخدم', true);
    if (!u.id && pass.length < 4) return say('كلمة المرور يجب أن تكون 4 أحرف على الأقل', true);
    const { last_login, ...clean } = u;
    call('user_save', { item: { ...clean, perms: JSON.stringify(perms), workshops: admin || wsAll ? '*' : JSON.stringify(ws), active: u.active ? 1 : 0 }, password: pass || null })
      .then(() => { say('حُفظ المستخدم'); onSaved(); }).catch((e) => say(e, true));
  };

  return (
    <Modal title={u.id ? `صلاحيات ${item.name}` : 'مستخدم جديد'} onClose={onClose} wide
      footer={<><button className="btn btn-main" onClick={save}>حفظ</button><button className="btn btn-x" onClick={onClose}>إلغاء</button></>}>
      <div className="grid grid-cols-[1fr_1.35fr] gap-6">
        <div className="flex flex-col gap-3.5">
          <Field label="الاسم *"><Input autoFocus value={u.name} onChange={(e) => setU({ ...u, name: e.target.value })} /></Field>
          <Field label="اسم المستخدم *"><input className="ctl" dir="ltr" value={u.username ?? ''} onChange={(e) => setU({ ...u, username: e.target.value.trim() })} /></Field>
          <Field label={u.id ? 'كلمة مرور جديدة (اتركها فارغة للإبقاء على الحالية)' : 'كلمة المرور *'}><input className="ctl" type="password" value={pass} onChange={(e) => setPass(e.target.value)} /></Field>
          <div><span className="lbl">لون الحساب</span>
            <div className="flex gap-2">{COLORS.map((c) => <button key={c} type="button" onClick={() => setU({ ...u, color: c })} className={`w-8 h-8 rounded-full transition ${u.color === c ? 'ring-2 ring-offset-2 ring-offset-bg ring-ink scale-110' : ''}`} style={{ background: c }} />)}</div></div>
          <label className="flex items-center gap-2 text-[13.5px] cursor-pointer"><input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={!!u.active} onChange={(e) => setU({ ...u, active: e.target.checked })} />الحساب فعّال</label>
          <div>
            <span className="lbl">الورش المسموح بها</span>
            <label className="flex items-center gap-2 text-[13.5px] cursor-pointer mb-1.5"><input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={admin || wsAll} disabled={admin} onChange={(e) => setWsAll(e.target.checked)} />كل الورش</label>
            {!admin && !wsAll && allWorkshops.map((w) => (
              <label key={w.id} className="flex items-center gap-2 text-[13.5px] cursor-pointer mr-5"><input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={ws.includes(w.id)}
                onChange={(e) => setWs(e.target.checked ? [...ws, w.id] : ws.filter((x) => x !== w.id))} />{w.name}</label>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <span className="lbl !mb-0">الدور</span>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(ROLES).map(([k, r]) => (
              <button key={k} type="button" onClick={() => role(k)} title={r.note}
                className={`box !shadow-none px-3 py-2 text-right transition ${u.role === k ? '!border-accent !bg-soft' : 'hover:!border-accent/50'}`}>
                <div className="font-semibold text-[13.5px]">{r.name}</div><div className="text-[11px] text-muted leading-snug">{r.note}</div>
              </button>
            ))}
          </div>
          {admin ? <p className="box !shadow-none p-4 text-muted text-[13.5px]">مدير النظام يملك كل الصلاحيات في كل الورش، ويدير المستخدمين.</p> : (
            <div className="box !shadow-none overflow-hidden">
              <table className="grid-t">
                <thead><tr><th>القسم</th>{LEVELS.map((l) => <th key={l} className="!text-center">{l}</th>)}</tr></thead>
                <tbody>
                  {MODULES.map(([k, l]) => (
                    <tr key={k}>
                      <td className="font-medium">{l}</td>
                      {LEVELS.map((_, n) => (
                        <td key={n} className="text-center">
                          <button type="button" onClick={() => { setPerms({ ...perms, [k]: n }); setU((o) => ({ ...o, role: 'custom' })); }}
                            className={`w-5 h-5 rounded-full border-2 transition ${(perms[k] ?? 0) === n ? 'border-accent bg-accent shadow-[inset_0_0_0_3px_var(--raise)]' : 'border-line hover:border-accent/60'}`} />
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <td className="font-medium">رؤية أسعار الشراء والأرباح</td>
                    <td colSpan={4} className="text-center">
                      <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={!!perms.profit}
                        onChange={(e) => { setPerms({ ...perms, profit: e.target.checked ? 1 : 0 }); setU((o) => ({ ...o, role: 'custom' })); }} />مسموح</label>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
          <p className="text-[12px] text-muted">«عرض» يسمح بالاطلاع فقط، و«تعديل» يضيف الإنشاء والتعديل، و«كاملة» تضيف الحذف.</p>
        </div>
      </div>
    </Modal>
  );
}
