import { createClient } from '@/lib/supabase/server';
import AccountsClient from './AccountsClient';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Accounts & Wallets | AI Business Finance Tracker',
  description: 'Kelola rekening bank, e-wallet, kas operasional, dan transfer antar akun bisnis.',
};

export default async function AccountsPage() {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const userId = session?.user?.id || '';

  return <AccountsClient userId={userId} />;
}
