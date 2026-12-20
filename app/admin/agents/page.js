'use client';

import { useCallback, useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import { api } from '@/lib/api';
import Loading from '@/components/Loading';

export default function AgentsPage() {
  return (
    <Shell admin>
      <Agents />
    </Shell>
  );
}

const EMPTY = { fullName: '', email: '', phone: '', password: '' };

function Agents() {
  const [agents, setAgents] = useState(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api('/api/agents');
      setAgents(res.agents);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function create(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api('/api/agents', { method: 'POST', body: form });
      setMsg({
        type: 'ok',
        text: `Akaun ${form.email} dicipta. Beri email & kata laluan ini kepada ejen untuk log masuk.`,
      });
      setForm(EMPTY);
      load();
    } catch (e2) {
      setMsg({ type: 'error', text: e2.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Urus ejen</h1>

      <form className="card" onSubmit={create}>
        <h2>Tambah ejen baharu</h2>
        <label htmlFor="an">Nama</label>
        <input id="an" required value={form.fullName} onChange={set('fullName')} />
        <label htmlFor="ae">Email (untuk login)</label>
        <input id="ae" type="email" required value={form.email} onChange={set('email')} autoComplete="off" />
        <label htmlFor="ap">No. telefon</label>
        <input id="ap" type="tel" value={form.phone} onChange={set('phone')} />
        <label htmlFor="apw">Kata laluan (min 8 aksara)</label>
        <input id="apw" type="text" required minLength={8} value={form.password} onChange={set('password')} autoComplete="off" />
        {msg && <div className={`alert ${msg.type}`}>{msg.text}</div>}
        <button className="btn primary block mt" disabled={busy}>{busy ? 'Mencipta…' : 'Cipta akaun ejen'}</button>
      </form>

      {error && <div className="alert error">{error}</div>}
      {!agents && !error && <Loading />}
      {agents?.map((a) => (
        <AgentRow key={a.id} agent={a} onChanged={load} />
      ))}
    </>
  );
}

function AgentRow({ agent: a, onChanged }) {
  const [pw, setPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  async function patch(body, okText) {
    setBusy(true);
    setMsg(null);
    try {
      await api(`/api/agents/${a.id}`, { method: 'PATCH', body });
      setMsg({ type: 'ok', text: okText });
      setPw('');
      setShowPw(false);
      onChanged();
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <div className="bk-head">
        <div>
          <div className="bk-name">{a.full_name}</div>
          <div className="small muted">{a.email}{a.phone ? ` · ${a.phone}` : ''}</div>
        </div>
        <div className="row">
          {a.role === 'admin' && <span className="badge CONFIRMED">ADMIN</span>}
          <span className={`badge ${a.active ? 'CONFIRMED' : 'CANCELLED'}`}>{a.active ? 'AKTIF' : 'TIDAK AKTIF'}</span>
        </div>
      </div>

      {msg && <div className={`alert ${msg.type}`}>{msg.text}</div>}

      {showPw && (
        <div className="mt">
          <label>Kata laluan baharu</label>
          <div className="row">
            <input className="grow" style={{ width: 'auto' }} type="text" value={pw} onChange={(e) => setPw(e.target.value)} minLength={8} />
            <button className="btn primary sm" disabled={busy || pw.length < 8} onClick={() => patch({ password: pw }, 'Kata laluan ditukar.')}>
              Simpan
            </button>
          </div>
        </div>
      )}

      {a.role !== 'admin' && (
        <div className="bk-actions">
          <button className="btn sm" onClick={() => setShowPw((s) => !s)}>{showPw ? 'Tutup' : 'Tukar kata laluan'}</button>
          {a.active ? (
            <button className="btn danger sm" disabled={busy} onClick={() => patch({ active: false }, 'Akaun dinyahaktifkan.')}>
              Nyahaktif
            </button>
          ) : (
            <button className="btn success sm" disabled={busy} onClick={() => patch({ active: true }, 'Akaun diaktifkan semula.')}>
              Aktifkan
            </button>
          )}
        </div>
      )}
    </div>
  );
}
