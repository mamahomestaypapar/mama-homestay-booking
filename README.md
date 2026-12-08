# Mama Homestay Papar – Sistem Booking Agent

Web app untuk agent semak tarikh dan hantar booking. Tarikh di-HOLD selama 36 jam, dan admin sahkan bila booking fee diterima. Semua booking disegerakkan dengan Google Calendar.

**Teknologi:** Next.js 14 · Supabase (database + login + simpan resit) · Google Calendar API · Vercel (hosting)

---

## Flow

1. Agent log masuk.
2. Pilih check-in dan check-out di kalendar. Sistem semak database **dan** Google Calendar.
3. Kalau penuh, sistem papar "Tarikh tidak tersedia" dan cadangkan 3 tarikh kosong terdekat.
4. Kalau kosong, agent isi maklumat customer dan upload resit (pilihan).
5. Booking disimpan sebagai **HOLD** selama 36 jam, dan event 🟡 kuning masuk Google Calendar.
6. Admin tekan **Fee Diterima**. Booking jadi **DISAHKAN** dan event bertukar 🟢 hijau.
7. Kalau lebih 36 jam tanpa fee, booking jadi **TAMAT**, event dipadam dan tarikh dibuka semula (cron setiap 10 minit).

Database sendiri menghalang double booking, jadi dua agent tak boleh ambil malam yang sama.

---

## Setup (boleh buat dari phone)

> Tip: dalam Chrome phone, tekan ⋮ → **Desktop site** untuk Google Cloud dan Google Calendar.

### Langkah 1 – Supabase (database)
1. Pergi ke https://supabase.com, kemudian **Start your project** dan log masuk dengan GitHub atau email.
2. **New project**:
   - Name: `mama-homestay`
   - Database password: tekan **Generate** dan simpan
   - Region: **Southeast Asia (Singapore)**
3. Tunggu ±2 minit sampai project siap.
4. Menu kiri, **SQL Editor**, kemudian **New query**. Paste semua isi `supabase/schema.sql` dan tekan **Run**. Mesti keluar "Success".
5. Menu kiri, **Authentication**, **Users**, **Add user**, **Create new user**:
   - Isi email dan password kau sendiri. Tanda ✅ **Auto Confirm User**.
6. Balik ke **SQL Editor**. Paste `supabase/make-admin.sql`, tukar email kepada email kau, kemudian **Run**. Pastikan role kau `admin`.
7. **Project Settings** (ikon gear), kemudian **API**. Salin 3 benda ini:
   - Project URL, untuk `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` `public` key, untuk `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key, untuk `SUPABASE_SERVICE_ROLE_KEY` ⚠️ RAHSIA

### Langkah 2 – Google Calendar (service account)
1. Pergi ke https://console.cloud.google.com dan log masuk dengan Gmail yang ada calendar homestay.
2. Bahagian atas, **Select a project**, **New Project**, Name: `mama-homestay`, kemudian **Create**.
3. Cari "**Google Calendar API**", buka, kemudian tekan **Enable**.
4. Menu, **IAM & Admin**, **Service Accounts**, **Create service account**:
   - Name: `booking-bot`, kemudian **Create and continue**, kemudian **Done** (role tak perlu).
5. Tekan service account tu, buka tab **Keys**, **Add key**, **Create new key**, pilih **JSON**, **Create**. Fail JSON akan dimuat turun.
6. Salin email service account (contoh `booking-bot@mama-homestay.iam.gserviceaccount.com`).
7. Buka https://calendar.google.com (Desktop site). Pergi ke ⚙️ Settings, pilih calendar kau, **Share with specific people**, **Add people**:
   - Paste email service account. Permission: **Make changes to events**.
8. Dalam setting calendar yang sama, scroll ke **Integrate calendar** dan salin **Calendar ID**. Untuk calendar utama, ID ni ialah email Gmail kau.
9. Buka fail JSON tadi (Files / Drive). Salin nilai `private_key` (dari `-----BEGIN` hingga `END PRIVATE KEY-----\n`).

> Kalau langkah 2 belum siap, app masih boleh jalan. Ia cuma tak semak dan tak tulis ke Google Calendar.

### Langkah 3 – GitHub (simpan code)
1. Daftar di https://github.com.
2. **New repository**, Name: `mama-homestay-booking`, pilih **Private**, kemudian **Create**.
3. Upload semua fail projek ni ke repo tu.

### Langkah 4 – Vercel (website live)
1. Pergi ke https://vercel.com dan pilih **Continue with GitHub**.
2. **Add New**, **Project**, pilih repo `mama-homestay-booking`, kemudian **Import**.
3. Buka **Environment Variables** dan masukkan semua pembolehubah dari `.env.example` dengan nilai sebenar.
4. Tekan **Deploy**. Tunggu ±2 minit dan kau akan dapat link seperti `mama-homestay-booking.vercel.app`.

### Langkah 5 – Cron (auto buka tarikh selepas 36 jam)
1. Supabase, **SQL Editor**. Paste `supabase/cron.sql`.
2. Tukar `https://NAMA-APP.vercel.app` kepada link Vercel kau, dan `GANTI_DENGAN_CRON_SECRET` kepada nilai `CRON_SECRET` kau. Kemudian **Run**.

Cron ni juga menghalang projek Supabase free daripada "pause" (pause berlaku selepas 7 hari tiada aktiviti).

### Langkah 6 – Uji
1. Buka link website dan log masuk dengan akaun admin.
2. Pergi ke tab **Agent** dan cipta satu akaun agent ujian.
3. Log masuk sebagai agent dan buat satu booking. Semak event kuning dalam Google Calendar.
4. Log masuk sebagai admin, pergi ke **Semua Booking** dan tekan **Fee Diterima**. Event akan bertukar hijau.

---

## Struktur fail

```
app/
  page.js                 Semak tarikh + borang booking
  login/page.js           Log masuk
  bookings/page.js        Booking agent sendiri
  admin/page.js           Semua booking (admin)
  admin/agents/page.js    Urus akaun agent (admin)
  api/...                 Server: availability, bookings, confirm, cancel, receipt, agents, audit, cron
components/               Kalendar, kad booking, countdown, layout
lib/                      Logik: tarikh, Google Calendar, availability, expire, WhatsApp
supabase/                 schema.sql, make-admin.sql, cron.sql
```

## Tukar setting
Ubah dalam Vercel, **Settings**, **Environment Variables**, kemudian **Redeploy**:
- `NEXT_PUBLIC_BASE_PRICE`: harga asas semalam
- `NEXT_PUBLIC_MAX_PAX`: maksimum pax
- `NEXT_PUBLIC_HOLD_HOURS`: tempoh HOLD (default 36)
