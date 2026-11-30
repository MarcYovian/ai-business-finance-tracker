import { describe, it, expect, vi, beforeEach } from "vitest";
import { createMcpServerInstance } from "../server";
import { AuthContext } from "@/server/auth/types";

describe("MCP Tools Registration and Dispatch", () => {
  let mockSupabase: any;
  let mockAuthContext: AuthContext;

  beforeEach(() => {
    mockSupabase = {
      from: vi.fn(),
      rpc: vi.fn(),
      auth: { getUser: vi.fn() },
    };

    mockAuthContext = {
      userId: "user-test-uuid",
      authMethod: "api_key",
      scopes: ["*"],
      supabase: mockSupabase,
    };
  });

  it("should register all required MCP financial tools", () => {
    const server = createMcpServerInstance(mockAuthContext);
    const tools = (server as any)._registeredTools;

    expect(tools).toBeDefined();
    const registeredToolNames = Object.keys(tools);

    // Core transaction tools
    expect(registeredToolNames).toContain("list_transactions");
    expect(registeredToolNames).toContain("create_transaction");
    expect(registeredToolNames).toContain("update_transaction");
    expect(registeredToolNames).toContain("delete_transaction");

    // Fund source & balance tools
    expect(registeredToolNames).toContain("list_fund_sources");
    expect(registeredToolNames).toContain("get_balance");

    // Account type tools
    expect(registeredToolNames).toContain("list_account_types");
    expect(registeredToolNames).toContain("create_account_type");

    // Category tools
    expect(registeredToolNames).toContain("list_categories");
    expect(registeredToolNames).toContain("create_category");

    // Budget tools
    expect(registeredToolNames).toContain("get_budget");
    expect(registeredToolNames).toContain("upsert_budget");

    // AI Insight tool
    expect(registeredToolNames).toContain("query_financial_insights");
  });

  it("should execute list_transactions tool and return formatted JSON string", async () => {
    const server = createMcpServerInstance(mockAuthContext);
    const listTransactionsTool = (server as any)._registeredTools["list_transactions"];

    const mockTransactions = [
      {
        id: "tx-mcp-1",
        description: "Langganan SaaS",
        amount: 15000000, // 150,000 IDR in cents
        type: "expense",
        transaction_date: "2026-10-31T10:00:00Z",
        created_at: "2026-10-31T10:00:00Z",
        user_id: "user-test-uuid",
      },
    ];

    const queryBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: mockTransactions, error: null }),
    };

    mockSupabase.from.mockReturnValue(queryBuilder);

    const result = await listTransactionsTool.handler({ limit: 10 });

    expect(result.content[0].type).toBe("text");
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].amount).toBe(150000); // Converted from cents to Rupiah
  });

  it("should execute get_balance tool and return human-readable summary text", async () => {
    const server = createMcpServerInstance(mockAuthContext);
    const getBalanceTool = (server as any)._registeredTools["get_balance"];

    const mockFunds = [
      {
        id: "f-1",
        user_id: "user-test-uuid",
        name: "Bank BCA",
        type: "bank",
        balance: 500000000, // 5,000,000 IDR
        is_active: true,
        created_at: "2026-10-01T00:00:00Z",
      },
      {
        id: "f-2",
        user_id: "user-test-uuid",
        name: "Dompet GoPay",
        type: "e-wallet",
        balance: 25000000, // 250,000 IDR
        is_active: true,
        created_at: "2026-10-01T00:00:00Z",
      },
    ];

    const fundQueryBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockImplementation(() => Promise.resolve({ data: mockFunds, error: null })),
    };

    const accountTypeQueryBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockImplementation(() =>
        Promise.resolve({
          data: [
            { id: "at-bank", code: "bank", name: "Bank" },
            { id: "at-wallet", code: "wallet", name: "E-Wallet" },
          ],
          error: null,
        })
      ),
    };

    mockSupabase.from.mockImplementation((table: string) =>
      table === "account_types" ? accountTypeQueryBuilder : fundQueryBuilder
    );

    const result = await getBalanceTool.handler({});

    expect(result.content[0].text).toContain("Total Saldo Kas Bisnis: Rp5.250.000");
    expect(result.content[0].text).toContain("Bank: Rp5.000.000");
    expect(result.content[0].text).toContain("E-Wallet: Rp250.000");
  });

  it("should execute get_balance with custom account types and multi-pocket summary", async () => {
    const server = createMcpServerInstance(mockAuthContext);
    const getBalanceTool = (server as any)._registeredTools["get_balance"];

    const mockFunds = [
      {
        id: "f-parent",
        user_id: "user-test-uuid",
        name: "Bank Jago Utama",
        type: "bank",
        account_type_id: "at-bank",
        balance: 200000000, // 2,000,000 IDR
        is_active: true,
        created_at: "2026-10-01T00:00:00Z",
      },
      {
        id: "f-pocket",
        user_id: "user-test-uuid",
        name: "Kantong Pajak",
        type: "bank",
        account_type_id: "at-bank",
        parent_id: "f-parent",
        pocket_kind: "tax",
        target_amount: 500000000,
        balance: 100000000, // 1,000,000 IDR
        is_active: true,
        created_at: "2026-10-02T00:00:00Z",
      },
      {
        id: "f-crypto",
        user_id: "user-test-uuid",
        name: "Indodax",
        type: "kripto",
        account_type_id: "at-crypto",
        balance: 300000000, // 3,000,000 IDR
        is_active: true,
        created_at: "2026-10-03T00:00:00Z",
      },
    ];

    const fundQueryBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: mockFunds, error: null }),
    };

    const accountTypeQueryBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({
        data: [
          { id: "at-bank", code: "bank", name: "Bank" },
          { id: "at-crypto", code: "kripto", name: "Kripto & Aset Digital" },
        ],
        error: null,
      }),
    };

    mockSupabase.from.mockImplementation((table: string) =>
      table === "account_types" ? accountTypeQueryBuilder : fundQueryBuilder
    );

    const result = await getBalanceTool.handler({});

    expect(result.content[0].text).toContain("Total Saldo Kas Bisnis: Rp6.000.000");
    expect(result.content[0].text).toContain("Bank: Rp3.000.000");
    expect(result.content[0].text).toContain("Kripto & Aset Digital: Rp3.000.000");
    expect(result.content[0].text).toContain("Total Kantong (Pockets): 1 pada 1 rekening induk");
    expect(result.content[0].text).toContain("Bank Jago Utama: Saldo utama Rp2.000.000, Kantong Rp1.000.000, Total Rp3.000.000");
  });

  it("should execute list_account_types and create_account_type tools", async () => {
    const server = createMcpServerInstance(mockAuthContext);
    const listTool = (server as any)._registeredTools["list_account_types"];
    const createTool = (server as any)._registeredTools["create_account_type"];

    const listQb: any = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
    };
    listQb.order.mockReturnValueOnce(listQb).mockResolvedValueOnce({
      data: [
        {
          id: "at-1",
          user_id: "user-test-uuid",
          code: "bank",
          name: "Bank",
          icon: "landmark",
          color: "#529E42",
          is_default: true,
          sort_order: 1,
          created_at: "2026-10-01T00:00:00Z",
          updated_at: "2026-10-01T00:00:00Z",
        },
      ],
      error: null,
    });
    mockSupabase.from.mockReturnValueOnce(listQb);

    const listRes = await listTool.handler({});
    const parsed = JSON.parse(listRes.content[0].text);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].code).toBe("bank");

    const createQb = {
      insert: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({
        data: {
          id: "at-new",
          user_id: "user-test-uuid",
          code: "rekening_saham",
          name: "Rekening Saham",
          icon: "wallet",
          color: "#65a30d",
          is_default: false,
          sort_order: 0,
          created_at: "2026-10-01T00:00:00Z",
          updated_at: "2026-10-01T00:00:00Z",
        },
        error: null,
      }),
    };
    mockSupabase.from.mockReturnValueOnce(createQb);

    const createRes = await createTool.handler({ name: "Rekening Saham" });
    expect(createRes.content[0].text).toContain("Rekening Saham");
    expect(createRes.content[0].text).toContain("rekening_saham");
    expect(createRes.content[0].text).toContain("at-new");
  });
});
