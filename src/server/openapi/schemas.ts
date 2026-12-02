import { z } from "./zod-extend";
import {
  createTransactionSchema,
  updateTransactionSchema,
} from "@/server/domain/transactions/transaction.schema";
import {
  createFundSourceSchema,
  updateFundSourceSchema,
} from "@/server/domain/fund-sources/fund-source.schema";
import {
  createAccountTypeSchema,
  updateAccountTypeSchema,
} from "@/server/domain/account-types/account-type.schema";
import {
  createCategorySchema,
  updateCategorySchema,
} from "@/server/domain/categories/category.schema";
import { upsertBudgetSchema } from "@/server/domain/budgets/budget.schema";
import { createBeneficiarySchema } from "@/server/domain/beneficiaries/beneficiary.schema";
import { upsertFinancialGoalSchema } from "@/server/domain/financial-goals/financial-goal.schema";

// Re-export domain schemas so callers can verify alignment
export {
  createTransactionSchema,
  updateTransactionSchema,
  createFundSourceSchema,
  updateFundSourceSchema,
  createAccountTypeSchema,
  updateAccountTypeSchema,
  createCategorySchema,
  updateCategorySchema,
  upsertBudgetSchema,
  createBeneficiarySchema,
  upsertFinancialGoalSchema,
};

// ============================================================================
// Common Error & Utility Schemas
// ============================================================================

export const DomainErrorResponseSchema = z
  .object({
    error: z.string().openapi({ example: "Unauthorized: Kredensial tidak valid atau tidak ditemukan." }),
    code: z.string().optional().openapi({ example: "UNAUTHORIZED" }),
    details: z.unknown().optional(),
  })
  .openapi("DomainErrorResponse", {
    description: "Standard runtime error response returned by route handlers and auth resolver.",
  });

export const ProblemDetailsSchema = z
  .object({
    type: z.string().url().openapi({ example: "https://api.finance-tracker.local/errors/validation_error" }),
    title: z.string().openapi({ example: "ValidationError" }),
    status: z.number().int().openapi({ example: 400 }),
    detail: z.string().openapi({ example: "Limit maksimal bernilai 1000" }),
    instance: z.string().optional().openapi({ example: "/api/v1/transactions" }),
    code: z.string().openapi({ example: "VALIDATION_ERROR" }),
    details: z.unknown().optional(),
  })
  .openapi("ProblemDetails", {
    description: "RFC 9457 / RFC 7807 Problem Details error format.",
  });

export const ApiErrorResponseSchema = z
  .union([ProblemDetailsSchema, DomainErrorResponseSchema])
  .openapi("ApiErrorResponse", {
    description: "Unified API error response (RFC 9457 ProblemDetails or DomainErrorResponse).",
  });

export const DeleteSuccessResponseSchema = z
  .object({
    success: z.boolean().openapi({ example: true }),
    message: z.string().openapi({ example: "Data berhasil dihapus." }),
  })
  .openapi("DeleteSuccessResponse");

// ============================================================================
// Transactions
// ============================================================================

export const TransactionSchema = z
  .object({
    id: z.string().uuid(),
    description: z.string(),
    amount: z.number().describe("Nominal dalam Rupiah murni (e.g. 50000)"),
    type: z.enum(["income", "expense", "transfer"]),
    transactionDate: z.string(),
    createdAt: z.string(),
    userId: z.string().uuid(),
    categoryId: z.string().uuid().nullable().optional(),
    sourceFundId: z.string().uuid().nullable().optional(),
    destinationFundId: z.string().uuid().nullable().optional(),
    fee: z.number().optional().describe("Biaya admin transfer dalam Rupiah murni"),
    notes: z.string().nullable().optional(),
    status: z.string().optional(),
    parentTransactionId: z.string().uuid().nullable().optional(),
  })
  .openapi("Transaction");

export const CreateTransactionRequestSchema = createTransactionSchema.openapi(
  "CreateTransactionRequest"
);

export const UpdateTransactionRequestSchema = updateTransactionSchema
  .omit({ id: true })
  .openapi("UpdateTransactionRequest");

export const TransferRequestSchema = z
  .object({
    fromFundId: z.string().uuid().optional().describe("Alias dari sourceFundId"),
    sourceFundId: z.string().uuid().optional().describe("ID akun sumber dana"),
    toFundId: z.string().uuid().optional().describe("Alias dari destinationFundId"),
    destinationFundId: z.string().uuid().optional().describe("ID akun tujuan dana"),
    amount: z.number().positive().describe("Nominal transfer dalam Rupiah murni"),
    fee: z.number().nonnegative().optional().default(0).describe("Biaya admin transfer dalam Rupiah murni"),
    description: z.string().optional().default("Transfer antar rekening"),
    transactionDate: z.string().optional().describe("Tanggal transaksi format ISO"),
    date: z.string().optional().describe("Alias dari transactionDate"),
    notes: z.string().nullable().optional(),
  })
  .openapi("TransferRequest", {
    description: "Payload transfer antar rekening. Mendukung alias fromFundId/sourceFundId, toFundId/destinationFundId, dan transactionDate/date.",
  });

// ============================================================================
// Fund Sources & Pockets
// ============================================================================

export interface FundSourceOpenApi {
  id: string;
  userId: string;
  name: string;
  type: string;
  accountTypeId?: string | null;
  accountTypeName?: string | null;
  accountTypeIcon?: string | null;
  accountTypeColor?: string | null;
  parentId?: string | null;
  targetAmount?: number | null;
  pocketKind?: string | null;
  pockets?: FundSourceOpenApi[];
  pocketsBalance?: number;
  totalBalance?: number;
  balance: number;
  accountNumber?: string | null;
  accountHolderName?: string | null;
  cardExpiry?: string | null;
  colorTheme?: string | null;
  isActive: boolean;
  createdAt: string;
}

export const FundSourceSchema: z.ZodType<FundSourceOpenApi> = z
  .object({
    id: z.string().uuid(),
    userId: z.string().uuid(),
    name: z.string(),
    type: z.string(),
    accountTypeId: z.string().uuid().nullable().optional(),
    accountTypeName: z.string().nullable().optional(),
    accountTypeIcon: z.string().nullable().optional(),
    accountTypeColor: z.string().nullable().optional(),
    parentId: z.string().uuid().nullable().optional(),
    targetAmount: z.number().nullable().optional(),
    pocketKind: z.string().nullable().optional(),
    pockets: z
      .array(z.unknown())
      .optional()
      .openapi({
        type: "array",
        items: { $ref: "#/components/schemas/FundSource" },
        description: "Nested pocket sub-accounts when this fund source is a parent account.",
      }) as unknown as z.ZodOptional<z.ZodType<FundSourceOpenApi[]>>,
    pocketsBalance: z.number().optional(),
    totalBalance: z.number().optional(),
    balance: z.number().describe("Saldo dalam Rupiah murni"),
    accountNumber: z.string().nullable().optional(),
    accountHolderName: z.string().nullable().optional(),
    cardExpiry: z.string().nullable().optional(),
    colorTheme: z.string().nullable().optional(),
    isActive: z.boolean(),
    createdAt: z.string(),
  })
  .openapi("FundSource");

export const CreateFundSourceRequestSchema = createFundSourceSchema.openapi(
  "CreateFundSourceRequest"
);

export const UpdateFundSourceRequestSchema = updateFundSourceSchema.openapi(
  "UpdateFundSourceRequest"
);

export const BalanceSummarySchema = z
  .object({
    totalBalance: z.number().describe("Total saldo seluruh akun dalam Rupiah murni"),
    accountCount: z.number().int(),
    byType: z.record(z.number()),
    accounts: z.array(FundSourceSchema),
  })
  .openapi("BalanceSummary");

// ============================================================================
// Account Types
// ============================================================================

export const AccountTypeSchema = z
  .object({
    id: z.string().uuid(),
    userId: z.string().uuid(),
    code: z.string(),
    name: z.string(),
    icon: z.string().nullable().optional(),
    color: z.string().nullable().optional(),
    isDefault: z.boolean(),
    sortOrder: z.number().int(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi("AccountType");

export const CreateAccountTypeRequestSchema = createAccountTypeSchema.openapi(
  "CreateAccountTypeRequest"
);

export const UpdateAccountTypeRequestSchema = updateAccountTypeSchema.openapi(
  "UpdateAccountTypeRequest"
);

// ============================================================================
// Categories
// ============================================================================

export const CategorySchema = z
  .object({
    id: z.string().uuid(),
    userId: z.string().uuid(),
    name: z.string(),
    type: z.enum(["income", "expense"]),
    parentId: z.string().uuid().nullable().optional(),
    color: z.string().nullable().optional(),
    icon: z.string().nullable().optional(),
    description: z.string().nullable().optional(),
    sortOrder: z.number().int().nullable().optional(),
    isActive: z.boolean(),
    createdAt: z.string(),
  })
  .openapi("Category");

export const CreateCategoryRequestSchema = createCategorySchema.openapi(
  "CreateCategoryRequest"
);

export const UpdateCategoryRequestSchema = updateCategorySchema.openapi(
  "UpdateCategoryRequest"
);

// ============================================================================
// Budgets
// ============================================================================

export const BudgetItemSchema = z
  .object({
    id: z.string().uuid().optional(),
    categoryId: z.string().uuid(),
    categoryName: z.string().optional(),
    plannedAmount: z.number().describe("Nominal alokasi dalam Rupiah murni"),
    spentAmount: z.number().describe("Realisasi pengeluaran dalam Rupiah murni"),
    remainingAmount: z.number().describe("Sisa anggaran dalam Rupiah murni"),
    utilizationPercentage: z.number().describe("Persentase pemakaian (0 - 100+)"),
  })
  .openapi("BudgetItem");

export const BudgetSchema = z
  .object({
    id: z.string().uuid(),
    userId: z.string().uuid(),
    name: z.string(),
    startDate: z.string(),
    endDate: z.string(),
    totalPlanned: z.number(),
    totalSpent: z.number(),
    totalRemaining: z.number(),
    items: z.array(BudgetItemSchema),
    createdAt: z.string().optional(),
  })
  .openapi("Budget");

export const RawBudgetDetailSchema = z
  .object({
    id: z.string().uuid().optional(),
    category_id: z.string().uuid(),
    category_name: z.string().optional(),
    amount: z.number().describe("Nominal alokasi dari RPC get_budget_details (dalam cents)"),
    spent: z.number().describe("Nominal terpakai dari RPC get_budget_details (dalam cents)"),
  })
  .passthrough()
  .openapi("RawBudgetDetail");

export const BudgetWithItemsSchema = z
  .object({
    id: z.string().uuid(),
    user_id: z.string().uuid(),
    name: z.string(),
    start_date: z.string(),
    end_date: z.string(),
    total_limit: z.number().nullable().optional(),
    is_active: z.boolean().optional(),
    created_at: z.string().optional(),
    budget_items: z.array(
      z.object({
        id: z.string().uuid(),
        planned_amount: z.number(),
      })
    ),
  })
  .openapi("BudgetWithItems");

export const PreviousBudgetSchema = z
  .object({
    budgetId: z.string().uuid(),
    name: z.string(),
    startDate: z.string(),
    monthLabel: z.string(),
    items: z.array(
      z.object({
        category_id: z.string().uuid(),
        amount: z.number().describe("Nominal dalam Rupiah murni"),
      })
    ),
  })
  .openapi("PreviousBudget");

export const UpsertBudgetRequestSchema = upsertBudgetSchema.openapi(
  "UpsertBudgetRequest"
);

// ============================================================================
// Beneficiaries
// ============================================================================

export const BeneficiarySchema = z
  .object({
    id: z.string().uuid(),
    user_id: z.string().uuid(),
    userId: z.string().uuid(),
    name: z.string(),
    bank_name: z.string(),
    bankName: z.string(),
    account_number: z.string(),
    accountNumber: z.string(),
    account_type: z.enum(["bank", "ewallet"]),
    accountType: z.enum(["bank", "ewallet"]),
    notes: z.string().nullable().optional(),
    created_at: z.string(),
    createdAt: z.string(),
    updated_at: z.string().optional(),
    updatedAt: z.string().optional(),
  })
  .openapi("Beneficiary");

// Clean OpenAPI input schema matching createBeneficiarySchema (which uses .transform() + .refine())
export const CreateBeneficiaryRequestSchema = z
  .object({
    name: z.string().min(1).describe("Nama kontak penerima wajib diisi."),
    bankName: z.string().optional().describe("Nama bank atau e-wallet."),
    bank_name: z.string().optional().describe("Alias snake_case untuk bankName."),
    accountNumber: z.string().optional().describe("Nomor rekening atau nomor telepon e-wallet."),
    account_number: z.string().optional().describe("Alias snake_case untuk accountNumber."),
    accountType: z.enum(["bank", "ewallet"]).optional().describe("Tipe akun penerima."),
    account_type: z.enum(["bank", "ewallet"]).optional().describe("Alias snake_case untuk accountType."),
    notes: z.string().nullable().optional(),
  })
  .openapi("CreateBeneficiaryRequest");

// ============================================================================
// Financial Goals
// ============================================================================

export const FinancialGoalSchema = z
  .object({
    id: z.string().uuid(),
    user_id: z.string().uuid(),
    userId: z.string().uuid(),
    name: z.string(),
    description: z.string().nullable().optional(),
    target_amount: z.number(),
    targetAmount: z.number(),
    current_amount: z.number(),
    currentAmount: z.number(),
    category: z.enum(["savings", "investment", "debt_payoff", "other"]),
    target_date: z.string(),
    targetDate: z.string(),
    status: z.enum(["active", "completed", "cancelled"]),
    priority: z.number().int(),
    created_at: z.string().optional(),
    createdAt: z.string().optional(),
    updated_at: z.string().optional(),
    updatedAt: z.string().optional(),
  })
  .openapi("FinancialGoal");

// Clean OpenAPI input schema matching upsertFinancialGoalSchema (which uses .transform() + .refine())
export const UpsertFinancialGoalRequestSchema = z
  .object({
    id: z.string().uuid().optional().describe("ID goal jika melakukan pembaruan."),
    name: z.string().min(1).describe("Nama target finansial wajib diisi."),
    description: z.string().nullable().optional(),
    targetAmount: z.number().positive().optional().describe("Nominal target dana dalam Rupiah."),
    target_amount: z.number().positive().optional().describe("Alias snake_case untuk targetAmount."),
    currentAmount: z.number().nonnegative().optional().describe("Nominal terkumpul saat ini dalam Rupiah."),
    current_amount: z.number().nonnegative().optional().describe("Alias snake_case untuk currentAmount."),
    category: z.enum(["savings", "investment", "debt_payoff", "other"]).optional().default("savings"),
    targetDate: z.string().optional().describe("Target tanggal pencapaian (YYYY-MM-DD)."),
    target_date: z.string().optional().describe("Alias snake_case untuk targetDate."),
    status: z.enum(["active", "completed", "cancelled"]).optional().default("active"),
    priority: z.number().int().optional().default(0),
  })
  .openapi("UpsertFinancialGoalRequest");

// ============================================================================
// AI Chat
// ============================================================================

export const AIChatMessageSchema = z
  .object({
    role: z.enum(["user", "assistant", "system"]).optional(),
    content: z.string().min(1),
  })
  .openapi("AIChatMessage");

export const AIChatRequestSchema = z
  .object({
    message: z.string().trim().min(1).max(2000).optional(),
    messages: z.array(AIChatMessageSchema).optional(),
    history: z.array(z.unknown()).optional(),
    context: z.record(z.unknown()).optional(),
  })
  .openapi("AIChatRequest");

export const AIChatResponseSchema = z
  .object({
    reply: z.string(),
    intent: z.string(),
    classification: z.record(z.unknown()).optional(),
    dataSummary: z.record(z.unknown()).optional(),
    suggestedPrompts: z.array(z.string()).optional(),
  })
  .openapi("AIChatResponse");

// ============================================================================
// Financial Insights
// ============================================================================

export const CategorySpendingSummarySchema = z
  .object({
    categoryId: z.string(),
    categoryName: z.string(),
    totalSpent: z.number().describe("Total pengeluaran dalam Rupiah"),
    transactionCount: z.number().int(),
    percentageOfExpense: z.number(),
  })
  .openapi("CategorySpendingSummary");

export const BudgetAlertSchema = z
  .object({
    categoryId: z.string(),
    categoryName: z.string(),
    plannedAmount: z.number(),
    spentAmount: z.number(),
    utilizationPercentage: z.number(),
    status: z.enum(["safe", "warning", "danger", "over"]),
  })
  .openapi("BudgetAlert");

export const FinancialHealthSnapshotSchema = z
  .object({
    totalBalance: z.number(),
    monthlyIncome: z.number(),
    monthlyExpense: z.number(),
    netCashflow: z.number(),
    savingsRatePercentage: z.number(),
    topExpenseCategories: z.array(CategorySpendingSummarySchema),
    budgetAlerts: z.array(BudgetAlertSchema),
    recommendations: z.array(z.string()),
  })
  .openapi("FinancialHealthSnapshot");

export const FinancialAnalysisResponseSchema = z
  .object({
    snapshot: FinancialHealthSnapshotSchema,
    aiInsightsText: z.string().optional(),
  })
  .openapi("FinancialAnalysisResponse");

export const InsightsRequestSchema = z
  .object({
    query: z.string().optional().describe("Pertanyaan finansial spesifik pengguna"),
    month: z.string().optional().describe("Bulan target format YYYY-MM"),
  })
  .openapi("InsightsRequest");

// ============================================================================
// MCP JSON-RPC 2.0
// ============================================================================

export const McpJsonRpcRequestSchema = z
  .object({
    jsonrpc: z.literal("2.0").openapi({ example: "2.0" }),
    id: z.union([z.string(), z.number()]).optional().openapi({ example: 1 }),
    method: z.string().openapi({ example: "tools/list" }),
    params: z.record(z.unknown()).optional(),
  })
  .openapi("McpJsonRpcRequest");

export const McpJsonRpcErrorSchema = z
  .object({
    code: z.number().int().openapi({ example: -32001 }),
    message: z.string().openapi({ example: "Unauthorized: Kredensial tidak valid." }),
    data: z.unknown().optional(),
  })
  .openapi("McpJsonRpcError");

export const McpJsonRpcResponseSchema = z
  .object({
    jsonrpc: z.literal("2.0").openapi({ example: "2.0" }),
    id: z.union([z.string(), z.number(), z.null()]).optional().openapi({ example: 1 }),
    result: z.record(z.unknown()).optional(),
    error: McpJsonRpcErrorSchema.optional(),
  })
  .openapi("McpJsonRpcResponse");
