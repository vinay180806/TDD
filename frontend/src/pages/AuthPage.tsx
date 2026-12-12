import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

interface Props {
  mode: 'login' | 'register';
}

/** Combined login / registration screen with a branded side panel. */
export function AuthPage({ mode }: Props) {
  const isLogin = mode === 'login';
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isLogin && form.password.length < 8) return setError('Password must be at least 8 characters');
    setBusy(true);
    try {
      if (isLogin) await login(form.email, form.password);
      else await register(form.name, form.email, form.password);
      const from = (location.state as { from?: string } | null)?.from ?? '/';
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-[calc(100vh-64px)] lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-violet-700 via-purple-700 to-fuchsia-600 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" aria-hidden />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-fuchsia-400/20 blur-3xl" aria-hidden />
        <div className="relative">
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-violet-200">TicketHive</p>
          <h1 className="mt-6 text-5xl font-extrabold leading-tight">
            Your front-row seat
            <br />
            to everything live.
          </h1>
          <p className="mt-6 max-w-md text-lg text-violet-100">
            Concerts, conferences, sports and theatre — discover what’s on and book in seconds.
          </p>
        </div>
        <div className="relative flex gap-3 text-4xl" aria-hidden>
          🎵 🎤 🏟️ 🎭 🎉
        </div>
      </aside>

      <main className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <h2 className="text-3xl font-extrabold text-slate-900">{isLogin ? 'Welcome back' : 'Create your account'}</h2>
          <p className="mt-2 text-slate-500">
            {isLogin ? 'Log in to browse and book events.' : 'It takes less than a minute.'}
          </p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            {!isLogin && (
              <label className="block">
                <span className="label">Full name</span>
                <input className="input" required autoComplete="name" value={form.name} onChange={set('name')} />
              </label>
            )}
            <label className="block">
              <span className="label">Email</span>
              <input type="email" className="input" required autoComplete="email" value={form.email} onChange={set('email')} />
            </label>
            <label className="block">
              <span className="label">Password</span>
              <input
                type="password"
                className="input"
                required
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                value={form.password}
                onChange={set('password')}
              />
              {!isLogin && <span className="mt-1 block text-xs text-slate-500">At least 8 characters.</span>}
            </label>

            {error && (
              <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </p>
            )}

            <button type="submit" disabled={busy} className="btn-primary w-full py-3">
              {busy ? 'Please wait…' : isLogin ? 'Log in' : 'Create account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            {isLogin ? 'New to TicketHive? ' : 'Already have an account? '}
            <Link to={isLogin ? '/register' : '/login'} className="font-semibold text-violet-700 hover:underline">
              {isLogin ? 'Create an account' : 'Log in'}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
