import { z } from "zod";

export const createFundSourceSchema = z
  .object({
    name: z.string().min(1, "Nama akun/rekening wajib diisi."),
    accountTypeId: z.string().uuid("accountTypeId harus berupa UUID valid.").optional(),
    type: z.string().min(1, "Tipe akun tidak boleh kosong.").optional(),
    parentId: z.string().uuid("parentId harus berupa UUID valid.").nullable().optional(),
    targetAmount: z.number().nonnegative("Target dana tidak boleh negatif.").nullable().optional(),
    pocketKind: z.string().nullable().optional(),
    balance: z.number().nonnegative("Saldo awal tidak boleh negatif.").default(0),
    accountNumber: z.string().nullable().optional(),
    accountHolderName: z.string().nullable().optional(),
    cardExpiry: z.string().nullable().optional(),
    colorTheme: z.string().optional().default("lime"),
    isActive: z.boolean().optional().default(true),
  })
  .superRefine((data, ctx) => {
    if (!data.accountTypeId && !data.type && !data.parentId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Tipe akun atau accountTypeId wajib diisi.",
        path: ["accountTypeId"],
      });
    }
  });

export const updateFundSourceSchema = z.object({
  name: z.string().min(1).optional(),
  accountTypeId: z.string().uuid("accountTypeId harus berupa UUID valid.").optional(),
  type: z.string().min(1, "Tipe akun tidak boleh kosong.").optional(),
  parentId: z.string().uuid("parentId harus berupa UUID valid.").nullable().optional(),
  targetAmount: z.number().nonnegative("Target dana tidak boleh negatif.").nullable().optional(),
  pocketKind: z.string().nullable().optional(),
  accountNumber: z.string().nullable().optional(),
  accountHolderName: z.string().nullable().optional(),
  cardExpiry: z.string().nullable().optional(),
  colorTheme: z.string().optional(),
  isActive: z.boolean().optional(),
});
