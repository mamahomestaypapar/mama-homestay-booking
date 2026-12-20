import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';
import { HOMESTAY_NAME } from '@/lib/config';

export const metadata = {
  title: `${HOMESTAY_NAME} – Tempahan Ejen`,
  description: 'Sistem tempahan untuk ejen',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#b05f45',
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
