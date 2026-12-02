import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  storage,
  userStorage,
  categoryStorage,
  accountTypeStorage,
  fundSourceStorage,
  transactionStorage,
  aiConfigStorage,
  financialGoalsStorage,
} from '@/lib/storage';
import { apiClient } from '@/lib/api-client';

// Mock the API client layer
vi.mock('@/lib/api-client', () => ({
  apiClient: {
    categories: {
      list: vi.fn(),
      getById: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    accountTypes: {
      list: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    fundSources: {
      list: vi.fn(),
      getById: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    transactions: {
      list: vi.fn(),
      getById: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      transfer: vi.fn(),
    },
    budgets: {
      getCurrent: vi.fn(),
      getDetails: vi.fn(),
      getHistory: vi.fn(),
      getWithItems: vi.fn(),
      getPrevious: vi.fn(),
      upsert: vi.fn(),
    },
    beneficiaries: {
      list: vi.fn(),
      getById: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    },
    financialGoals: {
      list: vi.fn(),
      getById: vi.fn(),
      upsert: vi.fn(),
      delete: vi.fn(),
    },
    ai: {
      chat: vi.fn(),
      insights: vi.fn(),
    },
  },
}));

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(window, 'localStorage', { value: localStorageMock });

describe('Storage (REST API Bridge)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorageMock.clear();
  });

  describe('categoryStorage', () => {
    it('creates a category via apiClient', async () => {
      const mockCategory = {
        id: 'cat1',
        name: 'Food',
        userId: 'user1',
        type: 'expense' as const,
        parentId: null,
        color: null,
        icon: null,
        description: null,
        sortOrder: null,
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      (apiClient.categories.create as any).mockResolvedValue(mockCategory);

      const category = await categoryStorage.create('Food', 'user1', 'expense', null);

      expect(apiClient.categories.create).toHaveBeenCalledWith({
        name: 'Food',
        type: 'expense',
        parentId: null,
        color: undefined,
        icon: undefined,
        description: undefined,
        sortOrder: undefined,
        isActive: true,
      });

      expect(category).toEqual({
        id: 'cat1',
        name: 'Food',
        userId: 'user1',
        type: 'expense',
        parentId: null,
        createdAt: mockCategory.createdAt,
        color: null,
        icon: null,
        description: null,
        sort_order: null,
        is_active: true,
      });
    });

    it('creates a subcategory via apiClient', async () => {
      const mockCategory = {
        id: 'cat2',
        name: 'Groceries',
        userId: 'user1',
        type: 'expense' as const,
        parentId: 'cat1',
        color: null,
        icon: null,
        description: null,
        sortOrder: null,
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      (apiClient.categories.create as any).mockResolvedValue(mockCategory);

      const category = await categoryStorage.create('Groceries', 'user1', 'expense', 'cat1');

      expect(category).toEqual({
        id: 'cat2',
        name: 'Groceries',
        userId: 'user1',
        type: 'expense',
        parentId: 'cat1',
        createdAt: mockCategory.createdAt,
        color: null,
        icon: null,
        description: null,
        sort_order: null,
        is_active: true,
      });
    });
  });

  describe('accountTypeStorage', () => {
    it('fetches and maps account types via apiClient', async () => {
      const mockTypes = [
        {
          id: 'at-1',
          userId: '',
          code: 'bank',
          name: 'Bank Account',
          icon: 'Landmark',
          color: '#3b82f6',
          isDefault: true,
          sortOrder: 1,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-02T00:00:00Z',
        },
        {
          id: 'at-2',
          userId: 'user-1',
          code: 'crypto',
          name: 'Crypto Wallet',
          icon: null,
          color: null,
          isDefault: false,
          sortOrder: 5,
          createdAt: '2026-01-03T00:00:00Z',
          updatedAt: '2026-01-03T00:00:00Z',
        },
      ];
      (apiClient.accountTypes.list as any).mockResolvedValue(mockTypes);

      const types = await accountTypeStorage.getAll('user-1');

      expect(apiClient.accountTypes.list).toHaveBeenCalledTimes(1);
      expect(types).toEqual([
        {
          id: 'at-1',
          user_id: 'user-1',
          code: 'bank',
          name: 'Bank Account',
          icon: 'Landmark',
          color: '#3b82f6',
          is_default: true,
          sort_order: 1,
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-02T00:00:00Z',
        },
        {
          id: 'at-2',
          user_id: 'user-1',
          code: 'crypto',
          name: 'Crypto Wallet',
          icon: null,
          color: null,
          is_default: false,
          sort_order: 5,
          created_at: '2026-01-03T00:00:00Z',
          updated_at: '2026-01-03T00:00:00Z',
        },
      ]);
    });

    it('creates, updates, and deletes an account type via apiClient', async () => {
      const createdDto = {
        id: 'at-3',
        userId: 'user-1',
        code: 'reksadana',
        name: 'Reksa Dana',
        icon: 'TrendingUp',
        color: '#10b981',
        isDefault: false,
        sortOrder: 6,
        createdAt: '2026-01-04T00:00:00Z',
        updatedAt: '2026-01-04T00:00:00Z',
      };
      (apiClient.accountTypes.create as any).mockResolvedValue(createdDto);

      const created = await accountTypeStorage.create({
        name: 'Reksa Dana',
        code: 'reksadana',
        icon: 'TrendingUp',
        color: '#10b981',
        sortOrder: 6,
      });

      expect(apiClient.accountTypes.create).toHaveBeenCalledWith({
        name: 'Reksa Dana',
        code: 'reksadana',
        icon: 'TrendingUp',
        color: '#10b981',
        sortOrder: 6,
      });
      expect(created.id).toBe('at-3');
      expect(created.is_default).toBe(false);
      expect(created.sort_order).toBe(6);

      const updatedDto = { ...createdDto, name: 'Reksa Dana Pasar Uang', sortOrder: 2 };
      (apiClient.accountTypes.update as any).mockResolvedValue(updatedDto);

      const updated = await accountTypeStorage.update('at-3', {
        name: 'Reksa Dana Pasar Uang',
        sortOrder: 2,
      });

      expect(apiClient.accountTypes.update).toHaveBeenCalledWith('at-3', {
        name: 'Reksa Dana Pasar Uang',
        sortOrder: 2,
      });
      expect(updated.name).toBe('Reksa Dana Pasar Uang');
      expect(updated.sort_order).toBe(2);

      (apiClient.accountTypes.delete as any).mockResolvedValue(undefined);
      await accountTypeStorage.delete('at-3');
      expect(apiClient.accountTypes.delete).toHaveBeenCalledWith('at-3');
    });
  });

  describe('fundSourceStorage', () => {
    it('creates a fund source via apiClient (converting cents <-> Rupiah)', async () => {
      const mockFundSource = {
        id: 'fs1',
        name: 'BCA',
        balance: 100000, // API returns Rupiah
        userId: 'user1',
        type: 'bank' as const,
        createdAt: new Date().toISOString(),
        accountNumber: null,
        accountHolderName: null,
        cardExpiry: null,
        colorTheme: 'lime',
        isActive: true,
      };
      (apiClient.fundSources.create as any).mockResolvedValue(mockFundSource);

      // Caller passes cents (10000000 cents = Rp 100.000)
      const fundSource = await fundSourceStorage.create('BCA', 10000000, 'user1');

      expect(apiClient.fundSources.create).toHaveBeenCalledWith({
        name: 'BCA',
        balance: 100000, // API receives Rupiah
        type: 'bank',
        accountNumber: null,
        accountHolderName: null,
        cardExpiry: null,
        colorTheme: 'lime',
        isActive: true,
      });

      expect(fundSource.id).toBe('fs1');
      expect(fundSource.name).toBe('BCA');
      expect(fundSource.balance).toBe(10000000); // Returned to UI in cents
    });

    it('fetches and maps custom account types and nested multi-pockets in cents', async () => {
      const mockList = [
        {
          id: 'fs-parent',
          userId: 'user1',
          name: 'Jago Utama',
          type: 'bank',
          accountTypeId: 'at-1',
          accountTypeName: 'Bank Account',
          accountTypeIcon: 'Landmark',
          accountTypeColor: '#3b82f6',
          parentId: null,
          targetAmount: null,
          pocketKind: null,
          balance: 2000000, // Rupiah
          pocketsBalance: 1500000, // Rupiah
          totalBalance: 3500000, // Rupiah
          accountNumber: '123456',
          accountHolderName: 'Yann',
          cardExpiry: null,
          colorTheme: 'emerald',
          isActive: true,
          createdAt: '2026-01-01T00:00:00Z',
          pockets: [
            {
              id: 'fs-pocket-1',
              userId: 'user1',
              name: 'Kantong Pajak',
              type: 'bank',
              accountTypeId: 'at-1',
              accountTypeName: 'Bank Account',
              accountTypeIcon: 'Landmark',
              accountTypeColor: '#3b82f6',
              parentId: 'fs-parent',
              targetAmount: 5000000, // Rupiah
              pocketKind: 'saving',
              balance: 1500000, // Rupiah
              accountNumber: null,
              accountHolderName: null,
              cardExpiry: null,
              colorTheme: 'amber',
              isActive: true,
              createdAt: '2026-01-02T00:00:00Z',
            },
          ],
        },
      ];
      (apiClient.fundSources.list as any).mockResolvedValue(mockList);

      const sources = await fundSourceStorage.getAll('user1');

      expect(apiClient.fundSources.list).toHaveBeenCalledWith(false);
      expect(sources).toHaveLength(1);
      expect(sources[0]).toMatchObject({
        id: 'fs-parent',
        account_type_id: 'at-1',
        account_type_name: 'Bank Account',
        account_type_icon: 'Landmark',
        account_type_color: '#3b82f6',
        parent_id: null,
        balance: 200000000,
        pockets_balance: 150000000,
        total_balance: 350000000,
      });
      expect(sources[0].pockets).toHaveLength(1);
      expect(sources[0].pockets?.[0]).toMatchObject({
        id: 'fs-pocket-1',
        parent_id: 'fs-parent',
        target_amount: 500000000,
        pocket_kind: 'saving',
        balance: 150000000,
      });
    });

    it('creates and updates a pocket with account_type_id and parent_id (converting cents <-> Rupiah)', async () => {
      const mockPocket = {
        id: 'fs-pocket-new',
        userId: 'user1',
        name: 'Dana Darurat',
        type: 'bank',
        accountTypeId: 'at-1',
        parentId: 'fs-parent',
        targetAmount: 10000000, // Rupiah
        pocketKind: 'saving',
        balance: 500000, // Rupiah
        accountNumber: null,
        accountHolderName: null,
        cardExpiry: null,
        colorTheme: 'lime',
        isActive: true,
        createdAt: '2026-01-05T00:00:00Z',
      };
      (apiClient.fundSources.create as any).mockResolvedValue(mockPocket);

      const created = await fundSourceStorage.create('Dana Darurat', 50000000, 'user1', {
        account_type_id: 'at-1',
        parent_id: 'fs-parent',
        target_amount: 1000000000,
        pocket_kind: 'saving',
      });

      expect(apiClient.fundSources.create).toHaveBeenCalledWith({
        name: 'Dana Darurat',
        balance: 500000,
        type: undefined,
        accountNumber: null,
        accountHolderName: null,
        cardExpiry: null,
        colorTheme: 'lime',
        isActive: true,
        accountTypeId: 'at-1',
        parentId: 'fs-parent',
        targetAmount: 10000000,
        pocketKind: 'saving',
      });
      expect(created.parent_id).toBe('fs-parent');
      expect(created.account_type_id).toBe('at-1');
      expect(created.balance).toBe(50000000);
      expect(created.target_amount).toBe(1000000000);
      expect(created.pocket_kind).toBe('saving');

      (apiClient.fundSources.update as any).mockResolvedValue(undefined);
      await fundSourceStorage.update('fs-pocket-new', {
        name: 'Dana Darurat Bisnes',
        balance: 75000000,
        account_type_id: 'at-2',
        parent_id: 'fs-parent',
        target_amount: 1500000000,
        pocket_kind: 'spending',
      });

      expect(apiClient.fundSources.update).toHaveBeenCalledWith(
        'fs-pocket-new',
        expect.objectContaining({
          name: 'Dana Darurat Bisnes',
          balance: 750000,
          accountTypeId: 'at-2',
          parentId: 'fs-parent',
          targetAmount: 15000000,
          pocketKind: 'spending',
        })
      );
    });
  });

  describe('transactionStorage', () => {
    it('fetches transactions and converts amounts & fees from Rupiah to cents', async () => {
      (apiClient.transactions.list as any).mockResolvedValue([
        {
          id: 't-list-1',
          description: 'Transfer',
          amount: 250000,
          fee: 2500,
          type: 'transfer',
          transactionDate: '2026-01-01T00:00:00Z',
          createdAt: '2026-01-01T00:00:00Z',
          userId: 'user1',
          sourceFundId: 'fs1',
          destinationFundId: 'fs2',
          status: 'completed',
        },
      ]);

      const list = await transactionStorage.getAll('user1');
      expect(list).toHaveLength(1);
      expect(list[0].amount).toBe(25000000);
      expect(list[0].fee).toBe(250000);
    });

    it('creates a transaction via apiClient (converting cents <-> Rupiah)', async () => {
      const mockTransaction = {
        id: 't1',
        description: 'Lunch',
        amount: 50000, // API returns Rupiah
        type: 'expense' as const,
        transactionDate: new Date().toISOString(),
        userId: 'user1',
        categoryId: 'cat1',
        sourceFundId: 'fs1',
        destinationFundId: null,
        fee: 0,
        notes: null,
        status: 'completed',
        createdAt: new Date().toISOString(),
      };
      (apiClient.transactions.create as any).mockResolvedValue(mockTransaction);

      // Caller passes cents (5000000 cents = Rp 50.000)
      const transaction = await transactionStorage.create({
        description: 'Lunch',
        amount: 5000000,
        type: 'expense',
        transactionDate: mockTransaction.transactionDate,
        userId: 'user1',
        categoryId: 'cat1',
        sourceFundId: 'fs1',
      });

      expect(apiClient.transactions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          description: 'Lunch',
          amount: 50000, // API receives Rupiah
          type: 'expense',
        })
      );

      expect(transaction.id).toBe('t1');
      expect(transaction.amount).toBe(5000000); // Returned to UI in cents
      expect(transaction.fee).toBe(0);
    });

    it('updates a transaction and creates transfers converting cents to Rupiah', async () => {
      (apiClient.transactions.update as any).mockResolvedValue(undefined);
      await transactionStorage.update('t1', {
        amount: 7500000,
        fee: 100000,
      });

      expect(apiClient.transactions.update).toHaveBeenCalledWith(
        't1',
        expect.objectContaining({
          amount: 75000,
          fee: 1000,
        })
      );

      (apiClient.transactions.transfer as any).mockResolvedValue(undefined);
      await transactionStorage.createTransfer('fs1', 'fs2', 10000000, 650000);

      expect(apiClient.transactions.transfer).toHaveBeenCalledWith({
        fromFundId: 'fs1',
        toFundId: 'fs2',
        amount: 100000,
        fee: 6500,
      });
    });
  });

  describe('aiConfigStorage', () => {
    it('sets and gets provider', () => {
      aiConfigStorage.setProvider('gemini');
      expect(aiConfigStorage.getProvider()).toBe('gemini');
    });

    it('sets and gets OpenAI key', () => {
      aiConfigStorage.setOpenAIKey('test-key');
      expect(aiConfigStorage.getOpenAIKey()).toBe('test-key');
    });

    it('sets and gets Gemini key', () => {
      aiConfigStorage.setGeminiKey('test-key-2');
      expect(aiConfigStorage.getGeminiKey()).toBe('test-key-2');
    });

    it('gets active key', () => {
      aiConfigStorage.setProvider('openai');
      aiConfigStorage.setOpenAIKey('openai-key');
      aiConfigStorage.setGeminiKey('gemini-key');
      expect(aiConfigStorage.getActiveKey()).toBe('openai-key');

      aiConfigStorage.setProvider('gemini');
      expect(aiConfigStorage.getActiveKey()).toBe('gemini-key');
    });
  });

  describe('financialGoalsStorage', () => {
    it('fetches goals via apiClient', async () => {
      const mockGoals = [
        {
          id: 'goal-1',
          userId: 'user-1',
          name: 'Dana Cadangan Kas',
          description: 'Emergency reserve',
          targetAmount: 10000000,
          currentAmount: 5000000,
          category: 'savings',
          targetDate: '2026-12-31',
          status: 'active',
          priority: 10,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      ];

      (apiClient.financialGoals.list as any).mockResolvedValue(mockGoals);

      const goals = await financialGoalsStorage.getAll('user-1');
      expect(goals).toHaveLength(1);
      expect(goals[0].target_amount).toBe(10000000);
      expect(goals[0].current_amount).toBe(5000000);
      expect(goals[0].name).toBe('Dana Cadangan Kas');
    });

    it('upserts a goal via apiClient', async () => {
      const mockResult = {
        id: 'goal-new',
        userId: 'user-1',
        name: 'Investasi Mesin',
        description: null,
        targetAmount: 50000000,
        currentAmount: 10000000,
        category: 'investment',
        targetDate: '2027-01-01',
        status: 'active',
        priority: 0,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      };

      (apiClient.financialGoals.upsert as any).mockResolvedValue(mockResult);

      const result = await financialGoalsStorage.upsert({
        user_id: 'user-1',
        name: 'Investasi Mesin',
        target_amount: 50000000,
        current_amount: 10000000,
        category: 'investment',
        target_date: '2027-01-01',
        status: 'active',
      });

      expect(apiClient.financialGoals.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Investasi Mesin',
          targetAmount: 50000000,
          currentAmount: 10000000,
        })
      );
      expect(result.target_amount).toBe(50000000);
      expect(result.current_amount).toBe(10000000);
    });
  });
});
