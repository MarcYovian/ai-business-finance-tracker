import { createClient } from '@/lib/supabase/server';
import CategoriesClient from './CategoriesClient';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Categories | AI Business Finance Tracker',
  description: 'Kelola kategori pemasukan dan pengeluaran bisnis serta subkategori hierarkis.',
};

export default async function CategoriesPage() {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const userId = session?.user?.id || '';

  return <CategoriesClient userId={userId} />;
}
