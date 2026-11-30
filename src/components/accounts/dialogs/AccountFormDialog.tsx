import React, { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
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
import { Switch } from '@/components/ui/switch';
import { FundSource, FundType } from '@/types/finance';
import { ACCOUNT_TYPE_LABELS, POCKET_KIND_LABELS } from '../constants';
import { useAccountTypes } from '@/hooks/useAccountTypes';

export interface AccountFormSubmitData {
  name: string;
  balance: number; // in cents
  type: FundType;
  account_type_id?: string | null;
  parent_id?: string | null;
  target_amount?: number | null;
  pocket_kind?: string | null;
  account_number?: string;
  account_holder_name?: string;
  is_active: boolean;
}

interface AccountFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account?: FundSource | null;
  parentAccounts?: FundSource[];
  defaultParentId?: string | null;
  onSubmit: (data: AccountFormSubmitData) => Promise<void>;
}

const ROOT_PARENT_VALUE = '__root__';

// Helper to format currency for input while preserving negative sign for credit cards/debt
const formatBalanceForInput = (value: number | string): string => {
  const str = String(value).trim();
  const isNegative = str.startsWith('-');
  const digits = str.replace(/[^\d]/g, '');
  if (!digits) return isNegative ? '-' : '';
  const formatted = new Intl.NumberFormat('id-ID').format(Number(digits));
  return isNegative ? `-${formatted}` : formatted;
};

export const AccountFormDialog: React.FC<AccountFormDialogProps> = ({
  open,
  onOpenChange,
  account,
  parentAccounts = [],
  defaultParentId = null,
  onSubmit,
}) => {
  const isEditing = !!account;
  const { data: accountTypes = [] } = useAccountTypes();

  const [name, setName] = useState('');
  const [type, setType] = useState<FundType>('bank');
  const [accountTypeId, setAccountTypeId] = useState<string | null>(null);
  const [parentId, setParentId] = useState<string | null>(null);
  const [pocketKind, setPocketKind] = useState<string>('saving');
  const [targetAmountInput, setTargetAmountInput] = useState('');
  const [balanceInput, setBalanceInput] = useState('0');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Exclude self (and any non-root accounts) from parent choices
  const availableParents = useMemo(() => {
    return parentAccounts.filter((p) => !p.parent_id && p.id !== account?.id);
  }, [parentAccounts, account?.id]);

  // Build type options from dynamic accountTypes with fallback to ACCOUNT_TYPE_LABELS
  const typeOptions = useMemo(() => {
    if (accountTypes.length > 0) {
      return accountTypes.map((at) => ({
        id: at.id,
        code: at.code,
        name: at.name,
      }));
    }
    return Object.entries(ACCOUNT_TYPE_LABELS).map(([code, label]) => ({
      id: null as string | null,
      code,
      name: label,
    }));
  }, [accountTypes]);

  useEffect(() => {
    if (!open) return;

    if (account) {
      setName(account.name || '');
      setType(account.type || 'bank');
      const matchedType = accountTypes.find(
        (at) => at.id === account.account_type_id || at.code === account.type
      );
      setAccountTypeId(account.account_type_id || matchedType?.id || null);
      setParentId(account.parent_id || null);
      setPocketKind(account.pocket_kind || 'saving');
      setTargetAmountInput(
        account.target_amount != null
          ? formatBalanceForInput(Math.round(account.target_amount / 100))
          : ''
      );
      const rupiah = Math.round(account.balance / 100);
      setBalanceInput(formatBalanceForInput(rupiah));
      setAccountNumber(account.account_number || '');
      setAccountHolderName(account.account_holder_name || '');
      setIsActive(account.is_active !== false);
    } else {
      const initialParent = defaultParentId
        ? availableParents.find((p) => p.id === defaultParentId) || null
        : null;

      setName('');
      setParentId(initialParent?.id || null);
      if (initialParent) {
        setType(initialParent.type || 'bank');
        const matchedType = accountTypes.find(
          (at) => at.id === initialParent.account_type_id || at.code === initialParent.type
        );
        setAccountTypeId(initialParent.account_type_id || matchedType?.id || null);
      } else {
        const defaultType = accountTypes.find((at) => at.code === 'bank') || accountTypes[0];
        setType(defaultType?.code || 'bank');
        setAccountTypeId(defaultType?.id || null);
      }
      setPocketKind('saving');
      setTargetAmountInput('');
      setBalanceInput('0');
      setAccountNumber('');
      setAccountHolderName('');
      setIsActive(true);
    }
  }, [account, defaultParentId, open, accountTypes, availableParents]);

  const handleParentChange = (val: string) => {
    if (val === ROOT_PARENT_VALUE) {
      setParentId(null);
      return;
    }
    setParentId(val);
    const parent = availableParents.find((p) => p.id === val);
    if (parent) {
      setType(parent.type || 'bank');
      const matched = accountTypes.find(
        (at) => at.id === parent.account_type_id || at.code === parent.type
      );
      setAccountTypeId(parent.account_type_id || matched?.id || null);
    }
  };

  const handleTypeChange = (codeVal: string) => {
    setType(codeVal);
    const matched = accountTypes.find((at) => at.code === codeVal);
    setAccountTypeId(matched?.id || null);
  };

  const handleBalanceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBalanceInput(formatBalanceForInput(e.target.value));
  };

  const handleTargetAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^\d]/g, '');
    setTargetAmountInput(raw ? formatBalanceForInput(raw) : '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      setIsSubmitting(true);
      const rawNum = balanceInput.trim();
      const isNegative = rawNum.startsWith('-');
      const cleanDigits = rawNum.replace(/[^\d]/g, '');
      const parsedRupiah = (Number(cleanDigits) || 0) * (isNegative ? -1 : 1);
      const balanceInCents = parsedRupiah * 100;

      const cleanTargetDigits = targetAmountInput.replace(/[^\d]/g, '');
      const targetAmountInCents =
        parentId && cleanTargetDigits ? Number(cleanTargetDigits) * 100 : null;

      await onSubmit({
        name: name.trim(),
        balance: balanceInCents,
        type,
        account_type_id: accountTypeId,
        parent_id: parentId,
        target_amount: targetAmountInCents,
        pocket_kind: parentId ? pocketKind : null,
        account_number: accountNumber.trim() || undefined,
        account_holder_name: accountHolderName.trim() || undefined,
        is_active: isActive,
      });

      onOpenChange(false);
    } catch (error) {
      console.error('Failed to save account:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isPocket = !!parentId;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-md rounded-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-[#161F18]">
            {isEditing
              ? isPocket
                ? 'Edit Kantong'
                : 'Edit Account'
              : isPocket
              ? 'Tambah Kantong Baru'
              : 'Add New Account'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Parent Account Selector (Rekening Induk vs Kantong) */}
          {availableParents.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="parent-account" className="text-xs font-semibold text-[#161F18]">
                Rekening Induk (Opsional)
              </Label>
              <Select
                value={parentId || ROOT_PARENT_VALUE}
                onValueChange={handleParentChange}
              >
                <SelectTrigger id="parent-account" className="rounded-xl border-[#EDF1EB] text-sm">
                  <SelectValue placeholder="Pilih rekening induk" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value={ROOT_PARENT_VALUE}>
                    Rekening Utama (Induk)
                  </SelectItem>
                  {availableParents.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      Kantong di: {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Account / Pocket Name */}
          <div className="space-y-1.5">
            <Label htmlFor="account-name" className="text-xs font-semibold text-[#161F18]">
              {isPocket ? 'Nama Kantong' : 'Account Name'}{' '}
              <span className="text-red-500">*</span>
            </Label>
            <Input
              id="account-name"
              placeholder={
                isPocket
                  ? 'cth. Dana Darurat, Belanja Bulanan, Pajak'
                  : 'e.g. BCA Main Account, GoPay, Cash'
              }
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-xl border-[#EDF1EB] text-sm"
              required
            />
          </div>

          {/* Account Type */}
          <div className="space-y-1.5">
            <Label htmlFor="account-type" className="text-xs font-semibold text-[#161F18]">
              Tipe Akun <span className="text-red-500">*</span>
            </Label>
            <Select value={type} onValueChange={handleTypeChange}>
              <SelectTrigger id="account-type" className="rounded-xl border-[#EDF1EB] text-sm">
                <SelectValue placeholder="Pilih tipe akun" />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                {typeOptions.map((opt) => (
                  <SelectItem key={opt.code} value={opt.code}>
                    {opt.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Pocket Kind & Target Amount when creating/editing a Pocket */}
          {isPocket && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-[#FAFAF8] border border-[#EDF1EB]">
              <div className="space-y-1.5">
                <Label htmlFor="pocket-kind" className="text-xs font-semibold text-[#161F18]">
                  Jenis Kantong
                </Label>
                <Select value={pocketKind} onValueChange={setPocketKind}>
                  <SelectTrigger id="pocket-kind" className="rounded-xl border-[#EDF1EB] text-xs bg-white h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    {Object.entries(POCKET_KIND_LABELS).map(([k, label]) => (
                      <SelectItem key={k} value={k} className="text-xs">
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="target-amount" className="text-xs font-semibold text-[#161F18]">
                  Target Saldo (Opsional)
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#737E75]">
                    Rp
                  </span>
                  <Input
                    id="target-amount"
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={targetAmountInput}
                    onChange={handleTargetAmountChange}
                    className="pl-9 pr-2.5 h-9 text-right font-semibold text-xs text-[#161F18] rounded-xl border-[#EDF1EB] bg-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Initial / Current Balance */}
          <div className="space-y-1.5">
            <Label htmlFor="account-balance" className="text-xs font-semibold text-[#161F18]">
              {isEditing ? 'Current Balance' : 'Initial Balance'}
            </Label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#737E75]">
                Rp
              </span>
              <Input
                id="account-balance"
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={balanceInput}
                onChange={handleBalanceChange}
                className="pl-11 pr-3 text-right font-bold text-sm text-[#161F18] rounded-xl border-[#EDF1EB] focus-visible:ring-1 focus-visible:ring-[#529E42]"
              />
            </div>
            <p className="text-[11px] text-[#8B968D]">
              Gunakan tanda minus (misal: -2.000.000) untuk kartu kredit atau saldo hutang.
            </p>
          </div>

          {/* Account Number & Holder Name (mainly for top-level accounts) */}
          {!isPocket && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="account-number" className="text-xs font-semibold text-[#161F18]">
                  Account Number / Handle / Card Digits
                </Label>
                <Input
                  id="account-number"
                  placeholder="e.g. 1234 5678 9012, @username, or **** 7890"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className="rounded-xl border-[#EDF1EB] text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="holder-name" className="text-xs font-semibold text-[#161F18]">
                  Account Holder Name (Optional)
                </Label>
                <Input
                  id="holder-name"
                  placeholder="e.g. Alex Johnson"
                  value={accountHolderName}
                  onChange={(e) => setAccountHolderName(e.target.value)}
                  className="rounded-xl border-[#EDF1EB] text-sm"
                />
              </div>
            </>
          )}

          {/* Is Active Toggle */}
          <div className="flex items-center justify-between pt-2 border-t border-[#EDF1EB]">
            <div>
              <span className="text-xs font-semibold text-[#161F18] block">Active Account</span>
              <span className="text-[11px] text-[#8B968D] block">
                Include this account in total balances and transactions
              </span>
            </div>
            <Switch checked={isActive} onCheckedChange={setIsActive} />
          </div>

          <DialogFooter className="pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl text-xs"
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="rounded-xl text-xs bg-[#529E42] hover:bg-[#3E7A31] text-white"
              disabled={isSubmitting || !name.trim()}
            >
              {isSubmitting
                ? 'Saving...'
                : isEditing
                ? 'Save Changes'
                : isPocket
                ? 'Buat Kantong'
                : 'Create Account'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
