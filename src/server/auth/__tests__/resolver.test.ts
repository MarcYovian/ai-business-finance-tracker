// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { resolveAuthContext } from "../resolver";

const SUPABASE_URL = "https://proj.supabase.co";
const SUPABASE_ANON_KEY = "test-anon-key";

const ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "VITE_SUPABASE_URL",
  "VITE_SUPABASE_ANON_KEY",
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
] as const;

function encodeSsrSessionCookie(session: Record<string, unknown>): string {
  const json = JSON.stringify(session);
  return `base64-${Buffer.from(json, "utf8").toString("base64url")}`;
}

function createSampleSession(accessToken: string) {
  return {
    access_token: accessToken,
    refresh_token: "refresh-token-xyz",
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    expires_in: 3600,
    token_type: "bearer",
    user: { id: "user-ssr-123", email: "web@example.com" },
  };
}

function createJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("resolveAuthContext (Session Cookie / @supabase/ssr)", () => {
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
    }
    process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = SUPABASE_ANON_KEY;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = savedEnv[key];
      }
    }
  });

  it("resolves base64- encoded and chunked @supabase/ssr cookies (sb-proj-auth-token.0, .1)", async () => {
    const accessToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.ssr-chunked-token";
    const encodedCookie = encodeSsrSessionCookie(createSampleSession(accessToken));
    const splitAt = Math.floor(encodedCookie.length / 2);
    const chunk0 = encodedCookie.slice(0, splitAt);
    const chunk1 = encodedCookie.slice(splitAt);

    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      expect(headers.get("Authorization")).toBe(`Bearer ${accessToken}`);
      return createJsonResponse({ id: "user-ssr-123", email: "web@example.com" });
    });
    vi.stubGlobal("fetch", fetchMock);

    const req = new Request("https://app.example.com/api/v1/transactions", {
      headers: {
        cookie: `sb-proj-auth-token.0=${chunk0}; sb-proj-auth-token.1=${chunk1}`,
      },
    });

    const result = await resolveAuthContext(req);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.context.authMethod).toBe("session_cookie");
      expect(result.context.userId).toBe("user-ssr-123");
      expect(result.context.email).toBe("web@example.com");
      expect(result.context.supabase).toBeDefined();
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toBe(`${SUPABASE_URL}/auth/v1/user`);
  });

  it("resolves single unchunked base64- @supabase/ssr cookie", async () => {
    const accessToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.ssr-single-token";
    const encodedCookie = encodeSsrSessionCookie(createSampleSession(accessToken));

    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      expect(headers.get("Authorization")).toBe(`Bearer ${accessToken}`);
      return createJsonResponse({ id: "user-ssr-123", email: "web@example.com" });
    });
    vi.stubGlobal("fetch", fetchMock);

    const req = new Request("https://app.example.com/api/v1/budgets", {
      headers: { cookie: `sb-proj-auth-token=${encodedCookie}` },
    });

    const result = await resolveAuthContext(req);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.context.authMethod).toBe("session_cookie");
      expect(result.context.userId).toBe("user-ssr-123");
    }
  });

  it("falls back to legacy sb-access-token plain cookie when SSR session is absent", async () => {
    const legacyToken = "legacy-plain-jwt-token";
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      expect(headers.get("Authorization")).toBe(`Bearer ${legacyToken}`);
      return createJsonResponse({ id: "user-legacy-456", email: "legacy@example.com" });
    });
    vi.stubGlobal("fetch", fetchMock);

    const req = new Request("https://app.example.com/api/v1/transactions", {
      headers: { cookie: `sb-access-token=${legacyToken}` },
    });

    const result = await resolveAuthContext(req);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.context.authMethod).toBe("session_cookie");
      expect(result.context.userId).toBe("user-legacy-456");
      expect(result.context.email).toBe("legacy@example.com");
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns 401 when cookies and auth headers are missing", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const req = new Request("https://app.example.com/api/v1/transactions");
    const result = await resolveAuthContext(req);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.statusCode).toBe(401);
      expect(result.error).toContain("Unauthorized");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 401 when base64- chunked cookies are corrupted or invalid", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const req = new Request("https://app.example.com/api/v1/transactions", {
      headers: {
        cookie: "sb-proj-auth-token.0=base64-not!valid; sb-proj-auth-token.1=broken",
      },
    });

    const result = await resolveAuthContext(req);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.statusCode).toBe(401);
      expect(result.error).toContain("Unauthorized");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 401 when SSR session token is rejected by Supabase Auth", async () => {
    const encodedCookie = encodeSsrSessionCookie(createSampleSession("rejected-jwt"));
    const fetchMock = vi.fn(async () =>
      createJsonResponse({ message: "Invalid JWT", error_code: "bad_jwt" }, 401)
    );
    vi.stubGlobal("fetch", fetchMock);

    const req = new Request("https://app.example.com/api/v1/transactions", {
      headers: { cookie: `sb-proj-auth-token=${encodedCookie}` },
    });

    const result = await resolveAuthContext(req);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.statusCode).toBe(401);
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
