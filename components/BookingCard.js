'use client';

import { useState } from 'react';
import Countdown from './Countdown';
import { api } from '@/lib/api';
import { waLink } from '@/lib/whatsapp';
import { formatDate, formatDateTime, diffDays, formatRM } from '@/lib/dates';
import { STATUS_LABEL } from '@/lib/config';

const ACTION_LABEL = {
  CREATE: 'Tempahan dibuat (LOCK)',
  CONFIRM: 'Deposit diterima – DISAHKAN',
  CANCEL: 'Dibatalkan',
  EXPIRE: 'Tempoh lock tamat – tarikh dibuka semula',
  UPLOAD_RECEIPT: 'Resit dimuat naik',
};

export default function BookingCard({ booking: b, isAdmin, onChanged }) {
  const [busy, setBusy] = useState('');
  const [ask, setAsk] = useState('');
  const [msg, setMsg] = useState(null);
  const [receiptUrl, setReceiptUrl] = useState('');
  const [logs, setLogs] = useState(null);
  const [fee, setFee] = useState(String(b.booking_fee ?? ''));

  const nights = diffDays(b.check_in, b.check_out);
  const canConfirm = isAdmin && ['HOLD', 'EXPIRED'].includes(b.status);
  const canCancel = isAdmin ? ['HOLD', 'CONFIRMED'].includes(b.status) : b.status === 'HOLD';
  const canUpload = ['HOLD', 'CONFIRMED'].includes(b.status);

  async function run(name, fn) {
    setBusy(name);
    setMsg(null);
    try {
      const res = await fn();
      if (res?.warning) setMsg({ type: 'warn', text: res.warning });
      setAsk('');
      onChanged?.();
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    } finally {
      setBusy('');
    }
  }

  const confirm = () =>
    run('confirm', () => api(`/api/bookings/${b.id}/confirm`, { method: 'POST', body: { bookingFee: fee } }));

  const cancel = () => run('cancel', () => api(`/api/bookings/${b.id}/cancel`, { method: 'POST', body: {} }));

  async function upload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    await run('upload', () => api(`/api/bookings/${b.id}/receipt`, { method: 'POST', form }));
  }

  async function openReceipt() {
    setBusy('receipt');
    try {
      const { url } = await api(`/api/bookings/${b.id}/receipt`);
      setReceiptUrl(url);
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    } finally {
      setBusy('');
    }
  }

  async function toggleLogs() {
    if (logs) return setLogs(null);
    try {
      const res = await api(`/api/audit?bookingId=${b.id}`);
      setLogs(res.logs);
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    }
  }

  return (
    <div className="card">
      <div className="bk-head">
        <div>
          <div className="bk-name">{b.customer_name}</div>
          <div className="bk-dates">
            {formatDate(b.check_in)} → {formatDate(b.check_out)} · {nights} malam
          </div>
        </div>
        <span className={`badge ${b.status}`}>{STATUS_LABEL[b.status]}</span>
      </div>

      {b.status === 'HOLD' && (
        <div className="small">
          <Countdown until={b.hold_expires_at} />{' '}
          <span className="muted">(tamat {formatDateTime(b.hold_expires_at)})</span>
        </div>
      )}

      <div className="bk-meta">
        <div><span>Telefon:</span> {b.customer_phone}</div>
        <div><span>Tetamu:</span> {b.pax} orang</div>
        <div><span>Kereta:</span> {b.cars}</div>
        <div><span>Tujuan:</span> {b.purpose || '-'}</div>
        <div><span>Harga:</span> {formatRM(b.total_price)}</div>
        <div><span>Jumlah:</span> {formatRM(Number(b.total_price) + Number(b.booking_fee))}</div>
        <div><span>Deposit:</span> {formatRM(b.booking_fee)}</div>
        {isAdmin && <div><span>Ejen:</span> {b.agent_name || '-'}</div>}
        {isAdmin && b.system_price != null && (
          <div><span>Harga sistem:</span> {formatRM(b.system_price)}</div>
        )}
        {isAdmin && b.commission_amount != null && (
          <div>
            <span>Komisen:</span> {formatRM(b.commission_amount)} ({Number(b.commission_rate)}%)
          </div>
        )}
        <div><span>Resit:</span> {b.receipt_path ? 'Ada' : 'Tiada'}</div>
      </div>
      {b.remark && <div className="small"><span className="muted">Catatan:</span> {b.remark}</div>}
      <div className="small muted mt">Dibuat {formatDateTime(b.created_at)}</div>

      {msg && <div className={`alert ${msg.type}`}>{msg.text}</div>}

      {ask === 'confirm' && (
        <div className="alert info">
          <strong>Sahkan deposit diterima?</strong>
          <label>Deposit diterima (RM)</label>
          <input type="number" inputMode="decimal" min="0" step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} />
          <div className="row mt">
            <button className="btn success" disabled={!!busy} onClick={confirm}>
              {busy === 'confirm' ? 'Menyimpan…' : 'Ya, sahkan'}
            </button>
            <button className="btn" onClick={() => setAsk('')}>Tidak</button>
          </div>
        </div>
      )}

      {ask === 'cancel' && (
        <div className="alert error">
          <strong>Batalkan tempahan ini?</strong>
          Tarikh akan dibuka semula untuk agent lain.
          <div className="row mt">
            <button className="btn danger" disabled={!!busy} onClick={cancel}>
              {busy === 'cancel' ? 'Membatalkan…' : 'Ya, batalkan'}
            </button>
            <button className="btn" onClick={() => setAsk('')}>Tidak</button>
          </div>
        </div>
      )}

      <div className="bk-actions">
        {canConfirm && !ask && (
          <button className="btn success sm" onClick={() => setAsk('confirm')}>✓ Deposit Diterima</button>
        )}
        {['HOLD', 'CONFIRMED'].includes(b.status) && (
          <a className="btn wa sm" href={waLink(b)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        )}
        {canUpload && (
          <label className="btn sm" style={{ margin: 0 }}>
            {busy === 'upload' ? 'Memuat naik…' : b.receipt_path ? 'Tukar resit' : 'Muat naik resit'}
            <input type="file" accept="image/*,application/pdf" onChange={upload} style={{ display: 'none' }} />
          </label>
        )}
        {b.receipt_path && !receiptUrl && (
          <button className="btn sm" disabled={busy === 'receipt'} onClick={openReceipt}>Lihat resit</button>
        )}
        {receiptUrl && (
          <a className="btn sm" href={receiptUrl} target="_blank" rel="noopener noreferrer">Buka resit ↗</a>
        )}
        {isAdmin && <button className="btn sm" onClick={toggleLogs}>{logs ? 'Tutup sejarah' : 'Sejarah'}</button>}
        {canCancel && !ask && (
          <button className="btn danger sm" onClick={() => setAsk('cancel')}>Batal</button>
        )}
      </div>

      {logs && (
        <div className="logs">
          {logs.length === 0 && <div className="muted">Tiada rekod.</div>}
          {logs.map((l) => (
            <div key={l.id}>
              <b>{formatDateTime(l.created_at)}</b> · {ACTION_LABEL[l.action] || l.action} · <span className="muted">{l.actor_name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
