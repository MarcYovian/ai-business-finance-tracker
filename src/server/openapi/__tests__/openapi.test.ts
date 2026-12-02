import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { generateOpenApiDocument } from "@/server/openapi/generator";
import { MCP_TOOLS_CATALOG } from "@/server/openapi/mcp-catalog";
import { createMcpServerInstance } from "@/server/mcp/server";
import { GET as getOpenApiJson } from "@/app/api/openapi.json/route";
import { GET as getApiDocs } from "@/app/api-docs/route";
import { GET as getLlmsTxt } from "@/app/llms.txt/route";
import { GET as getLlmsFullTxt } from "@/app/llms-full.txt/route";
import { middleware } from "@/middleware";

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(() => ({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }) },
  })),
}));

const EXPECTED_PATHS_AND_METHODS: Record<string, string[]> = {
  "/api/auth/callback": ["get"],
  "/api/v1/transactions": ["get", "post"],
  "/api/v1/transactions/{id}": ["get", "patch", "put", "delete"],
  "/api/v1/transactions/transfer": ["post"],
  "/api/v1/transfer": ["post"],
  "/api/v1/fund-sources": ["get", "post"],
  "/api/v1/fund-sources/{id}": ["get", "patch", "put", "delete"],
  "/api/v1/account-types": ["get", "post"],
  "/api/v1/account-types/{id}": ["get", "patch", "put", "delete"],
  "/api/v1/categories": ["get", "post"],
  "/api/v1/categories/{id}": ["get", "patch", "put", "delete"],
  "/api/v1/budgets": ["get", "post"],
  "/api/v1/budgets/details": ["get"],
  "/api/v1/budgets/previous": ["get"],
  "/api/v1/beneficiaries": ["get", "post"],
  "/api/v1/beneficiaries/{id}": ["get", "delete"],
  "/api/v1/financial-goals": ["get", "post"],
  "/api/v1/financial-goals/{id}": ["get", "delete"],
  "/api/v1/ai/chat": ["post"],
  "/api/v1/insights": ["get", "post"],
  "/api/mcp": ["get", "post"],
};

describe("OpenAPI 3.1 Code-First Registry", () => {
  it("generates OpenAPI 3.1.0 with all 4 security schemes and error schemas", () => {
    const doc = generateOpenApiDocument() as any;

    expect(doc.openapi).toBe("3.1.0");
    expect(Object.keys(doc.components?.securitySchemes ?? {})).toEqual(
      expect.arrayContaining([
        "SupabaseBearerJWT",
        "PersonalApiKeyBearer",
        "PersonalApiKeyHeader",
        "SupabaseSessionCookie",
      ])
    );

    expect(doc.components?.schemas?.DomainErrorResponse).toBeDefined();
    expect(doc.components?.schemas?.ProblemDetails).toBeDefined();
    expect(doc.components?.schemas?.ApiErrorResponse).toBeDefined();
  });

  it("registers all 21 paths and every HTTP method", () => {
    const doc = generateOpenApiDocument() as any;
    const actualPaths = Object.keys(doc.paths ?? {}).sort();
    const expectedPaths = Object.keys(EXPECTED_PATHS_AND_METHODS).sort();

    expect(actualPaths).toEqual(expectedPaths);
    expect(actualPaths).toHaveLength(21);

    for (const [p, methods] of Object.entries(EXPECTED_PATHS_AND_METHODS)) {
      const pathItem = doc.paths[p];
      for (const m of methods) {
        expect(pathItem[m]).toBeDefined();
        expect(pathItem[m].operationId).toBeTruthy();
      }
    }
  });

  it("includes all 13 MCP tools in MCP tag description and /api/mcp descriptions", () => {
    const doc = generateOpenApiDocument() as any;
    const mcpTag = (doc.tags ?? []).find((t: any) => t.name === "MCP");
    const mcpGetDesc = doc.paths["/api/mcp"]?.get?.description ?? "";
    const mcpPostDesc = doc.paths["/api/mcp"]?.post?.description ?? "";

    expect(mcpTag?.description).toBeTruthy();
    expect(MCP_TOOLS_CATALOG).toHaveLength(13);

    for (const tool of MCP_TOOLS_CATALOG) {
      expect(mcpTag.description).toContain(tool.name);
      expect(mcpGetDesc).toContain(tool.name);
      expect(mcpPostDesc).toContain(tool.name);
    }
  });

  it("matches MCP_TOOLS_CATALOG tool names 1-for-1 with createMcpServerInstance._registeredTools", () => {
    const server = createMcpServerInstance({
      userId: "00000000-0000-0000-0000-000000000000",
      authMethod: "api_key",
      scopes: ["*"],
      supabase: {} as any,
    }) as any;

    const registeredNames = Object.keys(server._registeredTools ?? {}).sort();
    const catalogNames = MCP_TOOLS_CATALOG.map((t) => t.name).sort();

    expect(catalogNames).toEqual(registeredNames);
    expect(catalogNames).toHaveLength(13);
  });

  it("matches checked-in docs/api/openapi.json with zero drift", () => {
    const checkedInPath = path.resolve(process.cwd(), "docs/api/openapi.json");
    const checkedInRaw = fs.readFileSync(checkedInPath, "utf-8");
    const generatedRaw = `${JSON.stringify(generateOpenApiDocument(), null, 2)}\n`;

    expect(checkedInRaw).toBe(generatedRaw);
  });
});

describe("Documentation Endpoints", () => {
  it("GET /api/openapi.json returns 200 with OpenAPI 3.1.0 JSON", async () => {
    const res = await getOpenApiJson();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    const body = await res.json();
    expect(body.openapi).toBe("3.1.0");
    expect(Object.keys(body.paths)).toHaveLength(21);
  });

  it("GET /api-docs returns 200 HTML with Scalar API Reference and custom title", async () => {
    const res = await getApiDocs();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    const html = await res.text();
    expect(html).toContain("<title>AI Business Finance Tracker - API Reference</title>");
    expect(html).toContain("/api/openapi.json");
  });

  it("GET /llms.txt returns 200 text/plain with endpoint and MCP tool index", async () => {
    const res = await getLlmsTxt();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    const text = await res.text();
    expect(text).toContain("# AI Business Finance Tracker API");
    expect(text).toContain("/api/v1/transactions");
    expect(text).toContain("query_financial_insights");
  });

  it("GET /llms-full.txt returns 200 text/plain with full REST and MCP docs", async () => {
    const res = await getLlmsFullTxt();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    const text = await res.text();
    expect(text).toContain("## 1. Authentication");
    expect(text).toContain("afi_live_");
    expect(text).toContain("ProblemDetails");
    expect(text).toContain("## 5. MCP Server Tools");
    expect(text).toContain("## 6. Component Schemas");
  });
});

describe("Middleware Public Docs Allowlist", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
  });

  it.each(["/api/openapi.json", "/api-docs", "/llms.txt", "/llms-full.txt"])(
    "allows %s without redirecting to /auth",
    async (docPath) => {
      const req = {
        method: "GET",
        headers: new Headers(),
        cookies: { getAll: () => [], get: () => undefined },
        nextUrl: Object.assign(new URL(`http://localhost:3000${docPath}`), {
          clone() {
            return new URL(`http://localhost:3000${docPath}`);
          },
        }),
        url: `http://localhost:3000${docPath}`,
      } as unknown as NextRequest;

      const res = await middleware(req);
      expect(res.status).toBe(200);
      expect(res.headers.get("location")).toBeNull();
    }
  );
});
