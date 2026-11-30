import { z } from "zod";
import { FEATURES } from "@/config/features";
import { resolveAuthContext } from "@/server/auth/resolver";
import { AIChatDomainService } from "@/server/domain/ai/ai-chat.service";
import { DomainError } from "@/server/errors/domain-error";
import { jsonResponse } from "@/server/errors/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const chatMessageItemSchema = z.object({
  role: z.enum(["user", "assistant", "system"]).optional(),
  content: z.string().min(1, "Konten pesan tidak boleh kosong"),
});

const aiChatBodySchema = z
  .object({
    message: z
      .string({ required_error: "Pesan harus berupa teks" })
      .trim()
      .min(1, "Pesan tidak boleh kosong")
      .max(2000, "Pesan maksimal 2000 karakter")
      .optional(),
    messages: z.array(chatMessageItemSchema).optional(),
    history: z.array(z.any()).optional(),
    context: z.record(z.any()).optional(),
  })
  .refine(
    (data) =>
      (typeof data.message === "string" && data.message.length > 0) ||
      (Array.isArray(data.messages) && data.messages.length > 0),
    {
      message: "Pesan harus berupa teks atau daftar pesan yang tidak kosong",
      path: ["message"],
    }
  );

export async function POST(req: Request) {
  if (!FEATURES.ENABLE_AI) {
    return jsonResponse({ error: "AI feature is currently disabled" }, 503);
  }

  const auth = await resolveAuthContext(req);
  if (!auth.success) {
    return jsonResponse({ error: auth.error }, auth.statusCode);
  }

  try {
    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return jsonResponse(
        {
          type: "https://api.finance-tracker.local/errors/validation_error",
          title: "ValidationError",
          status: 400,
          detail: "Format request body tidak valid atau kosong",
          code: "VALIDATION_ERROR",
        },
        400
      );
    }

    const parseResult = aiChatBodySchema.safeParse(rawBody);
    if (!parseResult.success) {
      const firstIssue = parseResult.error.issues[0]?.message || "Payload tidak valid";
      return jsonResponse(
        {
          type: "https://api.finance-tracker.local/errors/validation_error",
          title: "ValidationError",
          status: 400,
          detail: firstIssue,
          code: "VALIDATION_ERROR",
          details: parseResult.error.flatten(),
        },
        400
      );
    }

    const service = new AIChatDomainService(auth.context);
    const data = await service.processChat(parseResult.data as any);
    return jsonResponse({ data });
  } catch (err: any) {
    const status = err instanceof DomainError ? err.statusCode : 500;
    return jsonResponse({ error: err.message, code: err.code, details: err.details }, status);
  }
}
