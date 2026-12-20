'use client';

import { useCallback, useEffect, useState } from 'react';
import BookingCard from './BookingCard';
import { api } from '@/lib/api';
import Loading from './Loading';

const FILTERS = [
  { key: '', label: 'Semua' },
  { key: 'HOLD', label: 'Di-lock' },
  { key: 'CONFIRMED', label: 'Disahkan' },
  { key: 'EXPIRED', label: 'Tamat' },
  { key: 'CANCELLED', label: 'Batal' },
];

export default function BookingList({ scope }) {
  const isAdmin = scope === 'all';
  const [status, setStatus] = useState('');
  const [bookings, setBookings] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const params = new URLSearchParams();
      if (isAdmin) params.set('scope', 'all');
      const res = await api(`/api/bookings?${params}`);
      setBookings(res.bookings);
    } catch (e) {
      setError(e.message);
    }
  }, [isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  const q = query.trim().toLowerCase();
  const list = (bookings || []).filter(
    (b) =>
      (!status || b.status === status) &&
      (!q ||
        b.customer_name.toLowerCase().includes(q) ||
        b.customer_phone.includes(q) ||
        (b.agent_name || '').toLowerCase().includes(q))
  );

  const count = (s) => (bookings || []).filter((b) => b.status === s).length;

  return (
    <>
      <div className="row between">
        <h1>{isAdmin ? 'Semua tempahan' : 'Tempahan saya'}</h1>
        <button className="btn sm" onClick={load}>↻ Muat semula</button>
      </div>

      {isAdmin && bookings && (
        <div className="stats">
          <div className="stat"><b>{count('HOLD')}</b><span>Di-lock</span></div>
          <div className="stat"><b>{count('CONFIRMED')}</b><span>Disahkan</span></div>
          <div className="stat"><b>{count('EXPIRED')}</b><span>Tamat</span></div>
        </div>
      )}

      <div className="chips">
        {FILTERS.map((f) => (
          <button key={f.key} className={`chip ${status === f.key ? 'active' : ''}`} onClick={() => setStatus(f.key)}>
            {f.label}
          </button>
        ))}
      </div>

      <input
        placeholder={isAdmin ? 'Cari nama / telefon / ejen' : 'Cari nama / telefon'}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        style={{ marginBottom: 12 }}
      />

      {error && <div className="alert error">{error}</div>}
      {!bookings && !error && <Loading />}
      {bookings && list.length === 0 && <p className="muted">Tiada tempahan.</p>}

      {list.map((b) => (
        <BookingCard key={b.id} booking={b} isAdmin={isAdmin} onChanged={load} />
      ))}
    </>
  );
}
