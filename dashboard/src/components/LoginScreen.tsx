import { useState, type FormEvent } from 'react';
import { LogIn, MapPinned } from 'lucide-react';
import { API_URL, login } from '../api/client';
import type { User } from '../types/contract';
import { card, primaryButton } from '../lib/ui';

const inputClass =
  'h-10 w-full rounded-xl border border-line bg-surface px-3 text-[13.5px] outline-none transition-colors placeholder:text-ink-3 focus:border-ink';

/** Staff login. Staff accounts are created by an admin; there is no sign-up here. */
export function LoginScreen({ onLogin }: { onLogin: (user: User) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onLogin(await login(email.trim(), password));
    } catch (err) {
      // The backend already sends Turkish messages ("E-posta veya şifre hatalı.").
      setError((err as Error).message || 'Giriş yapılamadı.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid h-screen place-items-center bg-canvas px-4">
      <form onSubmit={submit} className={`${card} pop-in flex w-full max-w-[380px] flex-col gap-4 p-6`} aria-label="Personel girişi">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-white">
            <MapPinned size={19} strokeWidth={2} />
          </div>
          <div>
            <h1 className="m-0 text-[17px] font-semibold tracking-tight">CivicLens</h1>
            <p className="m-0 text-[12.5px] text-ink-2">Belediye konsolu · personel girişi</p>
          </div>
        </div>

        <label className="flex flex-col gap-1.5 text-[12.5px] font-medium text-ink-2">
          E-posta
          <input
            className={inputClass}
            type="email"
            autoComplete="username"
            required
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ad.soyad@belediye.gov.tr"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-[12.5px] font-medium text-ink-2">
          Şifre
          <input
            className={inputClass}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        {error && (
          <p role="alert" className="m-0 rounded-xl bg-[#fdeced] px-3 py-2 text-[12.5px] text-[#c4343a]">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy} className={`${primaryButton} disabled:opacity-60`}>
          <LogIn size={16} /> {busy ? 'Giriş yapılıyor…' : 'Giriş yap'}
        </button>

        <p className="m-0 text-[11.5px] leading-relaxed text-ink-3">
          Personel hesapları yönetici tarafından açılır. Sunucu: <span className="font-mono">{API_URL}</span>
        </p>
      </form>
    </div>
  );
}
