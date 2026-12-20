'use client';

import { useCallback, useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import { api } from '@/lib/api';
import { formatDate, formatRM } from '@/lib/dates';
import Loading from '@/components/Loading';

export default function PricingPage() {
  return (
    <Shell admin>
      <Pricing />
    </Shell>
  );
}

const FIELDS = [
  { key: 'weekday', label: 'Harga hari biasa semalam (Isnin–Jumaat malam)', unit: 'RM' },
  { key: 'weekend', label: 'Harga hujung minggu semalam (Sabtu & Ahad malam)', unit: 'RM' },
  { key: 'paxThreshold', label: 'Bilangan tetamu tanpa caj (caj dikenakan selepas angka ini)', unit: 'orang' },
  { key: 'paxFee', label: 'Caj tetamu tambahan (seorang, sekali bagi setiap tempahan)', unit: 'RM' },
  { key: 'bookingFee', label: 'Deposit biasa (untuk lock tarikh)', unit: 'RM' },
  { key: 'bookingFeeEvent', label: 'Deposit untuk kenduri / majlis', unit: 'RM' },
  { key: 'min3to9', label: 'Harga minimum disyorkan semalam: 3–9 malam (paparan sahaja)', unit: 'RM' },
  { key: 'min10plus', label: 'Harga minimum disyorkan semalam: 10 malam ke atas (paparan sahaja)', unit: 'RM' },
  { key: 'commissionFull', label: 'Komisen jika ikut harga sistem', unit: '%' },
  { key: 'commissionReduced', label: 'Komisen jika bawah harga sistem', unit: '%' },
  { key: 'deepDiscount', label: 'Had diskaun besar (diskaun melebihi angka ini = komisen rendah)', unit: '%' },
  { key: 'commissionLow', label: 'Komisen jika diskaun melebihi had di atas', unit: '%' },
];

const EMPTY_SPECIAL = { name: '', startDate: '', endDate: '', price: '370' };

function Pricing() {
  const [settings, setSettings] = useState(null);
  const [specials, setSpecials] = useState([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(EMPTY_SPECIAL);
  const [spMsg, setSpMsg] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api('/api/pricing');
      setSettings(Object.fromEntries(Object.entries(res.settings).map(([k, v]) => [k, String(v)])));
      setSpecials(res.specialDates);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api('/api/pricing', { method: 'PUT', body: { settings } });
      setMsg({ type: 'ok', text: 'Tetapan harga disimpan. Berkuat kuasa serta-merta untuk tempahan baharu.' });
      load();
    } catch (e2) {
      setMsg({ type: 'error', text: e2.message });
    } finally {
      setBusy(false);
    }
  }

  async function addSpecial(e) {
    e.preventDefault();
    setSpMsg(null);
    try {
      await api('/api/special-dates', { method: 'POST', body: form });
      setForm(EMPTY_SPECIAL);
      setSpMsg({ type: 'ok', text: 'Tarikh khas ditambah.' });
      load();
    } catch (e2) {
      setSpMsg({ type: 'error', text: e2.message });
    }
  }

  async function removeSpecial(id) {
    setSpMsg(null);
    try {
      await api(`/api/special-dates?id=${id}`, { method: 'DELETE' });
      load();
    } catch (e2) {
      setSpMsg({ type: 'error', text: e2.message });
    }
  }

  if (error) return <div className="alert error">{error}</div>;
  if (!settings) return <Loading />;

  return (
    <>
      <h1>Tetapan harga</h1>

      <form className="card" onSubmit={save}>
        <h2>Harga & komisen</h2>
        {FIELDS.map((f) => (
          <div key={f.key}>
            <label htmlFor={f.key}>
              {f.label} ({f.unit})
            </label>
            <input
              id={f.key}
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              required
              value={settings[f.key]}
              onChange={(e) => setSettings((s) => ({ ...s, [f.key]: e.target.value }))}
            />
          </div>
        ))}
        <div className="small muted mt">
          Ejen boleh masukkan apa-apa harga. Harga minimum disyorkan hanya dipaparkan sebagai panduan (tiada untuk 1–2 malam).
        </div>
        {msg && <div className={`alert ${msg.type}`}>{msg.text}</div>}
        <button className="btn primary block mt" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan tetapan harga'}</button>
      </form>

      <div className="card">
        <h2>Tarikh khas</h2>
        <p className="small muted" style={{ marginTop: 0 }}>
          Cuti sekolah, Hari Raya, Krismas dan lain-lain. Setiap malam dalam julat ini guna harga tarikh khas
          (menggantikan harga weekday/weekend).
        </p>

        {specials.length === 0 && <p className="muted">Tiada tarikh khas.</p>}
        {specials.map((s) => (
          <div key={s.id} className="row between" style={{ borderBottom: '1px solid var(--line)', padding: '8px 0' }}>
            <div className="grow">
              <b>{s.name}</b>
              <div className="small muted">
                {formatDate(s.start_date)} – {formatDate(s.end_date)} · {formatRM(s.price)} semalam
              </div>
            </div>
            <button className="btn danger sm" onClick={() => removeSpecial(s.id)}>Padam</button>
          </div>
        ))}

        <form onSubmit={addSpecial} className="mt2">
          <h3>Tambah tarikh khas</h3>
          <label htmlFor="spn">Nama</label>
          <input id="spn" required placeholder="Cth: Cuti Tahun Baru Cina" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <div className="grid2">
            <div>
              <label htmlFor="sps">Malam pertama</label>
              <input id="sps" type="date" required value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} />
            </div>
            <div>
              <label htmlFor="spe">Malam terakhir</label>
              <input id="spe" type="date" required min={form.startDate || undefined} value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} />
            </div>
          </div>
          <label htmlFor="spp">Harga semalam (RM)</label>
          <input id="spp" type="number" inputMode="decimal" min="0" step="0.01" required value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} />
          {spMsg && <div className={`alert ${spMsg.type}`}>{spMsg.text}</div>}
          <button className="btn primary block mt">Tambah tarikh khas</button>
        </form>
      </div>
    </>
  );
}
