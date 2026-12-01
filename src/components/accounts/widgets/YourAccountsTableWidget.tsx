import React, { useState, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Landmark,
  Smartphone,
  Banknote,
  CreditCard,
  MoreHorizontal,
  Search,
  ArrowUpRight,
  ArrowDownRight,
  Edit2,
  ArrowRightLeft,
  CheckCircle2,
  XCircle,
  Trash2,
  ChevronDown,
  ChevronRight,
  FolderPlus,
  CornerDownRight,
} from 'lucide-react';
import { AccountWithAnalytics, AccountTabFilter } from '../types';
import {
  ACCOUNT_TYPE_LABELS,
  POCKET_KIND_LABELS,
  getAccountTypeLabel,
} from '../constants';
import { formatCurrency } from '@/lib/currency';
import { AccountType, FundType } from '@/types/finance';
import { renderAccountTypeIconComponent } from '../dialogs/AccountTypesDialog';

interface YourAccountsTableWidgetProps {
  accounts: AccountWithAnalytics[];
  accountTypes?: AccountType[];
  onEdit: (account: AccountWithAnalytics) => void;
  onAddPocket?: (parentAccount: AccountWithAnalytics) => void;
  onTransfer: (account: AccountWithAnalytics, destinationId?: string) => void;
  onToggleStatus: (account: AccountWithAnalytics) => void;
  onDelete: (account: AccountWithAnalytics) => void;
}

export const YourAccountsTableWidget: React.FC<YourAccountsTableWidgetProps> = ({
  accounts,
  accountTypes = [],
  onEdit,
  onAddPocket,
  onTransfer,
  onToggleStatus,
  onDelete,
}) => {
  const [activeTab, setActiveTab] = useState<AccountTabFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchInput, setShowSearchInput] = useState(false);
  const [collapsedParents, setCollapsedParents] = useState<Record<string, boolean>>({});

  // Separate top-level parent accounts and map child pockets by parent_id
  const { parentAccounts, pocketsByParent } = useMemo(() => {
    const parents: AccountWithAnalytics[] = [];
    const byParent = new Map<string, AccountWithAnalytics[]>();

    for (const acc of accounts) {
      if (acc.parent_id) {
        const list = byParent.get(acc.parent_id) || [];
        list.push(acc);
        byParent.set(acc.parent_id, list);
      } else {
        parents.push(acc);
      }
    }

    return { parentAccounts: parents, pocketsByParent: byParent };
  }, [accounts]);

  // Dynamic filter tabs based on accountTypes + any extra codes present on parentAccounts
  const filterTabs = useMemo(() => {
    const countByCode = new Map<string, number>();
    for (const acc of parentAccounts) {
      countByCode.set(acc.type, (countByCode.get(acc.type) ?? 0) + 1);
    }

    const tabs: { code: string; label: string; count: number }[] = [
      { code: 'all', label: 'All', count: parentAccounts.length },
    ];

    const seen = new Set<string>();
    if (accountTypes.length > 0) {
      for (const at of accountTypes) {
        seen.add(at.code);
        tabs.push({
          code: at.code,
          label: at.name,
          count: countByCode.get(at.code) ?? 0,
        });
      }
    } else {
      for (const [code, label] of Object.entries(ACCOUNT_TYPE_LABELS)) {
        if (code === 'other' && !(countByCode.get(code) ?? 0)) continue;
        seen.add(code);
        tabs.push({
          code,
          label,
          count: countByCode.get(code) ?? 0,
        });
      }
    }

    // Add any type codes present in parentAccounts that weren't in accountTypes
    for (const acc of parentAccounts) {
      if (!seen.has(acc.type)) {
        seen.add(acc.type);
        tabs.push({
          code: acc.type,
          label: getAccountTypeLabel(acc.type, acc.account_type_name),
          count: countByCode.get(acc.type) ?? 0,
        });
      }
    }

    return tabs;
  }, [parentAccounts, accountTypes]);

  // Filtered parent accounts (also matches child pocket names during search)
  const filteredParents = useMemo(() => {
    return parentAccounts.filter((a) => {
      if (activeTab !== 'all' && a.type !== activeTab) {
        return false;
      }
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchName = a.name.toLowerCase().includes(query);
        const matchNumber = a.account_number?.toLowerCase().includes(query);
        const childPockets = pocketsByParent.get(a.id) || [];
        const matchPocket = childPockets.some((p) => p.name.toLowerCase().includes(query));
        return matchName || matchNumber || matchPocket;
      }
      return true;
    });
  }, [parentAccounts, pocketsByParent, activeTab, searchQuery]);

  const toggleExpand = (parentId: string) => {
    setCollapsedParents((prev) => ({
      ...prev,
      [parentId]: !prev[parentId],
    }));
  };

  const renderAccountIcon = (
    type: FundType,
    iconName?: string | null,
    colorHex?: string | null
  ) => {
    switch (type) {
      case 'bank':
        return (
          <div className="w-8 h-8 rounded-lg bg-[#E8F1FC] text-[#2563EB] flex items-center justify-center shrink-0">
            <Landmark className="w-4 h-4" />
          </div>
        );
      case 'wallet':
        return (
          <div className="w-8 h-8 rounded-lg bg-[#F3E8FF] text-[#9333EA] flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
        );
      case 'cash':
        return (
          <div className="w-8 h-8 rounded-lg bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
            <Banknote className="w-4 h-4" />
          </div>
        );
      case 'credit_card':
        return (
          <div className="w-8 h-8 rounded-lg bg-[#FFFBEB] text-[#D97706] flex items-center justify-center shrink-0">
            <CreditCard className="w-4 h-4" />
          </div>
        );
      default: {
        const hex = colorHex || '#64748B';
        return (
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${hex}18`, color: hex }}
          >
            {renderAccountTypeIconComponent(iconName, 'w-4 h-4')}
          </div>
        );
      }
    }
  };

  const renderTypeBadge = (
    type: FundType,
    typeName?: string | null,
    colorHex?: string | null
  ) => {
    const label = getAccountTypeLabel(type, typeName);
    switch (type) {
      case 'bank':
        return (
          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#E8F1FC] text-[#2563EB]">
            {label}
          </span>
        );
      case 'wallet':
        return (
          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#F3E8FF] text-[#9333EA]">
            {label}
          </span>
        );
      case 'cash':
        return (
          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#ECFDF5] text-[#059669]">
            {label}
          </span>
        );
      case 'credit_card':
        return (
          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#FFFBEB] text-[#D97706]">
            {label}
          </span>
        );
      default: {
        const hex = colorHex || '#64748B';
        return (
          <span
            className="px-2 py-0.5 rounded-md text-[11px] font-medium"
            style={{ backgroundColor: `${hex}18`, color: hex }}
          >
            {label}
          </span>
        );
      }
    }
  };

  return (
    <Card className="rounded-2xl border border-[#EDF1EB] bg-white shadow-xs overflow-hidden">
      <CardContent className="p-0">
        {/* Header with Title, Filter Tabs, and Search */}
        <div className="p-4 sm:p-5 border-b border-[#EDF1EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#161F18]">Your Accounts</h2>

          <div className="flex items-center gap-1.5 w-full sm:w-auto justify-between sm:justify-end">
            {/* Dynamic Filter Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 max-w-[calc(100%-36px)] sm:max-w-none">
              {filterTabs.map((tab) => (
                <button
                  key={tab.code}
                  onClick={() => setActiveTab(tab.code)}
                  className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors shrink-0 ${
                    activeTab === tab.code
                      ? 'bg-[#EAF3DE] text-[#4E7934] font-semibold'
                      : 'text-[#6D776F] hover:text-[#161F18]'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              ))}
            </div>

            {/* Search Input toggle */}
            <div className="flex items-center ml-1 shrink-0">
              {showSearchInput ? (
                <div className="relative">
                  <Input
                    type="text"
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-7 w-32 sm:w-36 text-xs pl-7 pr-2 rounded-lg border-[#E2E8F0]"
                    autoFocus
                    onBlur={() => {
                      if (!searchQuery) setShowSearchInput(false);
                    }}
                  />
                  <Search className="w-3.5 h-3.5 absolute left-2 top-2 text-[#8B968D]" />
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowSearchInput(true)}
                  className="h-7 w-7 text-[#6D776F] hover:text-[#161F18] rounded-lg"
                >
                  <Search className="w-3.5 h-3.5" />
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Table Rows */}
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-[#EDF1EB] bg-[#FAFAF8] text-[11px] font-semibold text-[#8B968D]">
                <th className="py-2.5 px-4">Account</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Balance</th>
                <th className="py-2.5 px-3">Last Transaction</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1EB] text-[12px]">
              {filteredParents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#8B968D] text-xs">
                    No accounts found for this filter.
                  </td>
                </tr>
              ) : (
                filteredParents.map((account) => {
                  const childPockets = pocketsByParent.get(account.id) || [];
                  const hasPockets = childPockets.length > 0;
                  const isExpanded = !collapsedParents[account.id];
                  const pocketsBalance =
                    account.pockets_balance ??
                    childPockets.reduce((sum, p) => sum + p.balance, 0);
                  const displayBalance = hasPockets
                    ? account.total_balance ?? account.balance + pocketsBalance
                    : account.balance;

                  const percentChange = account.percentChange ?? 0;
                  const isPositiveChange = percentChange >= 0;
                  const isInactive = account.is_active === false;

                  return (
                    <React.Fragment key={account.id}>
                      <tr className="hover:bg-[#F9FAF8] transition-colors group">
                        {/* Account Column */}
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2">
                            {hasPockets ? (
                              <button
                                type="button"
                                onClick={() => toggleExpand(account.id)}
                                className="w-5 h-5 rounded hover:bg-[#EDF1EB] flex items-center justify-center text-[#6D776F] shrink-0"
                                title={isExpanded ? 'Sembunyikan kantong' : 'Tampilkan kantong'}
                              >
                                {isExpanded ? (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5" />
                                )}
                              </button>
                            ) : (
                              <span className="w-5 shrink-0" />
                            )}

                            {renderAccountIcon(
                              account.type,
                              account.account_type_icon,
                              account.account_type_color
                            )}

                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-[#161F18] leading-tight truncate">
                                  {account.name}
                                </span>
                                {hasPockets && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#EAF3DE] text-[#4E7934] text-[10px] font-semibold shrink-0">
                                    {childPockets.length} Kantong
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-[#8B968D] block truncate">
                                {account.account_number ||
                                  (account.type === 'cash'
                                    ? 'Physical cash'
                                    : getAccountTypeLabel(account.type, account.account_type_name))}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Type Column */}
                        <td className="py-2.5 px-3">
                          {renderTypeBadge(
                            account.type,
                            account.account_type_name,
                            account.account_type_color
                          )}
                        </td>

                        {/* Balance & Trend Column */}
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-3">
                            <div>
                              <span
                                className={`font-semibold block leading-tight ${
                                  displayBalance < 0 ? 'text-[#DE4436]' : 'text-[#161F18]'
                                }`}
                              >
                                {formatCurrency(displayBalance)}
                              </span>
                              {hasPockets ? (
                                <span className="text-[10px] text-[#6D776F] block mt-0.5">
                                  Utama: {formatCurrency(account.balance)} • Kantong:{' '}
                                  {formatCurrency(pocketsBalance)}
                                </span>
                              ) : (
                                <div className="flex items-center gap-0.5 text-[10px] mt-0.5">
                                  {percentChange === 0 ? (
                                    <span className="text-[#8B968D]">- 0.0%</span>
                                  ) : isPositiveChange ? (
                                    <>
                                      <ArrowUpRight className="w-2.5 h-2.5 text-[#529E42]" />
                                      <span className="text-[#529E42] font-medium">
                                        {Math.abs(percentChange)}%
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <ArrowDownRight className="w-2.5 h-2.5 text-[#DE4436]" />
                                      <span className="text-[#DE4436] font-medium">
                                        {Math.abs(percentChange)}%
                                      </span>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Mini Sparkline in row */}
                            {!hasPockets && (
                              <div className="w-12 h-4 hidden sm:block">
                                <svg viewBox="0 0 48 16" className="w-full h-full overflow-visible">
                                  <path
                                    d={
                                      isPositiveChange
                                        ? 'M 2 12 Q 14 14, 24 8 T 46 3'
                                        : 'M 2 3 Q 14 5, 24 10 T 46 13'
                                    }
                                    fill="none"
                                    stroke={
                                      percentChange === 0
                                        ? '#94A3B8'
                                        : isPositiveChange
                                        ? '#529E42'
                                        : '#DE4436'
                                    }
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                  />
                                </svg>
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Last Transaction Column */}
                        <td className="py-2.5 px-3">
                          {account.lastTransaction ? (
                            <div>
                              <span className="font-medium text-[#161F18] block leading-tight truncate max-w-[140px]">
                                {account.lastTransaction.description}
                              </span>
                              <span className="text-[10px] text-[#8B968D]">
                                {new Date(account.lastTransaction.date).toLocaleDateString(
                                  'id-ID',
                                  { day: 'numeric', month: 'short', year: 'numeric' }
                                )}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[10px] text-[#8B968D] italic">
                              No transaction
                            </span>
                          )}
                        </td>

                        {/* Status Column */}
                        <td className="py-2.5 px-3">
                          {isInactive ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-500">
                              Inactive
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#EAF3DE] text-[#4E7934]">
                              Active
                            </span>
                          )}
                        </td>

                        {/* Actions Column */}
                        <td className="py-2.5 px-3 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-[#8B968D] hover:text-[#161F18] rounded-lg"
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48 rounded-xl">
                              {onAddPocket && (
                                <DropdownMenuItem
                                  onClick={() => onAddPocket(account)}
                                  className="cursor-pointer gap-2 text-xs font-medium text-[#4E7934]"
                                >
                                  <FolderPlus className="w-3.5 h-3.5" />
                                  <span>+ Tambah Kantong</span>
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem
                                onClick={() => onTransfer(account)}
                                className="cursor-pointer gap-2 text-xs"
                              >
                                <ArrowRightLeft className="w-3.5 h-3.5 text-blue-500" />
                                <span>Pindah Saldo</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => onEdit(account)}
                                className="cursor-pointer gap-2 text-xs"
                              >
                                <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                                <span>Edit Account</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => onToggleStatus(account)}
                                className="cursor-pointer gap-2 text-xs"
                              >
                                {isInactive ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                    <span>Set as Active</span>
                                  </>
                                ) : (
                                  <>
                                    <XCircle className="w-3.5 h-3.5 text-amber-500" />
                                    <span>Set as Inactive</span>
                                  </>
                                )}
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => onDelete(account)}
                                className="cursor-pointer gap-2 text-xs text-red-600 focus:text-red-600 focus:bg-red-50"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-red-600" />
                                <span>Delete</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>

                      {/* Nested Child Pocket Rows */}
                      {hasPockets &&
                        isExpanded &&
                        childPockets.map((pocket) => {
                          const targetAmount = pocket.target_amount ?? 0;
                          const hasTarget = targetAmount > 0;
                          const progressPct = hasTarget
                            ? Math.min(100, Math.max(0, Math.round((pocket.balance / targetAmount) * 100)))
                            : 0;
                          const pocketInactive = pocket.is_active === false;

                          return (
                            <tr
                              key={pocket.id}
                              className="bg-[#FAFCF9] hover:bg-[#F3F8F0] transition-colors"
                            >
                              {/* Pocket Name */}
                              <td className="py-2 px-4 pl-10">
                                <div className="flex items-center gap-2 min-w-0">
                                  <CornerDownRight className="w-3.5 h-3.5 text-[#8B968D] shrink-0" />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-medium text-[#161F18] truncate">
                                        {pocket.name}
                                      </span>
                                      {pocket.pocket_kind && (
                                        <span className="px-1.5 py-0.5 rounded bg-white border border-[#E2E8E0] text-[10px] text-[#6D776F] shrink-0">
                                          {POCKET_KIND_LABELS[pocket.pocket_kind] ?? pocket.pocket_kind}
                                        </span>
                                      )}
                                    </div>
                                    {hasTarget && (
                                      <div className="mt-1 flex items-center gap-2">
                                        <div className="w-24 h-1.5 rounded-full bg-[#E5EAE3] overflow-hidden">
                                          <div
                                            className="h-full bg-[#529E42] rounded-full transition-all"
                                            style={{ width: `${progressPct}%` }}
                                          />
                                        </div>
                                        <span className="text-[10px] text-[#6D776F]">
                                          {progressPct}% dari {formatCurrency(targetAmount)}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>

                              {/* Pocket Type Label */}
                              <td className="py-2 px-3">
                                <span className="text-[11px] text-[#8B968D]">Kantong</span>
                              </td>

                              {/* Pocket Balance */}
                              <td className="py-2 px-3">
                                <span
                                  className={`font-semibold text-xs ${
                                    pocket.balance < 0 ? 'text-[#DE4436]' : 'text-[#161F18]'
                                  }`}
                                >
                                  {formatCurrency(pocket.balance)}
                                </span>
                              </td>

                              {/* Pocket Last Transaction */}
                              <td className="py-2 px-3">
                                {pocket.lastTransaction ? (
                                  <span className="text-[11px] text-[#6D776F] truncate max-w-[140px] block">
                                    {pocket.lastTransaction.description}
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-[#8B968D] italic">-</span>
                                )}
                              </td>

                              {/* Pocket Status */}
                              <td className="py-2 px-3">
                                {pocketInactive ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-500">
                                    Inactive
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#EAF3DE] text-[#4E7934]">
                                    Active
                                  </span>
                                )}
                              </td>

                              {/* Pocket Actions */}
                              <td className="py-2 px-3 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => onTransfer(account, pocket.id)}
                                    className="h-6 px-2 text-[11px] text-[#4E7934] hover:bg-[#EAF3DE] rounded-md gap-1"
                                    title="Pindah saldo ke kantong ini"
                                  >
                                    <ArrowRightLeft className="w-3 h-3" />
                                    <span className="hidden xl:inline">Isi</span>
                                  </Button>
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6 text-[#8B968D] hover:text-[#161F18] rounded-md"
                                      >
                                        <MoreHorizontal className="w-3.5 h-3.5" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-44 rounded-xl">
                                      <DropdownMenuItem
                                        onClick={() => onTransfer(pocket)}
                                        className="cursor-pointer gap-2 text-xs"
                                      >
                                        <ArrowRightLeft className="w-3.5 h-3.5 text-blue-500" />
                                        <span>Pindah Saldo</span>
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={() => onEdit(pocket)}
                                        className="cursor-pointer gap-2 text-xs"
                                      >
                                        <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                                        <span>Edit Kantong</span>
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={() => onToggleStatus(pocket)}
                                        className="cursor-pointer gap-2 text-xs"
                                      >
                                        {pocketInactive ? (
                                          <>
                                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                            <span>Set as Active</span>
                                          </>
                                        ) : (
                                          <>
                                            <XCircle className="w-3.5 h-3.5 text-amber-500" />
                                            <span>Set as Inactive</span>
                                          </>
                                        )}
                                      </DropdownMenuItem>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        onClick={() => onDelete(pocket)}
                                        className="cursor-pointer gap-2 text-xs text-red-600 focus:text-red-600 focus:bg-red-50"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 text-red-600" />
                                        <span>Delete Kantong</span>
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
};
