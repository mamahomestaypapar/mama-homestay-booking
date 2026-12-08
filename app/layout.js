import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';
import { HOMESTAY_NAME } from '@/lib/config';

export const metadata = {
  title: `${HOMESTAY_NAME} – Booking Agent`,
  description: 'Sistem tempahan untuk agent',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0f766e',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ms">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
