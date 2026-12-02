import { generateOpenApiDocument } from "./generator";
import { MCP_SERVER_INFO, MCP_TOOLS_CATALOG } from "./mcp-catalog";

interface OpenApiSchemaObject {
  $ref?: string;
  type?: string | string[];
  format?: string;
  description?: string;
  items?: OpenApiSchemaObject;
  properties?: Record<string, OpenApiSchemaObject>;
  required?: string[];
  enum?: unknown[];
  oneOf?: OpenApiSchemaObject[];
  anyOf?: OpenApiSchemaObject[];
}

interface OpenApiOperation {
  operationId?: string;
  summary?: string;
  description?: string;
  tags?: string[];
  parameters?: Array<{
    name: string;
    in: string;
    required?: boolean;
    description?: string;
    schema?: OpenApiSchemaObject;
  }>;
  requestBody?: {
    required?: boolean;
    content?: Record<string, { schema?: OpenApiSchemaObject }>;
  };
  responses?: Record<string, { description?: string }>;
}

const HTTP_METHODS = ["get", "post", "patch", "put", "delete", "options"] as const;

function collectOperationsByTag() {
  const doc = generateOpenApiDocument() as unknown as {
    info: { title: string; version: string; description?: string };
    tags?: Array<{ name: string; description?: string }>;
    paths?: Record<string, Record<string, OpenApiOperation>>;
    components?: { schemas?: Record<string, OpenApiSchemaObject> };
  };

  const grouped = new Map<
    string,
    Array<{ method: string; path: string; op: OpenApiOperation }>
  >();

  for (const [path, pathItem] of Object.entries(doc.paths ?? {})) {
    for (const method of HTTP_METHODS) {
      const op = pathItem[method];
      if (!op) continue;
      const tag = op.tags?.[0] ?? "General";
      const list = grouped.get(tag) ?? [];
      list.push({ method: method.toUpperCase(), path, op });
      grouped.set(tag, list);
    }
  }

  return { doc, grouped };
}

function resolveSchemaRef(schema?: OpenApiSchemaObject): string {
  if (!schema) return "unknown";
  if (typeof schema.$ref === "string") {
    return schema.$ref.replace("#/components/schemas/", "");
  }
  if (Array.isArray(schema.type)) {
    return schema.type.join(" | ");
  }
  if (schema.type === "array" && schema.items) {
    return `Array<${resolveSchemaRef(schema.items)}>`;
  }
  if (schema.type) {
    return schema.format ? `${schema.type} (${schema.format})` : String(schema.type);
  }
  if (Array.isArray(schema.oneOf)) {
    return schema.oneOf.map((s) => resolveSchemaRef(s)).join(" | ");
  }
  if (Array.isArray(schema.anyOf)) {
    return schema.anyOf.map((s) => resolveSchemaRef(s)).join(" | ");
  }
  return "object";
}

export function generateLlmsTxt(): string {
  const { doc, grouped } = collectOperationsByTag();

  const lines: string[] = [
    `# ${doc.info.title}`,
    "",
    `> ${doc.info.description ?? "Code-first REST API and MCP Streamable HTTP server for personal and business finance tracking."}`,
    "",
    "## Documentation Links",
    "",
    "- [Interactive API Reference (Scalar)](/api-docs): Visual OpenAPI 3.1 explorer with request/response examples.",
    "- [OpenAPI 3.1 Specification JSON](/api/openapi.json): Machine-readable OpenAPI 3.1.0 schema.",
    "- [Full LLM Documentation](/llms-full.txt): Complete REST & MCP reference with parameters, payloads, and error formats.",
    "",
    "## Authentication Overview",
    "",
    "- **Personal API Key (Bearer)**: `Authorization: Bearer afi_live_...`",
    "- **Personal API Key (Header)**: `x-api-key: afi_live_...`",
    "- **Supabase JWT Bearer**: `Authorization: Bearer <supabase_jwt>`",
    "- **Supabase Session Cookie**: `sb-access-token` (for browser SSR sessions)",
    "",
    "## REST API Endpoints",
    "",
  ];

  for (const [tag, ops] of grouped.entries()) {
    lines.push(`### ${tag}`);
    for (const { method, path, op } of ops) {
      lines.push(`- \`${method} ${path}\`: ${op.summary ?? op.operationId ?? ""}`);
    }
    lines.push("");
  }

  lines.push(
    `## MCP Server (${MCP_SERVER_INFO.name} v${MCP_SERVER_INFO.version})`,
    "",
    `- **Endpoint**: \`POST ${MCP_SERVER_INFO.endpoint}\` / \`GET ${MCP_SERVER_INFO.endpoint}\``,
    `- **Transport**: ${MCP_SERVER_INFO.transport}`,
    `- **Registered Tools (${MCP_TOOLS_CATALOG.length})**:`,
    ""
  );

  for (const tool of MCP_TOOLS_CATALOG) {
    lines.push(`- \`${tool.name}\` (${tool.domain}): ${tool.description}`);
  }

  lines.push("");
  return lines.join("\n");
}

export function generateLlmsFullTxt(): string {
  const { doc, grouped } = collectOperationsByTag();

  const lines: string[] = [
    `# ${doc.info.title} (v${doc.info.version}) — Complete Reference`,
    "",
    `> ${doc.info.description ?? ""}`,
    "",
    "## 1. Authentication",
    "",
    "All `/api/v1/*` and `/api/mcp` endpoints (except `GET /api/auth/callback`) require authentication via `resolveAuthContext()`:",
    "",
    "1. **Personal API Key (Header)**: `x-api-key: afi_live_...`",
    "2. **Personal API Key (Bearer)**: `Authorization: Bearer afi_live_...`",
    "3. **Supabase JWT Bearer**: `Authorization: Bearer <jwt>`",
    "4. **Supabase Session Cookie**: `sb-access-token` cookie",
    "",
    "## 2. Monetary Units (Rupiah vs. Cents)",
    "",
    "- **All REST & MCP inputs and outputs use pure Rupiah (IDR)** (e.g., `50000` = Rp50.000).",
    "- PostgreSQL stores amounts as integer **cents** (`amount * 100`) internally; domain services handle conversion automatically.",
    "- Exception: `GET /api/v1/budgets/details` returns raw RPC rows (`amount` and `spent` in cents) from `get_budget_details`.",
    "",
    "## 3. Error Formats",
    "",
    "- **DomainErrorResponse** (runtime default): `{ \"error\": string, \"code\"?: string, \"details\"?: unknown }`",
    "- **RFC 9457 / RFC 7807 ProblemDetails** (validation & `DomainError.toRFC7807()`): `{ \"type\": uri, \"title\": string, \"status\": integer, \"detail\": string, \"instance\"?: string, \"code\": string, \"details\"?: unknown }`",
    "",
    "## 4. REST API Endpoints",
    "",
  ];

  for (const [tag, ops] of grouped.entries()) {
    lines.push(`### ${tag}`, "");
    for (const { method, path, op } of ops) {
      lines.push(`#### \`${method} ${path}\``, "");
      if (op.operationId) lines.push(`- **operationId**: \`${op.operationId}\``);
      if (op.summary) lines.push(`- **Summary**: ${op.summary}`);
      if (op.description && op.description !== op.summary) {
        lines.push(`- **Description**: ${op.description}`);
      }

      if (op.parameters && op.parameters.length > 0) {
        lines.push("", "**Parameters:**", "");
        lines.push("| Name | In | Required | Type | Description |");
        lines.push("| --- | --- | --- | --- | --- |");
        for (const p of op.parameters) {
          const type = resolveSchemaRef(p.schema);
          lines.push(
            `| \`${p.name}\` | ${p.in} | ${p.required ? "Yes" : "No"} | \`${type}\` | ${p.description ?? ""} |`
          );
        }
      }

      if (op.requestBody?.content) {
        const jsonSchema = op.requestBody.content["application/json"]?.schema;
        lines.push(
          "",
          `**Request Body** (${op.requestBody.required ? "required" : "optional"}): \`application/json\` -> \`${resolveSchemaRef(jsonSchema)}\``
        );
      }

      if (op.responses) {
        lines.push("", "**Responses:**", "");
        for (const [status, resp] of Object.entries(op.responses)) {
          lines.push(`- \`${status}\`: ${resp.description ?? ""}`);
        }
      }

      lines.push("");
    }
  }

  lines.push(
    `## 5. MCP Server Tools (${MCP_SERVER_INFO.name} v${MCP_SERVER_INFO.version})`,
    "",
    `- **Endpoint**: \`${MCP_SERVER_INFO.endpoint}\``,
    `- **Transport**: ${MCP_SERVER_INFO.transport}`,
    ""
  );

  for (const tool of MCP_TOOLS_CATALOG) {
    lines.push(`### \`${tool.name}\` (${tool.domain})`, "");
    lines.push(tool.description, "");
    if (tool.parameters.length === 0) {
      lines.push("_No parameters required._", "");
    } else {
      lines.push("| Parameter | Type | Required | Description |");
      lines.push("| --- | --- | --- | --- |");
      for (const param of tool.parameters) {
        lines.push(
          `| \`${param.name}\` | \`${param.type}\` | ${param.required ? "Yes" : "No"} | ${param.description} |`
        );
      }
      lines.push("");
    }
  }

  const schemas = doc.components?.schemas ?? {};
  const schemaEntries = Object.entries(schemas);
  if (schemaEntries.length > 0) {
    lines.push("## 6. Component Schemas", "");
    for (const [schemaName, schema] of schemaEntries) {
      lines.push(`### \`${schemaName}\``, "");
      if (schema.description) {
        lines.push(schema.description, "");
      }
      const props = schema.properties ? Object.entries(schema.properties) : [];
      if (props.length > 0) {
        const requiredSet = new Set(schema.required ?? []);
        lines.push("| Field | Type | Required | Description |");
        lines.push("| --- | --- | --- | --- |");
        for (const [propName, propSchema] of props) {
          const enumNote = Array.isArray(propSchema.enum)
            ? ` (enum: ${propSchema.enum.map((v) => `\`${String(v)}\``).join(", ")})`
            : "";
          lines.push(
            `| \`${propName}\` | \`${resolveSchemaRef(propSchema)}\` | ${requiredSet.has(propName) ? "Yes" : "No"} | ${(propSchema.description ?? "") + enumNote} |`
          );
        }
        lines.push("");
      } else {
        lines.push(`Type: \`${resolveSchemaRef(schema)}\``, "");
      }
    }
  }

  return lines.join("\n");
}
