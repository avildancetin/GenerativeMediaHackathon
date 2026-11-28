import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { KeyRound, Pencil, Plus, X } from 'lucide-react';
import type { Api } from '../api/client';
import type { CreateUserRequest, User } from '../types/contract';
import { DEPARTMENT_IDS, type DepartmentId } from '../types/proposed';
import { DEPARTMENT_LABELS, DEPARTMENT_SHORT } from '../lib/departments';
import { formatDateTime } from '../lib/format';
import { card, iconButton, primaryButton, secondaryButton } from '../lib/ui';

/** What the admin picks when creating or editing an account. Maps onto role + department. */
type Kind = 'department' | 'coordinator' | 'staff';
const KIND_LABELS: Record<Kind, string> = { department: 'Birim hesabı', coordinator: 'Koordinatör', staff: 'Personel' };
const KIND_HINTS: Record<Kind, string> = {
  department: 'Yalnızca kendi birimine atanan işleri görür; çözer veya geri gönderir.',
  coordinator: 'Tüm işleri görür, birimlere atar, önemi ve durumu değiştirir.',
  staff: 'Birimi olmayan saha personeli: işlerin durumunu değiştirebilir.',
};
const PASSWORD_MIN = 8;

const kindOf = (u: User): Kind => (u.role === 'coordinator' ? 'coordinator' : u.department ? 'department' : 'staff');
const toRequest = (kind: Kind, department: DepartmentId) =>
  kind === 'department' ? { role: 'staff' as const, department } : { role: kind, department: null };

const field = 'h-10 w-full rounded-xl border border-line bg-subtle px-3 text-[13.5px] outline-none placeholder:text-ink-3 focus:border-line-strong focus:bg-surface';

/** Account management for the admin (Yönetici): coordinators, department accounts, plain staff. */
export function AccountsPanel({ api, currentEmail, onClose }: { api: Api; currentEmail: string; onClose: () => void }) {
  const [users, setUsers] = useState<User[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<{ id: string; mode: 'edit' | 'password' } | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api.listUsers().then(
      (list) => !cancelled && (setUsers(list), setError(null)),
      (e: Error) => !cancelled && setError(e.message),
    );
    return () => {
      cancelled = true;
    };
  }, [api, version]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, [onClose]);

  const done = (message: string) => {
    setCreating(false);
    setEditing(null);
    setFlash(message);
    setVersion((v) => v + 1);
  };

  const order: Record<string, number> = { admin: 0, coordinator: 1, staff: 2 };
  const sorted = [...(users ?? [])].sort(
    (a, b) => order[a.role]! - order[b.role]! || (a.department ? 0 : 1) - (b.department ? 0 : 1) || a.displayName.localeCompare(b.displayName, 'tr'),
  );

  return (
    <div className="fixed inset-0 z-[1200] grid place-items-center bg-[rgb(16_24_40/0.28)] p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section role="dialog" aria-label="Hesap yönetimi" className={`${card} pop-in flex max-h-[88vh] w-[820px] max-w-full flex-col overflow-hidden`}>
        <header className="flex items-start gap-3 px-5 pb-3 pt-4">
          <div className="min-w-0 flex-1">
            <h2 className="m-0 text-[17px] font-semibold tracking-tight">Hesap yönetimi</h2>
            <p className="m-0 mt-0.5 text-[12.5px] text-ink-3">Koordinatörleri, birim hesaplarını ve personeli buradan yönetin.</p>
          </div>
          {!creating && (
            <button type="button" className={`${primaryButton} h-9`} onClick={() => { setCreating(true); setEditing(null); setFlash(null); }}>
              <Plus size={15} /> Yeni hesap
            </button>
          )}
          <button type="button" className={iconButton} onClick={onClose} aria-label="Kapat">
            <X size={18} />
          </button>
        </header>

        <div className="soft-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-5">
          {flash && <p className="m-0 mb-3 rounded-xl bg-[#e9f7ef] px-3 py-2 text-[12.5px] text-[#2c6e47]" role="status">{flash}</p>}
          {error && <p className="m-0 mb-3 rounded-xl bg-[#fdeced] px-3 py-2 text-[12.5px] text-[#c4343a]">{error}</p>}
          {creating && <CreateForm api={api} onCancel={() => setCreating(false)} onDone={(u) => done(`${u.displayName} hesabı oluşturuldu.`)} />}

          {!users ? (
            <p className="m-0 py-8 text-center text-[13px] text-ink-3">{error ? '' : 'Yükleniyor…'}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {sorted.map((u) => {
                const me = u.email === currentEmail;
                const locked = u.role === 'admin';
                const open = editing?.id === u.id ? editing.mode : null;
                return (
                  <li key={u.id} className="rounded-xl border border-line">
                    <div className="flex items-center gap-3 px-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[13.5px] font-semibold">{u.displayName}</span>
                          {me && <span className="rounded-full bg-hover px-1.5 text-[10.5px] font-semibold text-ink-2">Siz</span>}
                        </div>
                        <div className="truncate text-[12px] text-ink-3">{u.email} · {formatDateTime(u.createdAt)}</div>
                      </div>
                      <KindBadge user={u} />
                      {!locked && (
                        <div className="flex shrink-0 gap-1">
                          <SmallButton active={open === 'edit'} onClick={() => { setEditing(open === 'edit' ? null : { id: u.id, mode: 'edit' }); setCreating(false); setFlash(null); }}>
                            <Pencil size={13} /> Düzenle
                          </SmallButton>
                          <SmallButton active={open === 'password'} onClick={() => { setEditing(open === 'password' ? null : { id: u.id, mode: 'password' }); setCreating(false); setFlash(null); }}>
                            <KeyRound size={13} /> Şifre
                          </SmallButton>
                        </div>
                      )}
                    </div>
                    {open === 'edit' && <EditForm api={api} user={u} onCancel={() => setEditing(null)} onDone={() => done('Hesap güncellendi. Türü değiştiyse kullanıcının oturumu kapatıldı.')} />}
                    {open === 'password' && <PasswordForm api={api} user={u} onCancel={() => setEditing(null)} onDone={() => done(`${u.displayName} için yeni şifre kaydedildi; hesabın tüm oturumları kapatıldı.`)} />}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

function KindBadge({ user }: { user: User }) {
  const text = user.role === 'admin' ? 'Yönetici' : user.role === 'coordinator' ? 'Koordinatör' : user.department ? `Birim · ${DEPARTMENT_SHORT[user.department]}` : 'Personel';
  const tone = user.role === 'admin' ? 'bg-primary text-white' : user.department ? 'bg-[#eef3ff] text-blue' : 'bg-hover text-ink-2';
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${tone}`}>{text}</span>;
}

function SmallButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[12px] font-medium transition-colors ${active ? 'bg-primary text-white' : 'text-ink-2 hover:bg-hover hover:text-ink'}`}
    >
      {children}
    </button>
  );
}

function KindPicker({ kind, department, onKind, onDepartment }: { kind: Kind; department: DepartmentId; onKind: (k: Kind) => void; onDepartment: (d: DepartmentId) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-hover p-1" role="radiogroup" aria-label="Hesap türü">
        {(Object.keys(KIND_LABELS) as Kind[]).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => onKind(k)}
            className={`h-8 rounded-lg text-[12.5px] font-semibold ${kind === k ? 'bg-surface text-ink shadow-soft' : 'text-ink-2 hover:text-ink'}`}
          >
            {KIND_LABELS[k]}
          </button>
        ))}
      </div>
      <p className="m-0 text-[11.5px] text-ink-3">{KIND_HINTS[kind]}</p>
      {kind === 'department' && (
        <select value={department} onChange={(e) => onDepartment(e.target.value as DepartmentId)} className={field} aria-label="Birim">
          {DEPARTMENT_IDS.map((d) => (
            <option key={d} value={d}>{DEPARTMENT_LABELS[d]}</option>
          ))}
        </select>
      )}
    </div>
  );
}

function useSubmit(action: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return { busy, error, submit };
}

function FormShell({ title, error, busy, submitLabel, onCancel, onSubmit, children }: {
  title?: string;
  error: string | null;
  busy: boolean;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (e: FormEvent) => void;
  children: ReactNode;
}) {
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3 border-t border-line px-3 py-3" noValidate>
      {title && <div className="text-[14px] font-semibold">{title}</div>}
      {children}
      {error && <p className="m-0 rounded-lg bg-[#fdeced] px-3 py-2 text-[12.5px] text-[#c4343a]" role="alert">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={`${secondaryButton} h-9`}>Vazgeç</button>
        <button type="submit" disabled={busy} className={`${primaryButton} h-9 disabled:opacity-60`}>{busy ? 'Kaydediliyor…' : submitLabel}</button>
      </div>
    </form>
  );
}

function CreateForm({ api, onCancel, onDone }: { api: Api; onCancel: () => void; onDone: (u: User) => void }) {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [kind, setKind] = useState<Kind>('department');
  const [department, setDepartment] = useState<DepartmentId>('fen_isleri');
  const { busy, error, submit } = useSubmit(async () => {
    if (password.length < PASSWORD_MIN) throw new Error(`Şifre en az ${PASSWORD_MIN} karakter olmalı.`);
    const req: CreateUserRequest =
      kind === 'department'
        ? { email, password, displayName: displayName || DEPARTMENT_LABELS[department], role: 'staff', department }
        : { email, password, displayName, role: kind };
    onDone(await api.createUser(req));
  });
  return (
    <div className="mb-3 rounded-xl border border-line-strong">
      <FormShell title="Yeni hesap" error={error} busy={busy} submitLabel="Hesabı oluştur" onCancel={onCancel} onSubmit={submit}>
        <KindPicker kind={kind} department={department} onKind={setKind} onDepartment={setDepartment} />
        <div className="grid grid-cols-2 gap-2">
          <input className={field} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder={kind === 'department' ? DEPARTMENT_LABELS[department] : 'Ad soyad'} aria-label="Görünen ad" />
          <input className={field} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ornek@belediye.bel.tr" aria-label="E-posta" autoComplete="off" />
          <input className={`${field} col-span-2`} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={`Geçici şifre (en az ${PASSWORD_MIN} karakter)`} aria-label="Şifre" autoComplete="new-password" />
        </div>
      </FormShell>
    </div>
  );
}

function EditForm({ api, user, onCancel, onDone }: { api: Api; user: User; onCancel: () => void; onDone: () => void }) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [kind, setKind] = useState<Kind>(kindOf(user));
  const [department, setDepartment] = useState<DepartmentId>(user.department ?? 'fen_isleri');
  const { busy, error, submit } = useSubmit(async () => {
    const typeChanged = kind !== kindOf(user) || (kind === 'department' && department !== user.department);
    await api.updateUser(user.id, { displayName, ...(typeChanged ? toRequest(kind, department) : {}) });
    onDone();
  });
  return (
    <FormShell error={error} busy={busy} submitLabel="Kaydet" onCancel={onCancel} onSubmit={submit}>
      <input className={field} value={displayName} onChange={(e) => setDisplayName(e.target.value)} aria-label="Görünen ad" />
      <KindPicker kind={kind} department={department} onKind={setKind} onDepartment={setDepartment} />
    </FormShell>
  );
}

function PasswordForm({ api, user, onCancel, onDone }: { api: Api; user: User; onCancel: () => void; onDone: () => void }) {
  const [password, setPassword] = useState('');
  const { busy, error, submit } = useSubmit(async () => {
    if (password.length < PASSWORD_MIN) throw new Error(`Şifre en az ${PASSWORD_MIN} karakter olmalı.`);
    await api.resetPassword(user.id, password);
    onDone();
  });
  return (
    <FormShell error={error} busy={busy} submitLabel="Şifreyi kaydet" onCancel={onCancel} onSubmit={submit}>
      <input className={field} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={`Yeni şifre (en az ${PASSWORD_MIN} karakter)`} aria-label="Yeni şifre" autoComplete="new-password" autoFocus />
      <p className="m-0 text-[11.5px] text-ink-3">Kaydedince bu hesabın tüm oturumları kapanır.</p>
    </FormShell>
  );
}
