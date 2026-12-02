import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { BudgetDomainService } from "@/server/domain/budgets/budget.service";
import { FinancialGoalDomainService } from "@/server/domain/financial-goals/financial-goal.service";
import { NotFoundError, DatabaseOperationError } from "@/server/errors/domain-error";
import { middleware } from "@/middleware";
import { FEATURES } from "@/config/features";
import { POST as AIChatPOST } from "@/app/api/v1/ai/chat/route";
import { GET as TransactionsGET } from "@/app/api/v1/transactions/route";
import { GET as AuthCallbackGET } from "@/app/api/auth/callback/route";
import { resolveAuthContext } from "@/server/auth/resolver";

// Mock Supabase SSR to avoid external network calls in middleware tests
vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(() => ({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }) },
  })),
}));

// Mock server Supabase client for auth callback tests
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn().mockResolvedValue({
    auth: { exchangeCodeForSession: vi.fn().mockResolvedValue({ error: null }) },
  }),
}));

// Mock auth resolver to allow route handler tests to reach validation logic
vi.mock("@/server/auth/resolver", () => ({
  resolveAuthContext: vi.fn().mockResolvedValue({
    success: true,
    context: { userId: "test-user", authMethod: "api_key", scopes: ["*"], supabase: {} },
  }),
}));

describe("SEC-01 & SEC-10: Middleware TRACE & cookie bypass", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
  });

  it("returns 405 Method Not Allowed for TRACE requests", async () => {
    const headers = new Headers();
    const req = {
      method: "TRACE",
      headers,
      cookies: { getAll: () => [], get: (_name: string) => undefined },
      nextUrl: Object.assign(new URL("http://localhost:3000/"), { clone() { return new URL("http://localhost:3000/"); } }),
      url: "http://localhost:3000/",
    } as unknown as NextRequest;
    const res = await middleware(req);
    expect(res.status).toBe(405);
  });

  it("does NOT treat 'sb-test-auth=authenticated' cookie as logged-in user", async () => {
    const headers = new Headers({ cookie: "sb-test-auth=authenticated" });
    const req = {
      method: "GET",
      headers,
      cookies: { getAll: () => [{ name: "sb-test-auth", value: "authenticated" }], get: (name: string) => name === "sb-test-auth" ? { name, value: "authenticated" } : undefined },
      nextUrl: (() => { const u = new URL("http://localhost:3000/dashboard"); (u as any).clone = () => new URL(u.href); return u as any; })(),
      url: "http://localhost:3000/dashboard",
    } as unknown as NextRequest;
    const res = await middleware(req);
    // Protected route without a real user must redirect to /auth (not pass through)
    expect(res.status).toBe(307);
    const location = res.headers.get("location") || "";
    expect(location).toContain("/auth");
  });
});

describe("SEC-02: BOLA remediation in domain services", () => {
  it("BudgetDomainService.getRawBudgetDetails throws NotFoundError for foreign budget id", async () => {
    const mockSupabase: any = { from: vi.fn() };
    const qb: any = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: { message: "not found" } }),
    };
    mockSupabase.from.mockReturnValue(qb);

    const ctx: any = { userId: "user-uuid-1234", supabase: mockSupabase };
    const service = new BudgetDomainService(ctx);
    await expect(service.getRawBudgetDetails("foreign-budget-id")).rejects.toBeInstanceOf(NotFoundError);
  });

  it("FinancialGoalDomainService.upsert throws NotFoundError when updating foreign goal id", async () => {
    const mockSupabase: any = { from: vi.fn() };
    const qb: any = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: { message: "not found" } }),
    };
    mockSupabase.from.mockReturnValue(qb);

    const ctx: any = { userId: "user-uuid-1234", supabase: mockSupabase };
    const service = new FinancialGoalDomainService(ctx);
    await expect(
      service.upsert({
        id: "00000000-0000-0000-0000-000000000000",
        name: "Foreign Goal",
        targetAmount: 1000,
      })
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("SEC-03: AI Chat endpoint type confusion", () => {
  const originalEnableAi = FEATURES.ENABLE_AI;

  beforeEach(() => {
    (FEATURES as { ENABLE_AI: boolean }).ENABLE_AI = true;
  });

  afterEach(() => {
    (FEATURES as { ENABLE_AI: boolean }).ENABLE_AI = originalEnableAi;
  });

  it("returns 400 when message is a number", async () => {
    const req = new Request("http://localhost/api/v1/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: 12345 }),
    });
    const res = await AIChatPOST(req);
    expect(res.status).toBe(400);
  });

  it("returns 400 when message is empty string", async () => {
    const req = new Request("http://localhost/api/v1/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "" }),
    });
    const res = await AIChatPOST(req);
    expect(res.status).toBe(400);
  });

  it("returns 400 when message is null", async () => {
    const req = new Request("http://localhost/api/v1/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: null }),
    });
    const res = await AIChatPOST(req);
    expect(res.status).toBe(400);
  });

  it("returns 400 when message exceeds 2000 chars", async () => {
    const req = new Request("http://localhost/api/v1/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "a".repeat(2001) }),
    });
    const res = await AIChatPOST(req);
    expect(res.status).toBe(400);
  });
});

describe("SEC-04: Query param validation & DB error sanitization", () => {
  it("returns 400 when transaction type is invalid", async () => {
    const url = new URL("http://localhost/api/v1/transactions");
    url.searchParams.set("type", "' OR 1=1--");
    const req = new Request(url.toString(), { method: "GET" });
    const res = await TransactionsGET(req);
    expect(res.status).toBe(400);
  });

  it("returns 400 when limit is negative", async () => {
    const url = new URL("http://localhost/api/v1/transactions");
    url.searchParams.set("limit", "-1");
    const req = new Request(url.toString(), { method: "GET" });
    const res = await TransactionsGET(req);
    expect(res.status).toBe(400);
  });

  it("returns 200 when limit is 1000", async () => {
    const qb = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: [], error: null }),
    };
    const mockSupabase = { from: vi.fn().mockReturnValue(qb) } as any;
    vi.mocked(resolveAuthContext).mockResolvedValueOnce({
      success: true,
      context: { userId: "test-user", authMethod: "api_key", scopes: ["*"], supabase: mockSupabase },
    });

    const url = new URL("http://localhost/api/v1/transactions");
    url.searchParams.set("limit", "1000");
    const req = new Request(url.toString(), { method: "GET" });
    const res = await TransactionsGET(req);
    expect(res.status).toBe(200);
    expect(qb.range).toHaveBeenCalledWith(0, 999);
  });

  it("returns 400 when limit exceeds 1000", async () => {
    const url = new URL("http://localhost/api/v1/transactions");
    url.searchParams.set("limit", "1001");
    const req = new Request(url.toString(), { method: "GET" });
    const res = await TransactionsGET(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.detail).toBe("Limit maksimal bernilai 1000");
  });

  it("returns 400 when offset is negative", async () => {
    const url = new URL("http://localhost/api/v1/transactions");
    url.searchParams.set("offset", "-1");
    const req = new Request(url.toString(), { method: "GET" });
    const res = await TransactionsGET(req);
    expect(res.status).toBe(400);
  });

  it("sanitizes DatabaseOperationError message in production", () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    const err = new DatabaseOperationError("op", "SELECT * FROM secret_table");
    expect(err.message).toBe("Terjadi kesalahan saat memproses operasi database (op).");
    expect(err.message).not.toContain("SELECT");
    expect(err.message).not.toContain("secret_table");
    process.env.NODE_ENV = prev;
  });

  it("retains originalMessage in test env", () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = "test";
    const err = new DatabaseOperationError("op", "raw sql error");
    expect(err.message).toContain("raw sql error");
    process.env.NODE_ENV = prev;
  });

  it("retains originalMessage in development env", () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = "development";
    const err = new DatabaseOperationError("op", "raw dev error");
    expect(err.message).toContain("raw dev error");
    process.env.NODE_ENV = prev;
  });
});

describe("SEC-05: Open Redirect & Host header injection", () => {
  it("falls back to /dashboard when next is //evil.com", async () => {
    const req = new Request("http://localhost:3000/auth/callback?code=test-code&next=//evil.com");
    const res = await AuthCallbackGET(req);
    const location = res.headers.get("location") || "";
    expect(location).toBe("http://localhost:3000/dashboard");
  });

  it("falls back to /dashboard when next is https://evil.com", async () => {
    const req = new Request("http://localhost:3000/auth/callback?code=test-code&next=https%3A%2F%2Fevil.com");
    const res = await AuthCallbackGET(req);
    const location = res.headers.get("location") || "";
    expect(location).toBe("http://localhost:3000/dashboard");
  });

  it("does not trust untrusted x-forwarded-host header", async () => {
    const req = new Request("http://localhost:3000/auth/callback?code=test-code&next=/dashboard", {
      headers: { "x-forwarded-host": "evil.com" },
    });
    const res = await AuthCallbackGET(req);
    const location = res.headers.get("location") || "";
    expect(location).not.toContain("evil.com");
    expect(location).toContain("localhost:3000");
  });
});

describe("SEC-06 & SEC-09: next.config security headers", () => {
  it("exports poweredByHeader: false", async () => {
    const mod: any = await import("../../../next.config.mjs");
    const cfg = mod.default;
    expect(cfg.poweredByHeader).toBe(false);
  });

  it("headers() contains nosniff, DENY, and Content-Security-Policy", async () => {
    const mod: any = await import("../../../next.config.mjs");
    const cfg = mod.default;
    const headers = await cfg.headers();
    const all = headers.flatMap((h: any) => h.headers);
    expect(all).toContainEqual(expect.objectContaining({ key: "X-Content-Type-Options", value: "nosniff" }));
    expect(all).toContainEqual(expect.objectContaining({ key: "X-Frame-Options", value: "DENY" }));
    expect(all.some((h: any) => h.key === "Content-Security-Policy")).toBe(true);
  });
});