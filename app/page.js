'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Shell from '@/components/Shell';
import MonthCalendar from '@/components/MonthCalendar';
import Loading from '@/components/Loading';
import { api } from '@/lib/api';
import { waLink } from '@/lib/whatsapp';
import { todayMY, diffDays, formatDate, formatDateTime, formatRM } from '@/lib/dates';
import { HOLD_HOURS, PURPOSES } from '@/lib/config';
import { computeQuote, commissionFor } from '@/lib/pricing';

const EMPTY_FORM = {
  customerName: '',
  customerPhone: '',
  pax: '',
  cars: '',
  purpose: PURPOSES[0],
  remark: '',
  totalPrice: '',
};

const CONFLICT_LABEL = { HOLD: 'sedang di-lock', CONFIRMED: 'sudah ditempah', CALENDAR: 'sudah ditempah' };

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
  const [firstLoad, setFirstLoad] = useState(true);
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
      setFirstLoad(false);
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
      ? computeQuote({ checkIn, checkOut, pax: form.pax, purpose: form.purpose, ...result.pricing })
      : null;
  const entered = form.totalPrice === '' ? null : Number(form.totalPrice);
  const commission = quote && entered !== null ? commissionFor(entered, quote.systemPrice, quote.settings) : null;
  const belowRecommended = quote && entered !== null && quote.minPrice !== null && entered < quote.minPrice;
  const stayPrice = quote ? (entered !== null && entered >= 0 ? entered : quote.systemPrice) : 0;

  async function submit(e) {
    e.preventDefault();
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
          warning = `Tempahan berjaya, tetapi resit gagal dimuat naik: ${upErr.message} Cuba lagi di "Tempahan Saya".`;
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
          <strong>✅ Tempahan berjaya disimpan (LOCK)</strong>
          Tarikh di-lock sehingga <b>{formatDateTime(b.hold_expires_at)}</b>. Booking fee perlu diterima sebelum masa ini,
          jika tidak tarikh akan dibuka semula secara automatik.
        </div>
        {done.warning && <div className="alert warn">{done.warning}</div>}
        <div className="card">
          <div className="bk-name">{b.customer_name}</div>
          <div className="bk-dates">
            {formatDate(b.check_in)} → {formatDate(b.check_out)} · {diffDays(b.check_in, b.check_out)} malam
          </div>
          <div className="bk-meta">
            <div><span>Tetamu:</span> {b.pax} orang</div>
            <div><span>Kereta:</span> {b.cars}</div>
            <div><span>Harga:</span> {formatRM(b.total_price)}</div>
            <div><span>Deposit:</span> {formatRM(b.booking_fee)}</div>
            <div><span>Jumlah perlu dibayar:</span> <b>{formatRM(Number(b.total_price) + Number(b.booking_fee))}</b></div>
          </div>
          <a className="btn wa block" href={waLink(b)} target="_blank" rel="noopener noreferrer">
            Hantar ringkasan ke WhatsApp customer
          </a>
          <div className="row mt">
            <button className="btn grow" onClick={reset}>+ Tempahan baharu</button>
            <Link className="btn grow" href="/bookings">Tempahan Saya</Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {firstLoad && <Loading />}
      {submitting && <Loading text="Menghantar tempahan…" />}
      {checking && <Loading text="Menyemak tarikh…" />}
      <h1>Semak tarikh</h1>

      <div className="card">
        <p className="small muted" style={{ marginTop: 0 }}>
          Tekan <b>tarikh masuk</b>, kemudian <b>tarikh keluar</b>.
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
            <label htmlFor="ci">Tarikh masuk</label>
            <input id="ci" type="date" min={todayMY()} value={checkIn} onChange={(e) => { setCheckIn(e.target.value); if (checkOut && e.target.value >= checkOut) setCheckOut(''); }} />
          </div>
          <div>
            <label htmlFor="co">Tarikh keluar</label>
            <input id="co" type="date" min={checkIn || todayMY()} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
          </div>
        </div>
      </div>

      {checking && <div className="alert info">Menyemak tarikh…</div>}
      {error && <div className="alert error">{error}</div>}

      {result && result.limit && (
        <div className="alert error">
          <strong>❌ Had tempahan 1 malam dicapai</strong>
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
            <h2>Maklumat pelanggan</h2>

            <label htmlFor="nm">Nama pelanggan *</label>
            <input id="nm" required value={form.customerName} onChange={set('customerName')} autoComplete="off" />

            <label htmlFor="ph">No. telefon (WhatsApp) *</label>
            <input id="ph" required type="tel" inputMode="tel" placeholder="01x-xxxxxxx" value={form.customerPhone} onChange={set('customerPhone')} />

            <div className="grid2">
              <div>
                <label htmlFor="pax">Bilangan tetamu *</label>
                <input id="pax" required type="number" inputMode="numeric" min="1" value={form.pax} onChange={set('pax')} />
              </div>
              <div>
                <label htmlFor="cars">Bilangan kereta</label>
                <input id="cars" type="number" inputMode="numeric" min="0" value={form.cars} onChange={set('cars')} />
              </div>
            </div>
            {quote && (
              <div className="small muted">
                Melebihi {quote.settings.paxThreshold} orang: caj tambahan {formatRM(quote.settings.paxFee)} seorang.
              </div>
            )}
            {quote && quote.paxExtra > 0 && (
              <div className="alert warn small">
                {form.pax} orang melebihi had {quote.settings.paxThreshold} orang sebanyak {quote.paxExtra} orang.
                Caj tambahan <b>{formatRM(quote.paxCharge)}</b> dikenakan.
              </div>
            )}

            <label htmlFor="pp">Tujuan</label>
            <select id="pp" value={form.purpose} onChange={set('purpose')}>
              {PURPOSES.map((p) => <option key={p}>{p}</option>)}
            </select>
            {quote && quote.isEvent && (
              <div className="small muted">Deposit untuk kenduri / majlis ialah {formatRM(quote.bookingFee)}.</div>
            )}

            <label htmlFor="rm">Catatan</label>
            <textarea id="rm" placeholder="Cth: sampai lewat malam, perlukan tilam tambahan" value={form.remark} onChange={set('remark')} />

            {quote && (
              <div className="price-box mt2">
                <div className="row between">
                  <span>Harga sistem ({quote.nightCount} malam)</span>
                  <b className="price-total">{formatRM(quote.systemPrice)}</b>
                </div>
                {quote.minPrice !== null && (
                  <div className="small">Harga minimum disyorkan: <b>{formatRM(quote.minPrice)}</b></div>
                )}
                <div className="small">
                  Komisen: ikut harga sistem {quote.settings.commissionFull}% · bawah harga sistem {quote.settings.commissionReduced}% ·
                  diskaun lebih {quote.settings.deepDiscount}% {quote.settings.commissionLow}%
                </div>
              </div>
            )}

            <label htmlFor="tp">Harga dibayar (RM)</label>
            <input
              id="tp"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              placeholder={quote ? String(quote.systemPrice) : ''}
              value={form.totalPrice}
              onChange={set('totalPrice')}
            />
            <div className="small muted">Biarkan kosong untuk guna harga sistem.</div>
            {commission && commission.tier === 'REDUCED' && (
              <div className="alert warn small">
                Harga di bawah harga sistem ({formatRM(quote.systemPrice)}). Komisen akan dikurangkan kepada{' '}
                <b>{commission.rate}%</b> (berbanding {quote.settings.commissionFull}% jika ikut harga sistem).
              </div>
            )}
            {commission && commission.tier === 'LOW' && (
              <div className="alert error small">
                Diskaun melebihi {quote.settings.deepDiscount}% daripada harga sistem ({formatRM(quote.systemPrice)}).
                Komisen hanya <b>{commission.rate}%</b>.
              </div>
            )}
            {belowRecommended && (
              <div className="small muted">Nota: harga ini di bawah harga minimum disyorkan ({formatRM(quote.minPrice)}).</div>
            )}

            <label htmlFor="rc">Resit deposit (jika ada)</label>
            <input id="rc" type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} />

            {quote && (
              <div className="pay-box mt2">
                <h3>Butiran bayaran pelanggan</h3>
                {quote.groups.map((g) => (
                  <div key={`${g.type}${g.rate}${g.label}`} className="pay-row">
                    <span>
                      Harga semalam ({g.type === 'SPECIAL' ? g.label : g.type === 'WEEKEND' ? 'hujung minggu' : 'hari biasa'})
                      <small> × {g.count} malam</small>
                    </span>
                    <span>{formatRM(g.rate)}</span>
                  </div>
                ))}
                <div className="pay-row">
                  <span>Jumlah malam ditempah</span>
                  <span>{quote.nightCount} malam</span>
                </div>
                {quote.paxCharge > 0 && (
                  <div className="pay-row">
                    <span>
                      Caj tetamu tambahan
                      <small> ({quote.paxExtra} orang × {formatRM(quote.settings.paxFee)})</small>
                    </span>
                    <span>{formatRM(quote.paxCharge)}</span>
                  </div>
                )}
                <div className="pay-row">
                  <span>Harga penginapan{entered !== null ? ' (harga ejen)' : ''}</span>
                  <span>{formatRM(stayPrice)}</span>
                </div>
                <div className="pay-row">
                  <span>
                    Deposit{quote.isEvent ? ' (kenduri / majlis)' : ''}
                    <small> perlu dibayar untuk lock tarikh</small>
                  </span>
                  <span>{formatRM(quote.bookingFee)}</span>
                </div>
                <div className="pay-row total">
                  <span>Jumlah perlu dibayar</span>
                  <span>{formatRM(stayPrice + quote.bookingFee)}</span>
                </div>
                <div className="pay-note">
                  Bayar sekarang: <b>{formatRM(quote.bookingFee)}</b> (deposit) · Baki: <b>{formatRM(stayPrice)}</b>
                </div>
              </div>
            )}

            <div className="alert info small mt2">
              Tarikh akan di-<b>LOCK selama {HOLD_HOURS} jam</b>. Jika deposit tidak disahkan oleh admin dalam tempoh ini,
              tarikh dibuka semula secara automatik.
            </div>

            <button className="btn primary block" disabled={submitting}>
              {submitting ? 'Menyimpan…' : 'Hantar tempahan'}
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
