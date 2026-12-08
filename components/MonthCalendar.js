'use client';

import { monthName, addMonths, todayMY } from '@/lib/dates';

const WEEKDAYS = ['Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab', 'Ahd'];

export default function MonthCalendar({ month, onMonthChange, blocked = {}, checkIn, checkOut, onPick, loading }) {
  const [y, m] = month.split('-').map(Number);
  const firstDow = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Isnin = 0
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const today = todayMY();
  const thisMonth = today.slice(0, 7);

  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(<div key={`b${i}`} className="blank" />);
  for (let d = 1; d <= daysInMonth; d++) {
    const ymd = `${month}-${String(d).padStart(2, '0')}`;
    const past = ymd < today;
    const cls = ['day'];
    if (past) cls.push('past');
    else if (blocked[ymd]) cls.push(blocked[ymd]);
    if (ymd === checkIn || ymd === checkOut) cls.push('sel');
    else if (checkIn && checkOut && ymd > checkIn && ymd < checkOut) cls.push('inrange');
    cells.push(
      <button
        key={ymd}
        type="button"
        className={cls.join(' ')}
        disabled={past}
        onClick={() => onPick(ymd)}
        aria-label={ymd}
      >
        {d}
      </button>
    );
  }

  return (
    <div>
      <div className="cal-head">
        <button
          type="button"
          className="btn sm"
          disabled={month <= thisMonth}
          onClick={() => onMonthChange(addMonths(month, -1))}
        >
          ‹
        </button>
        <strong>
          {monthName(month)} {loading ? <span className="muted small">…</span> : null}
        </strong>
        <button type="button" className="btn sm" onClick={() => onMonthChange(addMonths(month, 1))}>
          ›
        </button>
      </div>
      <div className="cal">
        {WEEKDAYS.map((w) => (
          <div key={w} className="wd">{w}</div>
        ))}
        {cells}
      </div>
      <div className="legend">
        <span className="l-free">Kosong</span>
        <span className="l-hold">HOLD</span>
        <span className="l-booked">Penuh</span>
        <span className="l-cal">Google Calendar</span>
      </div>
    </div>
  );
}
