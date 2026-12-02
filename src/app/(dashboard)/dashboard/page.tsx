import { createClient } from '@/lib/supabase/server';
import DashboardClient from './DashboardClient';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Dashboard | AI Business Finance Tracker',
  description: 'Ringkasan arus kas, saldo rekening, dan kesehatan finansial bisnis Anda.',
};

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const userId = session?.user?.id || '';

  return <DashboardClient userId={userId} />;
}
