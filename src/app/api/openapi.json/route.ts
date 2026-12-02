import { generateOpenApiDocument } from "@/server/openapi/generator";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const document = generateOpenApiDocument();

  return new Response(JSON.stringify(document, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
