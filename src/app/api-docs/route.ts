import { ApiReference } from "@scalar/nextjs-api-reference";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAGE_TITLE = "AI Business Finance Tracker - API Reference";

const renderScalarReference = ApiReference({
  spec: {
    url: "/api/openapi.json",
  },
  theme: "kepler",
  layout: "modern",
  darkMode: true,
  metaData: {
    title: PAGE_TITLE,
    description:
      "Interactive OpenAPI 3.1 reference for AI Business Finance Tracker REST API (/api/v1/*) and MCP Server (/api/mcp).",
  },
  defaultHttpClient: {
    targetKey: "js",
    clientKey: "fetch",
  },
});

export async function GET() {
  const res = await renderScalarReference();
  const html = await res.text();
  const updatedHtml = html.replace(
    "<title>Scalar API Reference</title>",
    `<title>${PAGE_TITLE}</title>`
  );

  const headers = new Headers(res.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "text/html; charset=utf-8");
  }

  return new Response(updatedHtml, {
    status: res.status,
    headers,
  });
}
