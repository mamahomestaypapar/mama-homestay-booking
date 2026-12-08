'use client';

import Shell from '@/components/Shell';
import BookingList from '@/components/BookingList';

export default function AdminPage() {
  return (
    <Shell admin>
      <BookingList scope="all" />
    </Shell>
  );
}
