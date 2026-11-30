import { z } from "zod";

export function slugifyAccountTypeCode(input: string): string {
  const slug = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return slug || "custom";
}

export const createAccountTypeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama tipe akun wajib diisi.")
    .max(50, "Nama tipe akun maksimal 50 karakter."),
  code: z.string().trim().min(1).max(50).optional(),
  icon: z
    .string()
    .trim()
    .min(1)
    .nullable()
    .optional()
    .transform((v) => v ?? "wallet"),
  color: z
    .string()
    .trim()
    .min(1)
    .nullable()
    .optional()
    .transform((v) => v ?? "#65a30d"),
  sortOrder: z.number().int().optional().default(0),
});

export const updateAccountTypeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama tipe akun tidak boleh kosong.")
    .max(50, "Nama tipe akun maksimal 50 karakter.")
    .optional(),
  icon: z.string().trim().min(1).nullable().optional(),
  color: z.string().trim().min(1).nullable().optional(),
  sortOrder: z.number().int().optional(),
});
