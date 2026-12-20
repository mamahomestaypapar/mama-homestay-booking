'use client';

import { useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import { api } from '@/lib/api';
import { formatDate, formatRM } from '@/lib/dates';
import Loading from '@/components/Loading';

export default function CustomersPage() {
  return (
    <Shell admin>
      <Customers />
    </Shell>
  );
}

function Customers() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    api('/api/customers')
      .then((r) => setList(r.customers))
      .catch((e) => setError(e.message));
  }, []);

  const q = query.trim().toLowerCase();
  const shown = (list || []).filter((c) => !q || c.name.toLowerCase().includes(q) || c.phone.includes(q.replace(/\D/g, '') || q));

  return (
    <>
      <h1>Pelanggan</h1>
      <input placeholder="Cari nama / telefon" value={query} onChange={(e) => setQuery(e.target.value)} style={{ marginBottom: 12 }} />

      {error && <div className="alert error">{error}</div>}
      {!list && !error && <Loading />}
      {list && <p className="small muted">{list.length} pelanggan direkodkan.</p>}
      {list && shown.length === 0 && <p className="muted">Tiada pelanggan.</p>}

      {shown.map((c) => (
        <div key={c.id} className="card">
          <div className="bk-head">
            <div>
              <div className="bk-name">{c.name}</div>
              <div className="small muted">+{c.phone}</div>
            </div>
            <a className="btn wa sm" href={`https://wa.me/${c.phone}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          </div>
          <div className="bk-meta">
            <div><span>Jumlah tempahan:</span> {c.total}</div>
            <div><span>Disahkan:</span> {c.confirmed}</div>
            <div><span>Jumlah belanja:</span> {formatRM(c.spent)}</div>
            <div><span>Kali terakhir menginap:</span> {c.lastStay ? formatDate(c.lastStay) : '-'}</div>
          </div>
        </div>
      ))}
    </>
  );
}
