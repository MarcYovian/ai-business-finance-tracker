import { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "./zod-extend";
import { MCP_SERVER_INFO, MCP_TOOLS_CATALOG } from "./mcp-catalog";
import {
  AccountTypeSchema,
  AIChatRequestSchema,
  AIChatResponseSchema,
  ApiErrorResponseSchema,
  BalanceSummarySchema,
  BeneficiarySchema,
  BudgetSchema,
  BudgetWithItemsSchema,
  CategorySchema,
  CreateAccountTypeRequestSchema,
  CreateBeneficiaryRequestSchema,
  CreateCategoryRequestSchema,
  CreateFundSourceRequestSchema,
  CreateTransactionRequestSchema,
  DeleteSuccessResponseSchema,
  DomainErrorResponseSchema,
  FinancialAnalysisResponseSchema,
  FinancialGoalSchema,
  FundSourceSchema,
  InsightsRequestSchema,
  McpJsonRpcRequestSchema,
  McpJsonRpcResponseSchema,
  PreviousBudgetSchema,
  ProblemDetailsSchema,
  RawBudgetDetailSchema,
  TransactionSchema,
  TransferRequestSchema,
  UpdateAccountTypeRequestSchema,
  UpdateCategoryRequestSchema,
  UpdateFundSourceRequestSchema,
  UpdateTransactionRequestSchema,
  UpsertBudgetRequestSchema,
  UpsertFinancialGoalRequestSchema,
} from "./schemas";

const mcpToolsSummaryMarkdown = MCP_TOOLS_CATALOG.map(
  (tool, idx) => `${idx + 1}. \`${tool.name}\` (${tool.domain}): ${tool.description}`
).join("\n");

export const MCP_TAG_DESCRIPTION = [
  `Model Context Protocol (${MCP_SERVER_INFO.name} v${MCP_SERVER_INFO.version}) over ${MCP_SERVER_INFO.transport}.`,
  "",
  "### Registered MCP Tools (13)",
  mcpToolsSummaryMarkdown,
].join("\n");

export const API_TAGS = [
  {
    name: "Auth",
    description: "Supabase OAuth/PKCE authentication callback endpoint.",
  },
  {
    name: "Transactions",
    description: "Create, list, update, delete, and transfer financial transactions (amounts in pure Rupiah).",
  },
  {
    name: "Fund Sources",
    description: "Manage bank accounts, e-wallets, cash accounts, and multi-pocket sub-accounts.",
  },
  {
    name: "Account Types",
    description: "Manage built-in and custom fund source account types.",
  },
  {
    name: "Categories",
    description: "Manage income and expense categories and subcategories.",
  },
  {
    name: "Budgets",
    description: "Monthly budget planning, historical budgets, and category utilization breakdowns.",
  },
  {
    name: "Beneficiaries",
    description: "Manage saved transfer recipient contacts (bank and e-wallet).",
  },
  {
    name: "Financial Goals",
    description: "Manage savings, investment, and debt payoff goals.",
  },
  {
    name: "AI Chat",
    description: "Conversational AI financial assistant endpoint.",
  },
  {
    name: "Insights",
    description: "Financial health snapshot, category spending breakdown, budget alerts, and AI insights.",
  },
  {
    name: "MCP",
    description: MCP_TAG_DESCRIPTION,
  },
] as const;

export function createOpenApiRegistry(): OpenAPIRegistry {
  const registry = new OpenAPIRegistry();

  // Security Schemes
  registry.registerComponent("securitySchemes", "SupabaseBearerJWT", {
    type: "http",
    scheme: "bearer",
    bearerFormat: "JWT",
    description: "Supabase Auth access token (JWT) passed in the Authorization header.",
  });

  registry.registerComponent("securitySchemes", "PersonalApiKeyBearer", {
    type: "http",
    scheme: "bearer",
    bearerFormat: "afi_live_...",
    description: "Personal API key (afi_live_...) passed as a Bearer token.",
  });

  registry.registerComponent("securitySchemes", "PersonalApiKeyHeader", {
    type: "apiKey",
    in: "header",
    name: "x-api-key",
    description: "Personal API key (afi_live_...) passed via the x-api-key header.",
  });

  registry.registerComponent("securitySchemes", "SupabaseSessionCookie", {
    type: "apiKey",
    in: "cookie",
    name: "sb-access-token",
    description: "Supabase SSR session cookie for browser-authenticated requests.",
  });

  // Register component schemas explicitly so all are present in components.schemas
  registry.register("DomainErrorResponse", DomainErrorResponseSchema);
  registry.register("ProblemDetails", ProblemDetailsSchema);
  registry.register("ApiErrorResponse", ApiErrorResponseSchema);
  registry.register("DeleteSuccessResponse", DeleteSuccessResponseSchema);
  registry.register("Transaction", TransactionSchema);
  registry.register("FundSource", FundSourceSchema);
  registry.register("BalanceSummary", BalanceSummarySchema);
  registry.register("AccountType", AccountTypeSchema);
  registry.register("Category", CategorySchema);
  registry.register("Budget", BudgetSchema);
  registry.register("RawBudgetDetail", RawBudgetDetailSchema);
  registry.register("BudgetWithItems", BudgetWithItemsSchema);
  registry.register("PreviousBudget", PreviousBudgetSchema);
  registry.register("Beneficiary", BeneficiarySchema);
  registry.register("FinancialGoal", FinancialGoalSchema);
  registry.register("AIChatRequest", AIChatRequestSchema);
  registry.register("AIChatResponse", AIChatResponseSchema);
  registry.register("FinancialAnalysisResponse", FinancialAnalysisResponseSchema);
  registry.register("InsightsRequest", InsightsRequestSchema);
  registry.register("McpJsonRpcRequest", McpJsonRpcRequestSchema);
  registry.register("McpJsonRpcResponse", McpJsonRpcResponseSchema);

  const defaultSecurity: Array<Record<string, string[]>> = [
    { SupabaseBearerJWT: [] },
    { PersonalApiKeyBearer: [] },
    { PersonalApiKeyHeader: [] },
    { SupabaseSessionCookie: [] },
  ];

  const idPathParam = z.object({
    id: z.string().uuid().openapi({
      param: {
        name: "id",
        in: "path",
        required: true,
        description: "UUID identifier of the target resource.",
      },
      example: "550e8400-e29b-41d4-a716-446655440000",
    }),
  });

  const dataEnvelope = <T extends z.ZodTypeAny>(schema: T) =>
    z.object({ data: schema });

  const errorResponses = {
    400: {
      description: "Bad Request / Validation Error",
      content: { "application/json": { schema: ApiErrorResponseSchema } },
    },
    401: {
      description: "Unauthorized: Missing or invalid credentials",
      content: { "application/json": { schema: DomainErrorResponseSchema } },
    },
    404: {
      description: "Resource not found",
      content: { "application/json": { schema: DomainErrorResponseSchema } },
    },
    409: {
      description: "Conflict: Resource already exists",
      content: { "application/json": { schema: DomainErrorResponseSchema } },
    },
    500: {
      description: "Internal Server Error",
      content: { "application/json": { schema: DomainErrorResponseSchema } },
    },
  };

  // 1. Auth Callback
  registry.registerPath({
    method: "get",
    path: "/api/auth/callback",
    operationId: "authCallback",
    summary: "Exchange Supabase auth code for session",
    description:
      "Exchanges an OAuth/PKCE authorization code for a Supabase session cookie and redirects to a sanitized internal destination.",
    tags: ["Auth"],
    security: [],
    request: {
      query: z.object({
        code: z.string().optional().describe("Supabase authorization code"),
        next: z.string().optional().describe("Sanitized relative redirect path (defaults to /dashboard)"),
      }),
    },
    responses: {
      307: {
        description: "Temporary redirect to destination path or /auth?error=auth-code-error",
        headers: z.object({
          Location: z.string().describe("Target redirect URL"),
        }),
      },
    },
  });

  // 2. Transactions Collection
  registry.registerPath({
    method: "get",
    path: "/api/v1/transactions",
    operationId: "listTransactions",
    summary: "List transactions",
    description: "Retrieves the authenticated user's transactions with optional filtering and pagination (limit 1..1000).",
    tags: ["Transactions"],
    security: defaultSecurity,
    request: {
      query: z.object({
        type: z.enum(["income", "expense", "transfer"]).optional().describe("Filter by transaction type"),
        startDate: z.string().optional().describe("ISO start date filter"),
        endDate: z.string().optional().describe("ISO end date filter"),
        categoryId: z.string().optional().describe("Filter by category ID"),
        limit: z.coerce.number().int().min(1).max(1000).optional().describe("Max records (1..1000)"),
        offset: z.coerce.number().int().min(0).optional().describe("Pagination offset (>= 0)"),
      }),
    },
    responses: {
      200: {
        description: "List of transactions",
        content: { "application/json": { schema: dataEnvelope(z.array(TransactionSchema)) } },
      },
      400: {
        description: "Invalid query parameters (RFC 9457 ProblemDetails)",
        content: { "application/json": { schema: ProblemDetailsSchema } },
      },
      401: errorResponses[401],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/transactions",
    operationId: "createTransaction",
    summary: "Create a transaction",
    description: "Creates a new income, expense, or transfer transaction and atomically updates fund source balances.",
    tags: ["Transactions"],
    security: defaultSecurity,
    request: {
      body: {
        required: true,
        content: { "application/json": { schema: CreateTransactionRequestSchema } },
      },
    },
    responses: {
      201: {
        description: "Transaction created",
        content: { "application/json": { schema: dataEnvelope(TransactionSchema) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      500: errorResponses[500],
    },
  });

  // 3. Transactions Item
  registry.registerPath({
    method: "get",
    path: "/api/v1/transactions/{id}",
    operationId: "getTransactionById",
    summary: "Get transaction by ID",
    description: "Retrieves a single transaction owned by the authenticated user.",
    tags: ["Transactions"],
    security: defaultSecurity,
    request: { params: idPathParam },
    responses: {
      200: {
        description: "Transaction details",
        content: { "application/json": { schema: dataEnvelope(TransactionSchema) } },
      },
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/api/v1/transactions/{id}",
    operationId: "patchTransaction",
    summary: "Update transaction (PATCH)",
    description: "Updates an existing transaction and reconciles associated account balances.",
    tags: ["Transactions"],
    security: defaultSecurity,
    request: {
      params: idPathParam,
      body: {
        required: true,
        content: { "application/json": { schema: UpdateTransactionRequestSchema } },
      },
    },
    responses: {
      200: {
        description: "Updated transaction",
        content: { "application/json": { schema: dataEnvelope(TransactionSchema) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/transactions/{id}",
    operationId: "putTransaction",
    summary: "Update transaction (PUT)",
    description: "Updates an existing transaction (delegates to PATCH handler).",
    tags: ["Transactions"],
    security: defaultSecurity,
    request: {
      params: idPathParam,
      body: {
        required: true,
        content: { "application/json": { schema: UpdateTransactionRequestSchema } },
      },
    },
    responses: {
      200: {
        description: "Updated transaction",
        content: { "application/json": { schema: dataEnvelope(TransactionSchema) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/api/v1/transactions/{id}",
    operationId: "deleteTransaction",
    summary: "Delete transaction",
    description: "Deletes a transaction and reverts its balance effect on fund sources.",
    tags: ["Transactions"],
    security: defaultSecurity,
    request: { params: idPathParam },
    responses: {
      200: {
        description: "Transaction deleted",
        content: { "application/json": { schema: DeleteSuccessResponseSchema } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  // 4. Transactions Transfer
  registry.registerPath({
    method: "post",
    path: "/api/v1/transactions/transfer",
    operationId: "createTransactionTransfer",
    summary: "Transfer funds between accounts",
    description: "Creates a transfer transaction between two fund sources with optional admin fee.",
    tags: ["Transactions"],
    security: defaultSecurity,
    request: {
      body: {
        required: true,
        content: { "application/json": { schema: TransferRequestSchema } },
      },
    },
    responses: {
      201: {
        description: "Transfer transaction created",
        content: { "application/json": { schema: dataEnvelope(TransactionSchema) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  // 5. Transfer Alias
  registry.registerPath({
    method: "post",
    path: "/api/v1/transfer",
    operationId: "createTransferAlias",
    summary: "Transfer funds between accounts (alias)",
    description: "Alias of POST /api/v1/transactions/transfer.",
    tags: ["Transactions"],
    security: defaultSecurity,
    request: {
      body: {
        required: true,
        content: { "application/json": { schema: TransferRequestSchema } },
      },
    },
    responses: {
      201: {
        description: "Transfer transaction created",
        content: { "application/json": { schema: dataEnvelope(TransactionSchema) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  // 6. Fund Sources Collection
  registry.registerPath({
    method: "get",
    path: "/api/v1/fund-sources",
    operationId: "listFundSources",
    summary: "List fund sources or get balance summary",
    description:
      "Lists fund sources (including pockets) or returns an aggregated BalanceSummary when summary=true.",
    tags: ["Fund Sources"],
    security: defaultSecurity,
    request: {
      query: z.object({
        activeOnly: z.enum(["true", "false"]).optional().describe("Filter active accounts only (default true)"),
        summary: z.enum(["true", "false"]).optional().describe("Return BalanceSummary instead of flat list"),
      }),
    },
    responses: {
      200: {
        description: "Fund sources list or balance summary",
        content: {
          "application/json": {
            schema: z.union([
              dataEnvelope(z.array(FundSourceSchema)),
              dataEnvelope(BalanceSummarySchema),
            ]),
          },
        },
      },
      401: errorResponses[401],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/fund-sources",
    operationId: "createFundSource",
    summary: "Create a fund source or pocket",
    description: "Creates a new bank account, e-wallet, cash account, or sub-pocket.",
    tags: ["Fund Sources"],
    security: defaultSecurity,
    request: {
      body: {
        required: true,
        content: { "application/json": { schema: CreateFundSourceRequestSchema } },
      },
    },
    responses: {
      201: {
        description: "Fund source created",
        content: { "application/json": { schema: dataEnvelope(FundSourceSchema) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  // 7. Fund Sources Item
  registry.registerPath({
    method: "get",
    path: "/api/v1/fund-sources/{id}",
    operationId: "getFundSourceById",
    summary: "Get fund source by ID",
    description: "Retrieves a single fund source and its pockets.",
    tags: ["Fund Sources"],
    security: defaultSecurity,
    request: { params: idPathParam },
    responses: {
      200: {
        description: "Fund source details",
        content: { "application/json": { schema: dataEnvelope(FundSourceSchema) } },
      },
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/api/v1/fund-sources/{id}",
    operationId: "patchFundSource",
    summary: "Update fund source (PATCH)",
    description: "Updates fund source metadata, account type, or active status.",
    tags: ["Fund Sources"],
    security: defaultSecurity,
    request: {
      params: idPathParam,
      body: {
        required: true,
        content: { "application/json": { schema: UpdateFundSourceRequestSchema } },
      },
    },
    responses: {
      200: {
        description: "Updated fund source",
        content: { "application/json": { schema: dataEnvelope(FundSourceSchema) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/fund-sources/{id}",
    operationId: "putFundSource",
    summary: "Update fund source (PUT)",
    description: "Updates fund source metadata (delegates to PATCH handler).",
    tags: ["Fund Sources"],
    security: defaultSecurity,
    request: {
      params: idPathParam,
      body: {
        required: true,
        content: { "application/json": { schema: UpdateFundSourceRequestSchema } },
      },
    },
    responses: {
      200: {
        description: "Updated fund source",
        content: { "application/json": { schema: dataEnvelope(FundSourceSchema) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/api/v1/fund-sources/{id}",
    operationId: "deleteFundSource",
    summary: "Delete fund source",
    description: "Deletes a fund source owned by the authenticated user.",
    tags: ["Fund Sources"],
    security: defaultSecurity,
    request: { params: idPathParam },
    responses: {
      200: {
        description: "Fund source deleted",
        content: { "application/json": { schema: DeleteSuccessResponseSchema } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  // 8. Account Types Collection
  registry.registerPath({
    method: "get",
    path: "/api/v1/account-types",
    operationId: "listAccountTypes",
    summary: "List account types",
    description: "Lists all built-in and custom account types for the authenticated user.",
    tags: ["Account Types"],
    security: defaultSecurity,
    responses: {
      200: {
        description: "List of account types",
        content: { "application/json": { schema: dataEnvelope(z.array(AccountTypeSchema)) } },
      },
      401: errorResponses[401],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/account-types",
    operationId: "createAccountType",
    summary: "Create custom account type",
    description: "Creates a new custom account type.",
    tags: ["Account Types"],
    security: defaultSecurity,
    request: {
      body: {
        required: true,
        content: { "application/json": { schema: CreateAccountTypeRequestSchema } },
      },
    },
    responses: {
      201: {
        description: "Account type created",
        content: { "application/json": { schema: dataEnvelope(AccountTypeSchema) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      409: errorResponses[409],
      500: errorResponses[500],
    },
  });

  // 9. Account Types Item
  registry.registerPath({
    method: "get",
    path: "/api/v1/account-types/{id}",
    operationId: "getAccountTypeById",
    summary: "Get account type by ID",
    description: "Retrieves a single account type.",
    tags: ["Account Types"],
    security: defaultSecurity,
    request: { params: idPathParam },
    responses: {
      200: {
        description: "Account type details",
        content: { "application/json": { schema: dataEnvelope(AccountTypeSchema) } },
      },
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/api/v1/account-types/{id}",
    operationId: "patchAccountType",
    summary: "Update account type (PATCH)",
    description: "Updates an existing account type.",
    tags: ["Account Types"],
    security: defaultSecurity,
    request: {
      params: idPathParam,
      body: {
        required: true,
        content: { "application/json": { schema: UpdateAccountTypeRequestSchema } },
      },
    },
    responses: {
      200: {
        description: "Updated account type",
        content: { "application/json": { schema: dataEnvelope(AccountTypeSchema) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      409: errorResponses[409],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/account-types/{id}",
    operationId: "putAccountType",
    summary: "Update account type (PUT)",
    description: "Updates an existing account type (delegates to PATCH handler).",
    tags: ["Account Types"],
    security: defaultSecurity,
    request: {
      params: idPathParam,
      body: {
        required: true,
        content: { "application/json": { schema: UpdateAccountTypeRequestSchema } },
      },
    },
    responses: {
      200: {
        description: "Updated account type",
        content: { "application/json": { schema: dataEnvelope(AccountTypeSchema) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      409: errorResponses[409],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/api/v1/account-types/{id}",
    operationId: "deleteAccountType",
    summary: "Delete account type",
    description: "Deletes a custom account type.",
    tags: ["Account Types"],
    security: defaultSecurity,
    request: { params: idPathParam },
    responses: {
      200: {
        description: "Account type deleted",
        content: { "application/json": { schema: DeleteSuccessResponseSchema } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  // 10. Categories Collection
  registry.registerPath({
    method: "get",
    path: "/api/v1/categories",
    operationId: "listCategories",
    summary: "List categories",
    description: "Lists income and expense categories for the authenticated user.",
    tags: ["Categories"],
    security: defaultSecurity,
    request: {
      query: z.object({
        type: z.enum(["income", "expense"]).optional().describe("Filter categories by type"),
      }),
    },
    responses: {
      200: {
        description: "List of categories",
        content: { "application/json": { schema: dataEnvelope(z.array(CategorySchema)) } },
      },
      401: errorResponses[401],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/categories",
    operationId: "createCategory",
    summary: "Create category",
    description: "Creates a new income or expense category.",
    tags: ["Categories"],
    security: defaultSecurity,
    request: {
      body: {
        required: true,
        content: { "application/json": { schema: CreateCategoryRequestSchema } },
      },
    },
    responses: {
      201: {
        description: "Category created",
        content: { "application/json": { schema: dataEnvelope(CategorySchema) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      500: errorResponses[500],
    },
  });

  // 11. Categories Item
  registry.registerPath({
    method: "get",
    path: "/api/v1/categories/{id}",
    operationId: "getCategoryById",
    summary: "Get category by ID",
    description: "Retrieves a single category.",
    tags: ["Categories"],
    security: defaultSecurity,
    request: { params: idPathParam },
    responses: {
      200: {
        description: "Category details",
        content: { "application/json": { schema: dataEnvelope(CategorySchema) } },
      },
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/api/v1/categories/{id}",
    operationId: "patchCategory",
    summary: "Update category (PATCH)",
    description: "Updates an existing category.",
    tags: ["Categories"],
    security: defaultSecurity,
    request: {
      params: idPathParam,
      body: {
        required: true,
        content: { "application/json": { schema: UpdateCategoryRequestSchema } },
      },
    },
    responses: {
      200: {
        description: "Updated category",
        content: { "application/json": { schema: dataEnvelope(CategorySchema) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/categories/{id}",
    operationId: "putCategory",
    summary: "Update category (PUT)",
    description: "Updates an existing category (delegates to PATCH handler).",
    tags: ["Categories"],
    security: defaultSecurity,
    request: {
      params: idPathParam,
      body: {
        required: true,
        content: { "application/json": { schema: UpdateCategoryRequestSchema } },
      },
    },
    responses: {
      200: {
        description: "Updated category",
        content: { "application/json": { schema: dataEnvelope(CategorySchema) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/api/v1/categories/{id}",
    operationId: "deleteCategory",
    summary: "Delete category",
    description: "Deletes a category owned by the authenticated user.",
    tags: ["Categories"],
    security: defaultSecurity,
    request: { params: idPathParam },
    responses: {
      200: {
        description: "Category deleted",
        content: { "application/json": { schema: DeleteSuccessResponseSchema } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  // 12. Budgets
  registry.registerPath({
    method: "get",
    path: "/api/v1/budgets",
    operationId: "getBudgets",
    summary: "Get monthly budget, history, or budgets with items",
    description:
      "Returns the current or specified month's budget, budget history (history=true), or all budgets with items (withItems=true).",
    tags: ["Budgets"],
    security: defaultSecurity,
    request: {
      query: z.object({
        month: z.string().optional().describe("Target month (YYYY-MM)"),
        history: z.enum(["true", "false"]).optional().describe("Return budget history list"),
        withItems: z.enum(["true", "false"]).optional().describe("Return all budgets with joined items"),
      }),
    },
    responses: {
      200: {
        description: "Budget data",
        content: {
          "application/json": {
            schema: z.union([
              dataEnvelope(BudgetSchema),
              dataEnvelope(z.array(BudgetSchema)),
              dataEnvelope(z.array(BudgetWithItemsSchema)),
            ]),
          },
        },
      },
      401: errorResponses[401],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/budgets",
    operationId: "upsertBudget",
    summary: "Create or update monthly budget",
    description: "Atomically upserts a budget and its category allocations.",
    tags: ["Budgets"],
    security: defaultSecurity,
    request: {
      body: {
        required: true,
        content: { "application/json": { schema: UpsertBudgetRequestSchema } },
      },
    },
    responses: {
      200: {
        description: "Budget saved",
        content: { "application/json": { schema: dataEnvelope(BudgetSchema) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      500: errorResponses[500],
    },
  });

  // 13. Budgets Details
  registry.registerPath({
    method: "get",
    path: "/api/v1/budgets/details",
    operationId: "getBudgetDetails",
    summary: "Get raw budget details",
    description: "Retrieves raw budget item breakdown from get_budget_details RPC for a given budgetId.",
    tags: ["Budgets"],
    security: defaultSecurity,
    request: {
      query: z.object({
        budgetId: z.string().uuid().describe("Budget UUID (required)"),
      }),
    },
    responses: {
      200: {
        description: "Raw budget details",
        content: { "application/json": { schema: dataEnvelope(z.array(RawBudgetDetailSchema)) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  // 14. Budgets Previous
  registry.registerPath({
    method: "get",
    path: "/api/v1/budgets/previous",
    operationId: "getPreviousBudget",
    summary: "Get previous month's budget",
    description: "Retrieves the most recent prior budget with non-zero items for copying into a new month.",
    tags: ["Budgets"],
    security: defaultSecurity,
    request: {
      query: z.object({
        month: z.string().optional().describe("Reference month (YYYY-MM)"),
      }),
    },
    responses: {
      200: {
        description: "Previous budget or null",
        content: { "application/json": { schema: dataEnvelope(PreviousBudgetSchema.nullable()) } },
      },
      401: errorResponses[401],
      500: errorResponses[500],
    },
  });

  // 15. Beneficiaries Collection
  registry.registerPath({
    method: "get",
    path: "/api/v1/beneficiaries",
    operationId: "listBeneficiaries",
    summary: "List beneficiaries",
    description: "Lists saved transfer recipient contacts.",
    tags: ["Beneficiaries"],
    security: defaultSecurity,
    responses: {
      200: {
        description: "List of beneficiaries",
        content: { "application/json": { schema: dataEnvelope(z.array(BeneficiarySchema)) } },
      },
      401: errorResponses[401],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/beneficiaries",
    operationId: "createBeneficiary",
    summary: "Create beneficiary",
    description: "Creates a new saved transfer recipient contact.",
    tags: ["Beneficiaries"],
    security: defaultSecurity,
    request: {
      body: {
        required: true,
        content: { "application/json": { schema: CreateBeneficiaryRequestSchema } },
      },
    },
    responses: {
      201: {
        description: "Beneficiary created",
        content: { "application/json": { schema: dataEnvelope(BeneficiarySchema) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      500: errorResponses[500],
    },
  });

  // 16. Beneficiaries Item
  registry.registerPath({
    method: "get",
    path: "/api/v1/beneficiaries/{id}",
    operationId: "getBeneficiaryById",
    summary: "Get beneficiary by ID",
    description: "Retrieves a single beneficiary by ID.",
    tags: ["Beneficiaries"],
    security: defaultSecurity,
    request: { params: idPathParam },
    responses: {
      200: {
        description: "Beneficiary details",
        content: { "application/json": { schema: dataEnvelope(BeneficiarySchema) } },
      },
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/api/v1/beneficiaries/{id}",
    operationId: "deleteBeneficiary",
    summary: "Delete beneficiary",
    description: "Deletes a saved beneficiary contact.",
    tags: ["Beneficiaries"],
    security: defaultSecurity,
    request: { params: idPathParam },
    responses: {
      200: {
        description: "Beneficiary deleted",
        content: { "application/json": { schema: DeleteSuccessResponseSchema } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  // 17. Financial Goals Collection
  registry.registerPath({
    method: "get",
    path: "/api/v1/financial-goals",
    operationId: "listFinancialGoals",
    summary: "List financial goals",
    description: "Lists all financial goals for the authenticated user.",
    tags: ["Financial Goals"],
    security: defaultSecurity,
    responses: {
      200: {
        description: "List of financial goals",
        content: { "application/json": { schema: dataEnvelope(z.array(FinancialGoalSchema)) } },
      },
      401: errorResponses[401],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/financial-goals",
    operationId: "upsertFinancialGoal",
    summary: "Create or update financial goal",
    description: "Creates or updates a financial goal.",
    tags: ["Financial Goals"],
    security: defaultSecurity,
    request: {
      body: {
        required: true,
        content: { "application/json": { schema: UpsertFinancialGoalRequestSchema } },
      },
    },
    responses: {
      200: {
        description: "Financial goal saved",
        content: { "application/json": { schema: dataEnvelope(FinancialGoalSchema) } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  // 18. Financial Goals Item
  registry.registerPath({
    method: "get",
    path: "/api/v1/financial-goals/{id}",
    operationId: "getFinancialGoalById",
    summary: "Get financial goal by ID",
    description: "Retrieves a single financial goal.",
    tags: ["Financial Goals"],
    security: defaultSecurity,
    request: { params: idPathParam },
    responses: {
      200: {
        description: "Financial goal details",
        content: { "application/json": { schema: dataEnvelope(FinancialGoalSchema) } },
      },
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/api/v1/financial-goals/{id}",
    operationId: "deleteFinancialGoal",
    summary: "Delete financial goal",
    description: "Deletes a financial goal.",
    tags: ["Financial Goals"],
    security: defaultSecurity,
    request: { params: idPathParam },
    responses: {
      200: {
        description: "Financial goal deleted",
        content: { "application/json": { schema: DeleteSuccessResponseSchema } },
      },
      400: errorResponses[400],
      401: errorResponses[401],
      404: errorResponses[404],
      500: errorResponses[500],
    },
  });

  // 19. AI Chat
  registry.registerPath({
    method: "post",
    path: "/api/v1/ai/chat",
    operationId: "postAiChat",
    summary: "Chat with AI financial assistant",
    description: "Processes conversational financial queries and intent classification using user financial context.",
    tags: ["AI Chat"],
    security: defaultSecurity,
    request: {
      body: {
        required: true,
        content: { "application/json": { schema: AIChatRequestSchema } },
      },
    },
    responses: {
      200: {
        description: "AI assistant response",
        content: { "application/json": { schema: dataEnvelope(AIChatResponseSchema) } },
      },
      400: {
        description: "Invalid chat payload (RFC 9457 ProblemDetails)",
        content: { "application/json": { schema: ProblemDetailsSchema } },
      },
      401: errorResponses[401],
      500: errorResponses[500],
      503: {
        description: "AI feature is currently disabled",
        content: { "application/json": { schema: DomainErrorResponseSchema } },
      },
    },
  });

  // 20. Insights
  registry.registerPath({
    method: "get",
    path: "/api/v1/insights",
    operationId: "getInsights",
    summary: "Get financial health insights (GET)",
    description: "Computes financial health snapshot, category spending, budget alerts, and optional AI insights.",
    tags: ["Insights"],
    security: defaultSecurity,
    request: {
      query: z.object({
        query: z.string().optional().describe("Specific financial question"),
        month: z.string().optional().describe("Target month (YYYY-MM)"),
      }),
    },
    responses: {
      200: {
        description: "Financial analysis response",
        content: { "application/json": { schema: dataEnvelope(FinancialAnalysisResponseSchema) } },
      },
      401: errorResponses[401],
      500: errorResponses[500],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/insights",
    operationId: "postInsights",
    summary: "Get financial health insights (POST)",
    description: "Computes financial health snapshot and optional AI insights from JSON request body.",
    tags: ["Insights"],
    security: defaultSecurity,
    request: {
      body: {
        required: false,
        content: { "application/json": { schema: InsightsRequestSchema } },
      },
    },
    responses: {
      200: {
        description: "Financial analysis response",
        content: { "application/json": { schema: dataEnvelope(FinancialAnalysisResponseSchema) } },
      },
      401: errorResponses[401],
      500: errorResponses[500],
    },
  });

  // 21. MCP Streamable HTTP
  const mcpEndpointDescription = [
    `MCP Streamable HTTP endpoint (${MCP_SERVER_INFO.name} v${MCP_SERVER_INFO.version}, ${MCP_SERVER_INFO.transport}).`,
    "",
    "### Available MCP Tools (13)",
    mcpToolsSummaryMarkdown,
  ].join("\n");

  registry.registerPath({
    method: "get",
    path: "/api/mcp",
    operationId: "mcpStreamableGet",
    summary: "MCP Streamable HTTP SSE / Session Stream",
    description: mcpEndpointDescription,
    tags: ["MCP"],
    security: defaultSecurity,
    responses: {
      200: {
        description: "MCP Streamable HTTP response stream",
        content: {
          "text/event-stream": { schema: z.string() },
          "application/json": { schema: McpJsonRpcResponseSchema },
        },
      },
      401: {
        description: "Unauthorized JSON-RPC error (-32001)",
        content: { "application/json": { schema: McpJsonRpcResponseSchema } },
      },
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/mcp",
    operationId: "mcpStreamablePost",
    summary: "MCP JSON-RPC 2.0 Tool & Protocol Dispatch",
    description: mcpEndpointDescription,
    tags: ["MCP"],
    security: defaultSecurity,
    request: {
      body: {
        required: true,
        content: { "application/json": { schema: McpJsonRpcRequestSchema } },
      },
    },
    responses: {
      200: {
        description: "MCP JSON-RPC 2.0 response",
        content: {
          "application/json": { schema: McpJsonRpcResponseSchema },
          "text/event-stream": { schema: z.string() },
        },
      },
      401: {
        description: "Unauthorized JSON-RPC error (-32001)",
        content: { "application/json": { schema: McpJsonRpcResponseSchema } },
      },
    },
  });

  return registry;
}
