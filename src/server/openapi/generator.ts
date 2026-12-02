import { OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";
import { API_TAGS, createOpenApiRegistry } from "./registry";

export function generateOpenApiDocument() {
  const registry = createOpenApiRegistry();
  const generator = new OpenApiGeneratorV31(registry.definitions);

  return generator.generateDocument({
    openapi: "3.1.0",
    info: {
      title: "AI Business Finance Tracker API",
      version: "2.0.0",
      description:
        "Code-first OpenAPI 3.1 specification for AI Business Finance Tracker REST API (/api/v1/*) and MCP Streamable HTTP server (/api/mcp). All monetary amounts in REST & MCP payloads are in pure Rupiah (IDR), converted to/from integer cents in PostgreSQL.",
      contact: {
        name: "AI Business Finance Tracker",
      },
    },
    servers: [
      {
        url: "/",
        description: "Current deployment origin",
      },
    ],
    tags: API_TAGS.map((tag) => ({
      name: tag.name,
      description: tag.description,
    })),
  });
}
