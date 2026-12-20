'use client';

import { useCallback, useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import { api } from '@/lib/api';
import { todayMY, addMonths, monthName, formatDate, formatRM, diffDays } from '@/lib/dates';
import Loading from '@/components/Loading';

export default function CommissionPage() {
  return (
    <Shell admin>
      <Commission />
    </Shell>
  );
}

function Commission() {
  const [month, setMonth] = useState(() => todayMY().slice(0, 7));
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);

  const load = useCallback(async (m) => {
    setData(null);
    setError('');
    try {
      setData(await api(`/api/commission?month=${m}`));
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load(month);
  }, [month, load]);

  const s = data?.settings;

  return (
    <>
      <h1>Komisen ejen</h1>

      <div className="card">
        <div className="cal-head" style={{ marginBottom: 0 }}>
          <button className="btn sm" onClick={() => setMonth(addMonths(month, -1))}>‹</button>
          <strong>{monthName(month)}</strong>
          <button className="btn sm" onClick={() => setMonth(addMonths(month, 1))}>›</button>
        </div>
        <div className="small muted mt">
          Dikira ikut bulan <b>tarikh masuk</b>. Hanya tempahan <b>DISAHKAN</b> dikira komisen.
          {s && <> Ikut harga sistem: <b>{s.commissionFull}%</b> · Bawah harga sistem: <b>{s.commissionReduced}%</b> · Diskaun lebih {s.deepDiscount}%: <b>{s.commissionLow}%</b>.</>}
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}
      {!data && !error && <Loading />}

      {data && (
        <>
          <div className="stats">
            <div className="stat"><b>{formatRM(data.totals.commission)}</b><span>Jumlah komisen</span></div>
            <div className="stat"><b>{formatRM(data.totals.sales)}</b><span>Jualan disahkan</span></div>
            <div className="stat"><b>{data.totals.confirmed}</b><span>Tempahan disahkan</span></div>
          </div>

          {data.agents.length === 0 && <p className="muted">Tiada ejen.</p>}

          {data.agents.map((g) => (
            <div key={g.agent_id} className="card">
              <div className="bk-head">
                <div>
                  <div className="bk-name">{g.agent_name}{g.role === 'admin' ? ' (admin)' : ''}</div>
                  <div className="small muted">
                    {g.confirmed} disahkan · jualan {formatRM(g.sales)}
                    {g.belowSystem > 0 && <> · {g.belowSystem} bawah harga sistem</>}
                  </div>
                  {g.pending > 0 && (
                    <div className="small" style={{ color: 'var(--amber)' }}>
                      {g.pending} LOCK belum disahkan (anggaran {formatRM(g.pendingCommission)})
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="price-total">{formatRM(g.commission)}</div>
                  <div className="small muted">komisen</div>
                </div>
              </div>

              {g.bookings.length > 0 && (
                <button className="link small mt" onClick={() => setOpen(open === g.agent_id ? null : g.agent_id)}>
                  {open === g.agent_id ? 'Tutup senarai' : `Lihat ${g.bookings.length} tempahan`}
                </button>
              )}

              {open === g.agent_id && (
                <div className="scroll-x mt">
                  <table className="simple">
                    <thead>
                      <tr>
                        <th>Tarikh</th>
                        <th>Pelanggan</th>
                        <th className="num">Harga</th>
                        <th className="num">Sistem</th>
                        <th className="num">Komisen</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.bookings.map((b) => (
                        <tr key={b.id}>
                          <td>
                            {formatDate(b.check_in)}
                            <div className="small muted">
                              {diffDays(b.check_in, b.check_out)} malam · <span className={`badge ${b.status}`}>{b.status === 'HOLD' ? 'HOLD' : 'DISAHKAN'}</span>
                            </div>
                          </td>
                          <td>{b.customer_name}</td>
                          <td className="num">{formatRM(b.total_price)}</td>
                          <td className="num">{formatRM(b.system_price)}</td>
                          <td className="num">
                            {formatRM(b.commission_amount)}
                            <div className="small muted">{b.commission_rate}%</div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </>
      )}
    </>
  );
}
