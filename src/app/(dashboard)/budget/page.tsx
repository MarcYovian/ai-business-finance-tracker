import { createClient } from '@/lib/supabase/server';
import BudgetClient from './BudgetClient';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Monthly Budget | AI Business Finance Tracker',
  description: 'Kelola pagu pengeluaran bulanan dan pantau realisasi anggaran operasional.',
};

export default async function BudgetPage() {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const userId = session?.user?.id || '';

  return <BudgetClient userId={userId} />;
}
