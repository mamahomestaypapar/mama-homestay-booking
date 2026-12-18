'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Shell from '@/components/Shell';
import MonthCalendar from '@/components/MonthCalendar';
import { api } from '@/lib/api';
import { waLink } from '@/lib/whatsapp';
import { todayMY, diffDays, formatDate, formatDateTime, formatRM } from '@/lib/dates';
import { MAX_PAX, HOLD_HOURS, PURPOSES } from '@/lib/config';
import { computeQuote } from '@/lib/pricing';

const EMPTY_FORM = {
  customerName: '',
  customerPhone: '',
  pax: '',
  cars: '',
  purpose: PURPOSES[0],
  remark: '',
  totalPrice: '',
};

const CONFLICT_LABEL = { HOLD: 'dalam HOLD', CONFIRMED: 'sudah ditempah', CALENDAR: 'sudah ditempah' };

export default function HomePage() {
  return (
    <Shell>
      <BookingFlow />
    </Shell>
  );
}

function BookingFlow() {
  const [month, setMonth] = useState(() => todayMY().slice(0, 7));
  const [blocked, setBlocked] = useState({});
  const [calLoading, setCalLoading] = useState(false);
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [result, setResult] = useState(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null);

  const loadMonth = useCallback(async (m) => {
    setCalLoading(true);
    try {
      const res = await api(`/api/availability?month=${m}`);
      setBlocked((prev) => ({ ...prev, ...res.blocked, ...clearMonth(prev, m, res.blocked) }));
    } catch (e) {
      setError(e.message);
    } finally {
      setCalLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMonth(month);
  }, [month, loadMonth]);

  const check = useCallback(async (ci, co) => {
    setChecking(true);
    setError('');
    setResult(null);
    try {
      const res = await api('/api/availability', { method: 'POST', body: { checkIn: ci, checkOut: co } });
      setResult(res);
      setForm((f) => ({ ...f, totalPrice: '' }));
    } catch (e) {
      setError(e.message);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (checkIn && checkOut && checkOut > checkIn) check(checkIn, checkOut);
    else setResult(null);
  }, [checkIn, checkOut, check]);

  function pick(day) {
    setError('');
    if (!checkIn || checkOut || day <= checkIn) {
      setCheckIn(day);
      setCheckOut('');
    } else {
      setCheckOut(day);
    }
  }

  function applySuggestion(s) {
    setCheckIn(s.checkIn);
    setCheckOut(s.checkOut);
    setMonth(s.checkIn.slice(0, 7));
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // Harga sistem dikira semula setiap kali pax berubah
  const quote =
    result && result.available && result.pricing && checkIn && checkOut
      ? computeQuote({ checkIn, checkOut, pax: form.pax, ...result.pricing })
      : null;
  const entered = form.totalPrice === '' ? null : Number(form.totalPrice);
  const belowMin = quote && entered !== null && entered < quote.minPrice;
  const belowSystem = quote && entered !== null && !belowMin && entered < quote.systemPrice;

  async function submit(e) {
    e.preventDefault();
    if (belowMin) {
      setError(`Harga terlalu rendah. Harga minimum ialah ${formatRM(quote.minPrice)}.`);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await api('/api/bookings', { method: 'POST', body: { checkIn, checkOut, ...form } });
      let warning = res.warning;
      let booking = res.booking;
      if (file) {
        try {
          const fd = new FormData();
          fd.append('file', file);
          await api(`/api/bookings/${booking.id}/receipt`, { method: 'POST', form: fd });
          booking = { ...booking, receipt_path: 'uploaded' };
        } catch (upErr) {
          warning = `Booking berjaya, tetapi resit gagal dimuat naik: ${upErr.message} Cuba lagi di "Booking Saya".`;
        }
      }
      setDone({ booking, warning });
      loadMonth(month);
    } catch (e2) {
      if (e2.status === 409 && e2.data?.limit) {
        setResult({ available: false, nights: 1, conflicts: [], suggestions: [], limit: e2.data.limit });
      } else if (e2.status === 409) {
        setResult({
          available: false,
          nights: diffDays(checkIn, checkOut),
          conflicts: e2.data?.conflicts || [],
          suggestions: e2.data?.suggestions || [],
          message: e2.message,
        });
        loadMonth(month);
      } else {
        setError(e2.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setDone(null);
    setForm(EMPTY_FORM);
    setFile(null);
    setCheckIn('');
    setCheckOut('');
    setResult(null);
  }

  if (done) {
    const b = done.booking;
    return (
      <>
        <div className="alert ok">
          <strong>✅ Booking berjaya disimpan (HOLD)</strong>
          Tarikh ditahan sehingga <b>{formatDateTime(b.hold_expires_at)}</b>. Booking fee perlu diterima sebelum masa ini,
          jika tidak tarikh akan dibuka semula secara automatik.
        </div>
        {done.warning && <div className="alert warn">{done.warning}</div>}
        <div className="card">
          <div className="bk-name">{b.customer_name}</div>
          <div className="bk-dates">
            {formatDate(b.check_in)} → {formatDate(b.check_out)} · {diffDays(b.check_in, b.check_out)} malam
          </div>
          <div className="bk-meta">
            <div><span>Pax:</span> {b.pax}</div>
            <div><span>Kereta:</span> {b.cars}</div>
            <div><span>Harga:</span> {formatRM(b.total_price)}</div>
            <div><span>Fee:</span> {formatRM(b.booking_fee)}</div>
          </div>
          <a className="btn wa block" href={waLink(b)} target="_blank" rel="noopener noreferrer">
            Hantar ringkasan ke WhatsApp customer
          </a>
          <div className="row mt">
            <button className="btn grow" onClick={reset}>+ Booking baru</button>
            <Link className="btn grow" href="/bookings">Booking Saya</Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <h1>Semak tarikh</h1>

      <div className="card">
        <p className="small muted" style={{ marginTop: 0 }}>
          Tekan tarikh <b>check-in</b>, kemudian tarikh <b>check-out</b>.
        </p>
        <MonthCalendar
          month={month}
          onMonthChange={setMonth}
          blocked={blocked}
          checkIn={checkIn}
          checkOut={checkOut}
          onPick={pick}
          loading={calLoading}
        />
        <div className="grid2 mt">
          <div>
            <label htmlFor="ci">Check-in</label>
            <input id="ci" type="date" min={todayMY()} value={checkIn} onChange={(e) => { setCheckIn(e.target.value); if (checkOut && e.target.value >= checkOut) setCheckOut(''); }} />
          </div>
          <div>
            <label htmlFor="co">Check-out</label>
            <input id="co" type="date" min={checkIn || todayMY()} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
          </div>
        </div>
      </div>

      {checking && <div className="alert info">Menyemak tarikh…</div>}
      {error && <div className="alert error">{error}</div>}

      {result && result.limit && (
        <div className="alert error">
          <strong>❌ Had booking 1 malam dicapai</strong>
          {result.limit.message}
        </div>
      )}

      {result && !result.available && !result.limit && (
        <div className="alert error">
          <strong>❌ Tarikh tidak tersedia</strong>
          {result.message && result.message !== 'Tarikh tidak tersedia.' && <div>{result.message}</div>}
          {result.conflicts.map((c) => (
            <div key={c.night} className="small">• Malam {formatDate(c.night)} {CONFLICT_LABEL[c.type] || ''}</div>
          ))}
          {result.suggestions.length > 0 ? (
            <>
              <div className="mt"><b>Tarikh kosong terdekat ({result.nights} malam):</b></div>
              <div className="row mt">
                {result.suggestions.map((s) => (
                  <button key={s.checkIn} className="btn sm" onClick={() => applySuggestion(s)}>
                    {formatDate(s.checkIn)} → {formatDate(s.checkOut)}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="mt small">Tiada tarikh kosong berdekatan. Cuba tarikh lain.</div>
          )}
        </div>
      )}

      {result && result.available && (
        <>
          <div className="alert ok">
            <strong>✅ Tarikh tersedia</strong>
            {formatDate(checkIn)} → {formatDate(checkOut)} · {result.nights} malam
            {result.oneNight && (
              <div className="small mt">
                Booking 1 malam anda bulan ini: {result.oneNight.used}/{result.oneNight.limit}
                {result.oneNight.used + 1 >= result.oneNight.limit ? ' (ini yang terakhir)' : ''}
              </div>
            )}
          </div>

          <form className="card" onSubmit={submit}>
            <h2>Maklumat customer</h2>

            <label htmlFor="nm">Nama customer *</label>
            <input id="nm" required value={form.customerName} onChange={set('customerName')} autoComplete="off" />

            <label htmlFor="ph">No. telefon (WhatsApp) *</label>
            <input id="ph" required type="tel" inputMode="tel" placeholder="01x-xxxxxxx" value={form.customerPhone} onChange={set('customerPhone')} />

            <div className="grid2">
              <div>
                <label htmlFor="pax">Pax *</label>
                <input id="pax" required type="number" inputMode="numeric" min="1" max={MAX_PAX || undefined} value={form.pax} onChange={set('pax')} />
              </div>
              <div>
                <label htmlFor="cars">Kereta</label>
                <input id="cars" type="number" inputMode="numeric" min="0" value={form.cars} onChange={set('cars')} />
              </div>
            </div>
            {MAX_PAX > 0 && <div className="small muted">Maksimum {MAX_PAX} pax.</div>}

            <label htmlFor="pp">Tujuan</label>
            <select id="pp" value={form.purpose} onChange={set('purpose')}>
              {PURPOSES.map((p) => <option key={p}>{p}</option>)}
            </select>

            <label htmlFor="rm">Remark</label>
            <textarea id="rm" placeholder="Cth: datang lewat malam, perlukan tilam tambahan" value={form.remark} onChange={set('remark')} />

            {quote && (
              <div className="price-box mt2">
                <div className="row between">
                  <span>Harga sistem ({quote.nightCount} malam)</span>
                  <b className="price-total">{formatRM(quote.systemPrice)}</b>
                </div>
                {quote.groups.map((g) => (
                  <div key={`${g.type}${g.rate}${g.label}`} className="row between small muted">
                    <span>
                      {g.count} × {g.type === 'SPECIAL' ? g.label : g.type === 'WEEKEND' ? 'Weekend' : 'Weekday'} @ {formatRM(g.rate)}
                    </span>
                    <span>{formatRM(g.count * g.rate)}</span>
                  </div>
                ))}
                {quote.paxCharge > 0 && (
                  <div className="row between small muted">
                    <span>
                      Caj pax tambahan: {quote.paxExtra} pax × {formatRM(quote.settings.paxFee)} × {quote.nightCount} malam
                    </span>
                    <span>{formatRM(quote.paxCharge)}</span>
                  </div>
                )}
                {quote.minPrice < quote.systemPrice && (
                  <div className="small mt">Harga minimum dibenarkan: <b>{formatRM(quote.minPrice)}</b></div>
                )}
                {quote.minPrice >= quote.systemPrice && (
                  <div className="small mt">Harga tidak boleh kurang daripada harga sistem.</div>
                )}
              </div>
            )}

            <label htmlFor="tp">Harga dibayar (RM)</label>
            <input
              id="tp"
              type="number"
              inputMode="decimal"
              min={quote ? quote.minPrice : 0}
              step="0.01"
              placeholder={quote ? String(quote.systemPrice) : ''}
              value={form.totalPrice}
              onChange={set('totalPrice')}
            />
            <div className="small muted">Biarkan kosong untuk guna harga sistem.</div>
            {belowMin && (
              <div className="alert error small">Bawah harga minimum. Paling rendah {formatRM(quote.minPrice)}.</div>
            )}
            {belowSystem && (
              <div className="alert warn small">Harga di bawah harga sistem. Komisen anda akan dikurangkan.</div>
            )}

            <div className="row between mt">
              <span>Booking fee (tetap)</span>
              <b>{formatRM(quote ? quote.bookingFee : 0)}</b>
            </div>

            <label htmlFor="rc">Resit booking fee (jika ada)</label>
            <input id="rc" type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} />

            <div className="alert info small mt2">
              Tarikh akan di-<b>HOLD selama {HOLD_HOURS} jam</b>. Jika booking fee tidak disahkan oleh admin dalam tempoh ini,
              tarikh dibuka semula secara automatik.
            </div>

            <button className="btn primary block" disabled={submitting || belowMin}>
              {submitting ? 'Menyimpan…' : 'Hantar booking'}
            </button>
          </form>
        </>
      )}
    </>
  );
}

// Buang data lama bulan m (supaya tarikh yang dah dibuka semula tak kekal merah)
function clearMonth(prev, m, fresh) {
  const out = {};
  for (const k of Object.keys(prev)) {
    if (k.startsWith(m) && !fresh[k]) out[k] = undefined;
  }
  return out;
}
