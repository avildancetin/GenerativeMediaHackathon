import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import { MapContainer, TileLayer } from 'react-leaflet';
import { ArrowRight, Building2, Eye, EyeOff, Layers, Loader2, Lock, Mail, MapPinned, ShieldCheck } from 'lucide-react';
import { ACCOUNTS, BACKEND_DEMO_ACCOUNTS, BACKEND_DEMO_PASSWORD, DEMO_PASSWORD, EMAIL_PATTERN, signIn, type Session } from '../auth/session';
import { detectDataMode, type DataMode } from '../api/client';
import { DEPARTMENT_SHORT } from '../lib/departments';
import { card, primaryButton } from '../lib/ui';

const FEATURES = [
  { icon: ShieldCheck, title: 'AI ile doğrulanmış ihbarlar', text: 'Her fotoğraf kontrol edilir, kategorisi ve önemi saniyeler içinde belirlenir.' },
  { icon: Layers, title: 'Kopyalar otomatik birleşir', text: 'Aynı sorunun on ihbarı tek bir iş kaydına dönüşür.' },
  { icon: Building2, title: 'Doğru birime tek tıkla', text: 'Sistem sorumlu birimi önerir; iş, birimin listesine anında düşer.' },
];

const field =
  'flex h-11 items-center gap-2.5 rounded-xl border bg-subtle px-3 transition-colors focus-within:bg-surface';

export function LoginScreen({ onSignedIn, notice }: { onSignedIn: (s: Session) => void; notice?: string | null }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [touched, setTouched] = useState({ email: false, password: false });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [mode, setMode] = useState<DataMode | null>(null);

  useEffect(() => {
    let cancelled = false;
    detectDataMode()
      .then((d) => !cancelled && setMode(d.mode))
      .catch(() => !cancelled && setMode('api'));
    return () => { cancelled = true; };
  }, []);

  const quickAccounts =
    mode === 'api'
      ? BACKEND_DEMO_ACCOUNTS.map((a) => ({ email: a.email, label: a.label, password: BACKEND_DEMO_PASSWORD }))
      : ACCOUNTS.map((a) => ({
          email: a.email,
          label: a.role.kind === 'admin' ? 'Koordinatör (admin)' : DEPARTMENT_SHORT[a.role.department],
          password: DEMO_PASSWORD,
        }));

  const emailError = touched.email && !EMAIL_PATTERN.test(email.trim()) ? 'Geçerli bir e-posta adresi girin.' : null;
  const passwordError = touched.password && !password ? 'Şifrenizi girin.' : null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched({ email: true, password: true });
    if (!EMAIL_PATTERN.test(email.trim()) || !password) return;
    setSubmitting(true);
    setError(null);
    try {
      onSignedIn(await signIn(email, password, remember));
    } catch (err) {
      setError((err as Error).message);
      setSubmitting(false);
    }
  };

  const fillAccount = (accountEmail: string, accountPassword: string) => {
    setEmail(accountEmail);
    setPassword(accountPassword);
    setTouched({ email: false, password: false });
    setError(null);
  };

  const trackCaps = (e: KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState?.('CapsLock') ?? false);

  return (
    <div className="relative flex h-screen overflow-hidden bg-canvas">
      {/* Decorative, non-interactive map backdrop */}
      <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
        <MapContainer
          center={[41.064, 29.008]}
          zoom={14}
          className="isolate h-full w-full"
          zoomControl={false}
          attributionControl={false}
          dragging={false}
          scrollWheelZoom={false}
          doubleClickZoom={false}
          keyboard={false}
          touchZoom={false}
        >
          <TileLayer className="base-tiles" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} />
        </MapContainer>
        <div className="absolute inset-0 z-[500] bg-linear-to-r from-canvas via-canvas/75 to-canvas/0" />
        {/* A few soft "issue" pins for atmosphere */}
        {[
          ['62%', '30%', '#e5484d', 18],
          ['71%', '52%', '#f08a24', 14],
          ['58%', '64%', '#e9a426', 12],
          ['80%', '38%', '#8c939e', 10],
          ['76%', '72%', '#f08a24', 16],
          ['88%', '58%', '#e9a426', 11],
        ].map(([left, top, color, size], k) => (
          <span
            key={k}
            className="absolute z-[501] rounded-full ring-[3px] ring-white"
            style={{ left: left as string, top: top as string, width: size as number, height: size as number, background: color as string, boxShadow: '0 4px 14px rgb(16 24 40 / .18)' }}
          />
        ))}
      </div>

      <div className="relative z-10 grid w-full grid-cols-[minmax(420px,520px)_1fr] gap-10 px-14 py-10">
        <div className="flex flex-col">
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-white">
              <MapPinned size={19} />
            </span>
            <span className="leading-tight">
              <span className="block text-[15px] font-semibold tracking-tight">CivicLens</span>
              <span className="block text-[12px] text-ink-3">Belediye konsolu</span>
            </span>
          </div>

          <div className="flex flex-1 items-center">
            <form onSubmit={submit} noValidate className={`${card} pop-in w-full max-w-[420px] p-8`} aria-labelledby="login-title">
              <h1 id="login-title" className="m-0 text-[24px] font-semibold tracking-tight">Tekrar hoş geldiniz</h1>
              <p className="m-0 mt-1.5 text-[13.5px] text-ink-2">Koordinatör ya da birim hesabınızla giriş yapın.</p>
              {notice && <p className="m-0 mt-3 rounded-xl bg-[#fff4e5] px-3 py-2.5 text-[12.5px] text-[#8a4b08]" role="status">{notice}</p>}

              <div className="mt-7 flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="email" className="text-[12.5px] font-semibold text-ink-2">E-posta</label>
                  <div className={`${field} ${emailError ? 'border-[#e5484d]' : 'border-line focus-within:border-line-strong'}`}>
                    <Mail size={16} className="shrink-0 text-ink-3" />
                    <input
                      id="email"
                      type="email"
                      autoComplete="username"
                      autoFocus
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                      placeholder="birim@bel.tr"
                      aria-invalid={!!emailError}
                      aria-describedby={emailError ? 'email-error' : undefined}
                      className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-ink-3"
                    />
                  </div>
                  {emailError && <p id="email-error" className="m-0 text-[12px] text-[#c4343a]">{emailError}</p>}
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="password" className="text-[12.5px] font-semibold text-ink-2">Şifre</label>
                    <button type="button" onClick={() => setForgotOpen((o) => !o)} className="text-[12.5px] font-medium text-ink-2 hover:text-ink">
                      Şifremi unuttum
                    </button>
                  </div>
                  <div className={`${field} ${passwordError ? 'border-[#e5484d]' : 'border-line focus-within:border-line-strong'}`}>
                    <Lock size={16} className="shrink-0 text-ink-3" />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                      onKeyUp={trackCaps}
                      onKeyDown={trackCaps}
                      placeholder="••••••••"
                      aria-invalid={!!passwordError}
                      aria-describedby={passwordError ? 'password-error' : undefined}
                      className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-ink-3"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="grid h-7 w-7 place-items-center rounded-lg text-ink-3 hover:bg-hover hover:text-ink"
                      aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {passwordError && <p id="password-error" className="m-0 text-[12px] text-[#c4343a]">{passwordError}</p>}
                  {capsLock && !passwordError && <p className="m-0 text-[12px] text-[#94680a]">Caps Lock açık.</p>}
                </div>

                {forgotOpen && (
                  <p className="m-0 rounded-xl bg-subtle px-3 py-2.5 text-[12.5px] text-ink-2">
                    Şifre sıfırlama için belediyenizin bilgi işlem birimine başvurun.
                  </p>
                )}

                <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-ink-2">
                  <input type="checkbox" className="soft-check" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                  Bu bilgisayarda oturumumu açık tut
                </label>

                {error && <p className="m-0 rounded-xl bg-[#fdeced] px-3 py-2.5 text-[12.5px] text-[#c4343a]" role="alert">{error}</p>}

                <button type="submit" disabled={submitting} className={`${primaryButton} h-11 w-full text-[14px] disabled:opacity-70`}>
                  {submitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" /> Giriş yapılıyor…
                    </>
                  ) : (
                    <>
                      Giriş yap <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </div>

              {mode && (
                <div className="mt-6 border-t border-line pt-4">
                  <p className="m-0 text-[11.5px] font-semibold text-ink-2">
                    {mode === 'api' ? 'Demo hesapları (sunucu)' : 'Demo hesapları (çevrimdışı demo)'}
                  </p>
                  <p className="m-0 mt-0.5 text-[11.5px] text-ink-3">
                    {mode === 'api'
                      ? 'Sunucuya bağlı. Birine tıklayın, bilgiler otomatik dolsun.'
                      : 'Sunucu kapalı; panel test verisiyle açılır. Birim hesapları burada çalışır.'}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {quickAccounts.map((a) => {
                      const on = email.trim().toLocaleLowerCase('tr') === a.email;
                      return (
                        <button
                          key={a.email}
                          type="button"
                          onClick={() => fillAccount(a.email, a.password)}
                          title={a.email}
                          className={`rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                            on ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-ink-2 hover:bg-hover hover:text-ink'
                          }`}
                        >
                          {a.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </form>
          </div>

          <p className="m-0 text-[11.5px] text-ink-3">CivicLens · Belediye personeli içindir</p>
        </div>

        <div className="flex flex-col items-end justify-end gap-3 pb-6">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className={`${card} flex w-[340px] items-start gap-3 p-4`}>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-hover text-ink">
                <Icon size={17} />
              </span>
              <span>
                <span className="block text-[13.5px] font-semibold">{title}</span>
                <span className="block text-[12.5px] text-ink-2">{text}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
