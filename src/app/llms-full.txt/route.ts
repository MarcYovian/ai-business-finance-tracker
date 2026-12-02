import { generateLlmsFullTxt } from "@/server/openapi/llms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const content = generateLlmsFullTxt();

  return new Response(content, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
