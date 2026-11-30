'use client';

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Landmark,
  Smartphone,
  Banknote,
  CreditCard,
  Wallet,
  PiggyBank,
  TrendingUp,
  Briefcase,
  Coins,
  Tag,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import {
  useAccountTypes,
  useAddAccountType,
  useUpdateAccountType,
  useDeleteAccountType,
} from '@/hooks/useAccountTypes';
import { AccountType } from '@/types/finance';
import { toast } from '@/hooks/use-toast';

interface AccountTypesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ICON_OPTIONS = [
  { value: 'wallet', label: 'Dompet', Icon: Wallet },
  { value: 'landmark', label: 'Bank', Icon: Landmark },
  { value: 'smartphone', label: 'E-Wallet', Icon: Smartphone },
  { value: 'banknote', label: 'Tunai', Icon: Banknote },
  { value: 'credit-card', label: 'Kartu', Icon: CreditCard },
  { value: 'piggy-bank', label: 'Tabungan', Icon: PiggyBank },
  { value: 'trending-up', label: 'Investasi', Icon: TrendingUp },
  { value: 'briefcase', label: 'Bisnis', Icon: Briefcase },
  { value: 'coins', label: 'Koin / Emas', Icon: Coins },
  { value: 'tag', label: 'Lainnya', Icon: Tag },
];

const COLOR_OPTIONS = [
  '#529E42',
  '#2563EB',
  '#9333EA',
  '#D97706',
  '#059669',
  '#0891B2',
  '#DC2626',
  '#64748B',
];

export function renderAccountTypeIconComponent(iconName?: string | null, className = 'w-4 h-4') {
  const found = ICON_OPTIONS.find((opt) => opt.value === iconName);
  const IconComp = found ? found.Icon : Wallet;
  return <IconComp className={className} />;
}

export const AccountTypesDialog: React.FC<AccountTypesDialogProps> = ({
  open,
  onOpenChange,
}) => {
  const { data: accountTypes = [], isLoading } = useAccountTypes();
  const addMutation = useAddAccountType();
  const updateMutation = useUpdateAccountType();
  const deleteMutation = useDeleteAccountType();

  // New type form state
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('wallet');
  const [newColor, setNewColor] = useState('#529E42');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editIcon, setEditIcon] = useState('wallet');
  const [editColor, setEditColor] = useState('#529E42');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    try {
      await addMutation.mutateAsync({
        name: newName.trim(),
        icon: newIcon,
        color: newColor,
      });
      setNewName('');
      setNewIcon('wallet');
      setNewColor('#529E42');
      toast({
        title: 'Tipe Akun Ditambahkan',
        description: `Tipe "${newName.trim()}" berhasil dibuat.`,
      });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Gagal membuat tipe akun.';
      toast({ title: 'Gagal', description: msg, variant: 'destructive' });
    }
  };

  const startEdit = (at: AccountType) => {
    setEditingId(at.id);
    setEditName(at.name);
    setEditIcon(at.icon || 'wallet');
    setEditColor(at.color || '#529E42');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName('');
  };

  const handleUpdate = async (id: string) => {
    if (!editName.trim()) return;
    try {
      await updateMutation.mutateAsync({
        id,
        updates: {
          name: editName.trim(),
          icon: editIcon,
          color: editColor,
        },
      });
      setEditingId(null);
      toast({
        title: 'Tipe Akun Diperbarui',
        description: `Perubahan tipe "${editName.trim()}" tersimpan.`,
      });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Gagal memperbarui tipe akun.';
      toast({ title: 'Gagal', description: msg, variant: 'destructive' });
    }
  };

  const handleDelete = async (at: AccountType) => {
    try {
      await deleteMutation.mutateAsync(at.id);
      toast({
        title: 'Tipe Akun Dihapus',
        description: `Tipe "${at.name}" telah dihapus.`,
      });
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Tipe akun tidak dapat dihapus karena masih digunakan.';
      toast({ title: 'Gagal Menghapus', description: msg, variant: 'destructive' });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-[#161F18]">
            Kelola Tipe Akun
          </DialogTitle>
          <DialogDescription className="text-xs text-[#737E75]">
            Atur kategori tipe rekening atau buat tipe kustom (misal: Investasi, Saham, Emas).
          </DialogDescription>
        </DialogHeader>

        {/* Create New Custom Type Form */}
        <form
          onSubmit={handleCreate}
          className="p-3.5 rounded-xl bg-[#FAFAF8] border border-[#EDF1EB] space-y-3"
        >
          <div className="text-xs font-semibold text-[#161F18]">Tambah Tipe Kustom</div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-6 space-y-1">
              <Label htmlFor="new-type-name" className="text-[11px] text-[#6D776F]">
                Nama Tipe
              </Label>
              <Input
                id="new-type-name"
                placeholder="cth. Investasi / Saham"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="h-8 text-xs rounded-lg border-[#EDF1EB] bg-white"
                maxLength={50}
              />
            </div>

            <div className="sm:col-span-4 space-y-1">
              <Label className="text-[11px] text-[#6D776F]">Ikon</Label>
              <Select value={newIcon} onValueChange={setNewIcon}>
                <SelectTrigger className="h-8 text-xs rounded-lg border-[#EDF1EB] bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  {ICON_OPTIONS.map(({ value, label, Icon }) => (
                    <SelectItem key={value} value={value} className="text-xs">
                      <span className="flex items-center gap-2">
                        <Icon className="w-3.5 h-3.5" />
                        {label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="sm:col-span-2">
              <Button
                type="submit"
                size="sm"
                disabled={!newName.trim() || addMutation.isPending}
                className="w-full h-8 rounded-lg text-xs bg-[#529E42] hover:bg-[#3E7A31] text-white gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah</span>
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 pt-0.5">
            <span className="text-[11px] text-[#6D776F] mr-1">Warna:</span>
            {COLOR_OPTIONS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setNewColor(hex)}
                className={`w-5 h-5 rounded-full border-2 transition-transform ${
                  newColor === hex ? 'border-[#161F18] scale-110' : 'border-transparent'
                }`}
                style={{ backgroundColor: hex }}
                aria-label={`Pilih warna ${hex}`}
              />
            ))}
          </div>
        </form>

        {/* List of Existing Account Types */}
        <div className="space-y-2 pt-1">
          <div className="text-xs font-semibold text-[#161F18]">
            Daftar Tipe Akun ({accountTypes.length})
          </div>

          {isLoading ? (
            <div className="py-6 text-center text-xs text-[#8B968D]">Memuat tipe akun...</div>
          ) : accountTypes.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#8B968D]">
              Belum ada tipe akun.
            </div>
          ) : (
            <div className="divide-y divide-[#EDF1EB] border border-[#EDF1EB] rounded-xl overflow-hidden">
              {accountTypes.map((at) => {
                const isEditing = editingId === at.id;
                const badgeColor = at.color || '#64748B';

                return (
                  <div
                    key={at.id}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 bg-white hover:bg-[#FAFAF8]"
                  >
                    {isEditing ? (
                      <div className="flex-1 flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                          <Input
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="h-7 text-xs rounded-lg flex-1"
                            maxLength={50}
                            autoFocus
                          />
                          <Select value={editIcon} onValueChange={setEditIcon}>
                            <SelectTrigger className="h-7 w-28 text-xs rounded-lg">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl">
                              {ICON_OPTIONS.map(({ value, label, Icon }) => (
                                <SelectItem key={value} value={value} className="text-xs">
                                  <span className="flex items-center gap-1.5">
                                    <Icon className="w-3 h-3" />
                                    {label}
                                  </span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => handleUpdate(at.id)}
                            disabled={updateMutation.isPending || !editName.trim()}
                            className="h-7 w-7 text-[#529E42]"
                            title="Simpan"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={cancelEdit}
                            className="h-7 w-7 text-[#8B968D]"
                            title="Batal"
                          >
                            <X className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {COLOR_OPTIONS.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => setEditColor(hex)}
                              className={`w-4 h-4 rounded-full border-2 ${
                                editColor === hex ? 'border-[#161F18]' : 'border-transparent'
                              }`}
                              style={{ backgroundColor: hex }}
                              aria-label={`Warna ${hex}`}
                            />
                          ))}
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: `${badgeColor}18`,
                              color: badgeColor,
                            }}
                          >
                            {renderAccountTypeIconComponent(at.icon, 'w-3.5 h-3.5')}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-[#161F18] truncate">
                                {at.name}
                              </span>
                              {at.is_default && (
                                <span
                                  className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#F3F5F2] text-[#6D776F]"
                                  title="Tipe bawaan sistem tidak dapat dihapus"
                                >
                                  Bawaan
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-[#8B968D] block truncate">
                              kode: {at.code}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => startEdit(at)}
                            className="h-7 w-7 text-[#6D776F] hover:text-[#161F18]"
                            title="Ubah tipe"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            disabled={at.is_default || deleteMutation.isPending}
                            onClick={() => handleDelete(at)}
                            className="h-7 w-7 text-red-500 hover:text-red-600 disabled:opacity-30"
                            title={at.is_default ? 'Bawaan - tidak dapat dihapus' : 'Hapus tipe'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
