'use client';

import { useEffect, useState } from 'react';

export default function Countdown({ until }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  if (!until) return null;
  const ms = new Date(until).getTime() - now;
  if (ms <= 0) return <span className="countdown expired">Tempoh lock tamat</span>;

  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return <span className={`countdown ${h < 6 ? 'urgent' : ''}`}>⏳ Baki {h}j {m}m</span>;
}
