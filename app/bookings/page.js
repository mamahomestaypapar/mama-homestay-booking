'use client';

import Shell from '@/components/Shell';
import BookingList from '@/components/BookingList';

export default function MyBookingsPage() {
  return (
    <Shell>
      <BookingList scope="mine" />
    </Shell>
  );
}
