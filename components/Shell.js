'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from './AuthProvider';
import { HOMESTAY_NAME } from '@/lib/config';

export default function Shell({ children, admin = false }) {
  const { loading, session, profile, error, signOut, demo } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    if (!session) router.replace('/login');
    else if (admin && profile && profile.role !== 'admin') router.replace('/');
  }, [loading, session, profile, admin, router]);

  if (loading || !session) return <div className="center muted">Memuatkan…</div>;

  if (error || !profile) {
    return (
      <div className="container">
        <div className="alert error">{error || 'Profil tidak dijumpai.'}</div>
        <button className="btn" onClick={signOut}>Log keluar</button>
      </div>
    );
  }

  if (admin && profile.role !== 'admin') return null;

  const links = [
    { href: '/', label: 'Semak & Book' },
    { href: '/bookings', label: 'Booking Saya' },
  ];
  if (profile.role === 'admin') {
    links.push(
      { href: '/admin', label: 'Semua Booking' },
      { href: '/admin/commission', label: 'Komisen' },
      { href: '/admin/pricing', label: 'Harga' },
      { href: '/admin/customers', label: 'Customer' },
      { href: '/admin/agents', label: 'Agent' }
    );
  }

  return (
    <>
      <header className="topbar">
        <div className="brand">{HOMESTAY_NAME}</div>
        <div className="user">
          {profile.full_name} ·{' '}
          <button className="link" onClick={signOut}>Keluar</button>
        </div>
      </header>
      <nav className="tabs">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={pathname === l.href ? 'tab active' : 'tab'}>
            {l.label}
          </Link>
        ))}
      </nav>
      {demo && (
        <div className="alert warn" style={{ margin: 0, borderRadius: 0, textAlign: 'center' }}>
          <b>MOD DEMO</b> · data contoh sahaja. Masukkan key Supabase &amp; Google dalam Netlify untuk guna sebenar.
        </div>
      )}
      <main className="container">{children}</main>
    </>
  );
}
