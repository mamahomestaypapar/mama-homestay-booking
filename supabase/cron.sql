-- =========================================================
-- Cron: buka balik tarikh HOLD yang lebih 36 jam tanpa booking fee
-- Jalankan SELEPAS website dah live di Vercel.
-- Tukar 2 benda:
--   1) https://NAMA-APP.vercel.app  -> link website kau
--   2) GANTI_DENGAN_CRON_SECRET     -> sama dengan CRON_SECRET dalam Vercel
-- =========================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Padam jadual lama (jika ada) supaya tak berganda
select cron.unschedule(jobid) from cron.job where jobname = 'expire-holds';

-- Setiap 10 minit
select cron.schedule(
  'expire-holds',
  '*/10 * * * *',
  $$
  select net.http_get(
    url := 'https://NAMA-APP.vercel.app/api/cron/expire',
    headers := jsonb_build_object('x-cron-secret', 'GANTI_DENGAN_CRON_SECRET')
  );
  $$
);

-- Semak:
select jobid, jobname, schedule, active from cron.job;
