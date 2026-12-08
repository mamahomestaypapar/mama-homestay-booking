'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSupabase } from '@/lib/supabaseClient';
import { useAuth } from '@/components/AuthProvider';
import { HOMESTAY_NAME } from '@/lib/config';

export default function LoginPage() {
  const router = useRouter();
  const { session, loading, notConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!loading && session) router.replace('/');
  }, [loading, session, router]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    if (!getSupabase()) {
      setBusy(false);
      setError('Setup belum lengkap: key Supabase belum dimasukkan dalam Netlify.');
      return;
    }
    const { error: err } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) {
      setError(/invalid/i.test(err.message) ? 'Email atau password salah.' : err.message);
      return;
    }
    router.replace('/');
  }

  return (
    <div className="login-wrap">
      <h1>{HOMESTAY_NAME}</h1>
      <p className="muted" style={{ textAlign: 'center' }}>Log masuk agent</p>
      {notConfigured && (
        <div className="alert warn">
          <strong>Setup belum lengkap</strong>
          Masukkan environment variables (Supabase &amp; Google) dalam Netlify, kemudian deploy semula.
        </div>
      )}
      <form className="card" onSubmit={submit}>
        <label htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <div className="alert error">{error}</div>}
        <button className="btn primary block mt2" disabled={busy}>{busy ? 'Sedang log masuk…' : 'Log masuk'}</button>
      </form>
      <p className="muted small" style={{ textAlign: 'center' }}>Lupa password? Hubungi admin.</p>
    </div>
  );
}
