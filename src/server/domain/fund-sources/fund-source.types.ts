export type FundSourceType = string;

export interface FundSourceDTO {
  id: string;
  userId: string;
  name: string;
  type: FundSourceType;
  accountTypeId?: string | null;
  accountTypeName?: string | null;
  accountTypeIcon?: string | null;
  accountTypeColor?: string | null;
  parentId?: string | null;
  targetAmount?: number | null;
  pocketKind?: string | null;
  pockets?: FundSourceDTO[];
  pocketsBalance?: number;
  totalBalance?: number;
  balance: number; // Rupiah murni (e.g. 1500000)
  accountNumber?: string | null;
  accountHolderName?: string | null;
  cardExpiry?: string | null;
  colorTheme?: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface CreateFundSourceDTO {
  name: string;
  accountTypeId?: string;
  type?: FundSourceType;
  parentId?: string | null;
  targetAmount?: number | null;
  pocketKind?: string | null;
  balance?: number; // Rupiah murni
  accountNumber?: string | null;
  accountHolderName?: string | null;
  cardExpiry?: string | null;
  colorTheme?: string | null;
  isActive?: boolean;
}

export interface UpdateFundSourceDTO {
  name?: string;
  accountTypeId?: string;
  type?: FundSourceType;
  parentId?: string | null;
  targetAmount?: number | null;
  pocketKind?: string | null;
  accountNumber?: string | null;
  accountHolderName?: string | null;
  cardExpiry?: string | null;
  colorTheme?: string | null;
  isActive?: boolean;
}

export interface BalanceSummaryDTO {
  totalBalance: number; // Rupiah murni
  accountCount: number;
  byType: Record<string, number>;
  accounts: FundSourceDTO[];
}

export interface IFundSourceService {
  list(activeOnly?: boolean): Promise<FundSourceDTO[]>;
  getById(id: string): Promise<FundSourceDTO>;
  create(payload: CreateFundSourceDTO): Promise<FundSourceDTO>;
  update(id: string, payload: UpdateFundSourceDTO): Promise<FundSourceDTO>;
  delete(id: string): Promise<void>;
  getBalanceSummary(): Promise<BalanceSummaryDTO>;
}
