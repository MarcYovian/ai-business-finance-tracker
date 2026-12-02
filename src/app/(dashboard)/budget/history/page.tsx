import { createClient } from '@/lib/supabase/server';
import BudgetHistoryClient from './BudgetHistoryClient';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Budget History | AI Business Finance Tracker',
  description: 'Riwayat dan performa realisasi anggaran bisnis dari bulan ke bulan.',
};

export default async function BudgetHistoryPage() {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const userId = session?.user?.id || '';

  return <BudgetHistoryClient userId={userId} />;
}
