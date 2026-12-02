import { createClient } from '@/lib/supabase/server';
import TransactionsClient from './TransactionsClient';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Transactions | AI Business Finance Tracker',
  description: 'Daftar riwayat transaksi pemasukan, pengeluaran, dan transfer bisnis.',
};

export default async function TransactionsPage() {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const userId = session?.user?.id || '';

  return <TransactionsClient userId={userId} />;
}
