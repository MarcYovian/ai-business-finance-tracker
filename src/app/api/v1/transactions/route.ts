import { z } from "zod";
import { resolveAuthContext } from "@/server/auth/resolver";
import { TransactionDomainService } from "@/server/domain/transactions/transaction.service";
import { DomainError } from "@/server/errors/domain-error";
import { jsonResponse } from "@/server/errors/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const transactionQuerySchema = z.object({
  type: z
    .enum(["income", "expense", "transfer"], {
      errorMap: () => ({ message: "Tipe transaksi harus bernilai 'income', 'expense', atau 'transfer'" }),
    })
    .optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  categoryId: z.string().optional(),
  limit: z.coerce
    .number({ invalid_type_error: "Limit harus berupa angka" })
    .int("Limit harus berupa bilangan bulat")
    .min(1, "Limit minimal bernilai 1")
    .max(1000, "Limit maksimal bernilai 1000")
    .optional(),
  offset: z.coerce
    .number({ invalid_type_error: "Offset harus berupa angka" })
    .int("Offset harus berupa bilangan bulat")
    .min(0, "Offset minimal bernilai 0")
    .optional(),
});

export async function GET(req: Request) {
  const auth = await resolveAuthContext(req);
  if (!auth.success) {
    return jsonResponse({ error: auth.error }, auth.statusCode);
  }

  const url = new URL(req.url);
  const rawParams = {
    type: url.searchParams.get("type") || undefined,
    startDate: url.searchParams.get("startDate") || undefined,
    endDate: url.searchParams.get("endDate") || undefined,
    categoryId: url.searchParams.get("categoryId") || undefined,
    limit: url.searchParams.get("limit") || undefined,
    offset: url.searchParams.get("offset") || undefined,
  };

  const parsed = transactionQuerySchema.safeParse(rawParams);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || "Parameter query tidak valid";
    return jsonResponse(
      {
        type: "https://api.finance-tracker.local/errors/validation_error",
        title: "ValidationError",
        status: 400,
        detail: firstIssue,
        code: "VALIDATION_ERROR",
        details: parsed.error.flatten(),
      },
      400
    );
  }

  const { type, startDate, endDate, categoryId, limit, offset } = parsed.data;

  try {
    const service = new TransactionDomainService(auth.context);
    const data = await service.list({ type, startDate, endDate, categoryId, limit, offset });
    return jsonResponse({ data });
  } catch (err: any) {
    const status = err instanceof DomainError ? err.statusCode : 500;
    return jsonResponse({ error: err.message }, status);
  }
}

export async function POST(req: Request) {
  const auth = await resolveAuthContext(req);
  if (!auth.success) {
    return jsonResponse({ error: auth.error }, auth.statusCode);
  }

  try {
    const body = await req.json();
    const service = new TransactionDomainService(auth.context);
    const data = await service.create(body);
    return jsonResponse({ data }, 201);
  } catch (err: any) {
    const status = err instanceof DomainError ? err.statusCode : 400;
    return jsonResponse({ error: err.message, details: (err as any).details }, status);
  }
}
