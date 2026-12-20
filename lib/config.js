export const HOMESTAY_NAME = process.env.NEXT_PUBLIC_HOMESTAY_NAME || 'Mama Homestay Papar';
export const BASE_PRICE = Number(process.env.NEXT_PUBLIC_BASE_PRICE || 0);
export const MAX_PAX = Number(process.env.NEXT_PUBLIC_MAX_PAX || 0);
export const HOLD_HOURS = Number(process.env.NEXT_PUBLIC_HOLD_HOURS || 36);
export const MAX_NIGHTS = 30;
// Had booking 1 malam bagi setiap agent, setiap bulan (ikut bulan check-in)
export const ONE_NIGHT_LIMIT = Number(process.env.NEXT_PUBLIC_ONE_NIGHT_LIMIT || 2);

export const PURPOSES = [
  'Percutian keluarga',
  'Kenduri / majlis',
  'Kerja / outstation',
  'Rombongan',
  'Lain-lain',
];

export const STATUS_LABEL = {
  HOLD: 'DI-LOCK',
  CONFIRMED: 'DISAHKAN',
  EXPIRED: 'TAMAT',
  CANCELLED: 'DIBATALKAN',
};
