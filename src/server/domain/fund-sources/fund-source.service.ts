import { AuthContext } from "@/server/auth/types";
import {
  IFundSourceService,
  FundSourceDTO,
  CreateFundSourceDTO,
  UpdateFundSourceDTO,
  BalanceSummaryDTO,
} from "./fund-source.types";
import { createFundSourceSchema, updateFundSourceSchema } from "./fund-source.schema";
import { NotFoundError, DatabaseOperationError, DomainError } from "@/server/errors/domain-error";

export function normalizeTypeCode(code: string): string {
  const normalized = code.trim().toLowerCase();
  if (normalized === "e-wallet") return "wallet";
  return normalized;
}

export class FundSourceDomainService implements IFundSourceService {
  constructor(private ctx: AuthContext) {}

  private buildAccountTypeMaps(accountTypes: any[]) {
    const typeById = new Map<string, any>();
    const typeByCode = new Map<string, any>();

    for (const at of accountTypes || []) {
      if (at?.id) typeById.set(at.id, at);
      if (at?.code) typeByCode.set(normalizeTypeCode(at.code), at);
    }

    return { typeById, typeByCode };
  }

  private mapRow(
    row: any,
    typeById: Map<string, any>,
    typeByCode: Map<string, any>
  ): FundSourceDTO {
    const accountType =
      (row.account_type_id ? typeById.get(row.account_type_id) : undefined) ??
      (row.type ? typeByCode.get(normalizeTypeCode(row.type)) : undefined);

    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      type: row.type ?? accountType?.code ?? "other",
      accountTypeId: row.account_type_id ?? accountType?.id ?? null,
      accountTypeName: accountType?.name ?? null,
      accountTypeIcon: accountType?.icon ?? null,
      accountTypeColor: accountType?.color ?? null,
      parentId: row.parent_id ?? null,
      targetAmount:
        row.target_amount !== null && row.target_amount !== undefined
          ? row.target_amount / 100
          : null,
      pocketKind: row.pocket_kind ?? null,
      balance: (row.balance || 0) / 100, // Cents to Rupiah
      accountNumber: row.account_number,
      accountHolderName: row.account_holder_name,
      cardExpiry: row.card_expiry,
      colorTheme: row.color_theme,
      isActive: row.is_active ?? true,
      createdAt: row.created_at,
    };
  }

  private async resolveAccountType(opts: {
    accountTypeId?: string | null;
    type?: string | null;
    parentRow?: any;
  }): Promise<any> {
    if (opts.accountTypeId) {
      const { data, error } = await this.ctx.supabase
        .from("account_types")
        .select("*")
        .eq("id", opts.accountTypeId)
        .eq("user_id", this.ctx.userId)
        .single();

      if (error || !data) {
        throw new NotFoundError("Tipe akun", opts.accountTypeId);
      }
      return data;
    }

    if (opts.type) {
      const normalized = normalizeTypeCode(opts.type);
      const { data, error } = await this.ctx.supabase
        .from("account_types")
        .select("*")
        .eq("user_id", this.ctx.userId)
        .eq("code", normalized)
        .single();

      if (error || !data) {
        throw new DomainError(
          `Tipe akun '${opts.type}' tidak ditemukan.`,
          400,
          "INVALID_ACCOUNT_TYPE"
        );
      }
      return data;
    }

    if (opts.parentRow) {
      return this.resolveAccountType({
        accountTypeId: opts.parentRow.account_type_id,
        type: opts.parentRow.type,
      });
    }

    throw new DomainError(
      "Tipe akun atau accountTypeId wajib diisi.",
      400,
      "INVALID_ACCOUNT_TYPE"
    );
  }

  private async listWithAccountTypes(activeOnly = false): Promise<{
    accounts: FundSourceDTO[];
    accountTypes: any[];
    typeById: Map<string, any>;
  }> {
    let query = this.ctx.supabase
      .from("fund_sources")
      .select("*")
      .eq("user_id", this.ctx.userId);

    if (activeOnly) {
      query = query.eq("is_active", true);
    }

    query = query.order("created_at", { ascending: true });

    const [fundsResult, typesResult] = await Promise.all([
      query,
      this.ctx.supabase
        .from("account_types")
        .select("*")
        .eq("user_id", this.ctx.userId)
        .order("sort_order", { ascending: true }),
    ]);

    if (fundsResult.error) {
      throw new DatabaseOperationError("list fund sources", fundsResult.error.message);
    }
    if (typesResult.error) {
      throw new DatabaseOperationError("list account types", typesResult.error.message);
    }

    const accountTypes = typesResult.data || [];
    const { typeById, typeByCode } = this.buildAccountTypeMaps(accountTypes);

    const mapped = (fundsResult.data || []).map((f: any) =>
      this.mapRow(f, typeById, typeByCode)
    );

    const pocketsByParent = new Map<string, FundSourceDTO[]>();
    for (const item of mapped) {
      if (item.parentId) {
        const list = pocketsByParent.get(item.parentId) || [];
        list.push(item);
        pocketsByParent.set(item.parentId, list);
      }
    }

    for (const item of mapped) {
      if (!item.parentId) {
        const pockets = pocketsByParent.get(item.id) || [];
        const pocketsBalance = pockets.reduce((sum, p) => sum + p.balance, 0);
        item.pockets = pockets;
        item.pocketsBalance = pocketsBalance;
        item.totalBalance = item.balance + pocketsBalance;
      }
    }

    return { accounts: mapped, accountTypes, typeById };
  }

  /**
   * Lists all fund sources for authenticated user via Direct Supabase SDK
   */
  async list(activeOnly = false): Promise<FundSourceDTO[]> {
    const { accounts } = await this.listWithAccountTypes(activeOnly);
    return accounts;
  }

  /**
   * Retrieves single fund source by ID
   */
  async getById(id: string): Promise<FundSourceDTO> {
    const { data, error } = await this.ctx.supabase
      .from("fund_sources")
      .select("*")
      .eq("id", id)
      .eq("user_id", this.ctx.userId)
      .single();

    if (error || !data) {
      throw new NotFoundError("Akun sumber dana", id);
    }

    const { data: accountTypes, error: typesErr } = await this.ctx.supabase
      .from("account_types")
      .select("*")
      .eq("user_id", this.ctx.userId);

    if (typesErr) {
      throw new DatabaseOperationError("list account types", typesErr.message);
    }

    const { typeById, typeByCode } = this.buildAccountTypeMaps(accountTypes || []);
    const dto = this.mapRow(data, typeById, typeByCode);

    if (!data.parent_id) {
      const { data: childRows, error: childErr } = await this.ctx.supabase
        .from("fund_sources")
        .select("*")
        .eq("parent_id", id)
        .eq("user_id", this.ctx.userId);

      if (childErr) {
        throw new DatabaseOperationError("list pockets", childErr.message);
      }

      const pockets = (childRows || []).map((child: any) =>
        this.mapRow(child, typeById, typeByCode)
      );
      const pocketsBalance = pockets.reduce((sum: number, p: FundSourceDTO) => sum + p.balance, 0);
      dto.pockets = pockets;
      dto.pocketsBalance = pocketsBalance;
      dto.totalBalance = dto.balance + pocketsBalance;
    }

    return dto;
  }

  /**
   * Creates a new fund source with initial balance converted to cents
   */
  async create(payload: CreateFundSourceDTO): Promise<FundSourceDTO> {
    const validated = createFundSourceSchema.parse(payload);

    let parentRow: any = null;
    if (validated.parentId) {
      const { data: parent, error: parentErr } = await this.ctx.supabase
        .from("fund_sources")
        .select("*")
        .eq("id", validated.parentId)
        .eq("user_id", this.ctx.userId)
        .single();

      if (parentErr || !parent) {
        throw new NotFoundError("Rekening induk", validated.parentId);
      }

      if (parent.parent_id !== null && parent.parent_id !== undefined) {
        throw new DomainError(
          "Kantong tidak dapat memiliki sub-kantong",
          400,
          "INVALID_POCKET_HIERARCHY"
        );
      }
      parentRow = parent;
    }

    const resolvedType = await this.resolveAccountType({
      accountTypeId: validated.accountTypeId,
      type: validated.type,
      parentRow,
    });

    const balanceInCents = Math.round(validated.balance * 100);
    const targetAmountInCents =
      validated.targetAmount !== null && validated.targetAmount !== undefined
        ? Math.round(validated.targetAmount * 100)
        : null;

    const { data, error } = await this.ctx.supabase
      .from("fund_sources")
      .insert([
        {
          user_id: this.ctx.userId,
          name: validated.name,
          account_type_id: resolvedType.id,
          type: resolvedType.code,
          parent_id: validated.parentId ?? null,
          target_amount: targetAmountInCents,
          pocket_kind: validated.pocketKind ?? null,
          balance: balanceInCents,
          account_number: validated.accountNumber || null,
          account_holder_name: validated.accountHolderName || null,
          card_expiry: validated.cardExpiry || null,
          color_theme: validated.colorTheme || "lime",
          is_active: validated.isActive ?? true,
        },
      ])
      .select()
      .single();

    if (error || !data) {
      throw new DatabaseOperationError("create fund source", error?.message || "Gagal membuat akun");
    }

    const { typeById, typeByCode } = this.buildAccountTypeMaps([resolvedType]);
    const dto = this.mapRow(data, typeById, typeByCode);

    if (!dto.parentId) {
      dto.pockets = [];
      dto.pocketsBalance = 0;
      dto.totalBalance = dto.balance;
    }

    return dto;
  }

  /**
   * Updates fund source metadata
   */
  async update(id: string, payload: UpdateFundSourceDTO): Promise<FundSourceDTO> {
    const validated = updateFundSourceSchema.parse(payload);
    const existing = await this.getById(id);

    if (validated.parentId !== undefined && validated.parentId !== null) {
      if (validated.parentId === id) {
        throw new DomainError(
          "Rekening tidak dapat menjadi induk bagi dirinya sendiri",
          400,
          "INVALID_POCKET_HIERARCHY"
        );
      }

      const { count: childCount, error: childErr } = await this.ctx.supabase
        .from("fund_sources")
        .select("id", { count: "exact", head: true })
        .eq("parent_id", id)
        .eq("user_id", this.ctx.userId);

      if (childErr) {
        throw new DatabaseOperationError("check child pockets", childErr.message);
      }

      if (childCount && childCount > 0) {
        throw new DomainError(
          "Rekening yang sudah memiliki kantong tidak dapat dijadikan kantong",
          400,
          "INVALID_POCKET_HIERARCHY"
        );
      }

      const { data: parentRow, error: parentErr } = await this.ctx.supabase
        .from("fund_sources")
        .select("*")
        .eq("id", validated.parentId)
        .eq("user_id", this.ctx.userId)
        .single();

      if (parentErr || !parentRow) {
        throw new NotFoundError("Rekening induk", validated.parentId);
      }

      if (parentRow.parent_id !== null && parentRow.parent_id !== undefined) {
        throw new DomainError(
          "Kantong tidak dapat memiliki sub-kantong",
          400,
          "INVALID_POCKET_HIERARCHY"
        );
      }
    }

    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (validated.name !== undefined) updates.name = validated.name;

    let resolvedType: any = null;
    if (validated.accountTypeId !== undefined || validated.type !== undefined) {
      resolvedType = await this.resolveAccountType({
        accountTypeId: validated.accountTypeId,
        type: validated.type,
      });
      updates.account_type_id = resolvedType.id;
      updates.type = resolvedType.code;
    }

    if (validated.parentId !== undefined) updates.parent_id = validated.parentId;
    if (validated.targetAmount !== undefined) {
      updates.target_amount =
        validated.targetAmount === null ? null : Math.round(validated.targetAmount * 100);
    }
    if (validated.pocketKind !== undefined) updates.pocket_kind = validated.pocketKind;
    if (validated.accountNumber !== undefined) updates.account_number = validated.accountNumber;
    if (validated.accountHolderName !== undefined) updates.account_holder_name = validated.accountHolderName;
    if (validated.cardExpiry !== undefined) updates.card_expiry = validated.cardExpiry;
    if (validated.colorTheme !== undefined) updates.color_theme = validated.colorTheme;
    if (validated.isActive !== undefined) updates.is_active = validated.isActive;

    const { data, error } = await this.ctx.supabase
      .from("fund_sources")
      .update(updates)
      .eq("id", id)
      .eq("user_id", this.ctx.userId)
      .select()
      .single();

    if (error || !data) {
      throw new DatabaseOperationError("update fund source", error?.message || "Gagal memperbarui akun");
    }

    const typeRows = resolvedType
      ? [resolvedType]
      : existing.accountTypeId
        ? [
            {
              id: existing.accountTypeId,
              code: existing.type,
              name: existing.accountTypeName,
              icon: existing.accountTypeIcon,
              color: existing.accountTypeColor,
            },
          ]
        : [];
    const { typeById, typeByCode } = this.buildAccountTypeMaps(typeRows);

    const updatedDto = this.mapRow(data, typeById, typeByCode);
    if (!updatedDto.parentId && existing.pockets) {
      updatedDto.pockets = existing.pockets;
      updatedDto.pocketsBalance = existing.pocketsBalance ?? 0;
      updatedDto.totalBalance = updatedDto.balance + (existing.pocketsBalance ?? 0);
    }

    return updatedDto;
  }

  /**
   * Deletes a fund source (ensuring no child pockets or existing transactions reference it)
   */
  async delete(id: string): Promise<void> {
    await this.getById(id);

    const { count: pocketCount, error: pocketErr } = await this.ctx.supabase
      .from("fund_sources")
      .select("id", { count: "exact", head: true })
      .eq("parent_id", id)
      .eq("user_id", this.ctx.userId);

    if (pocketErr) {
      throw new DatabaseOperationError("check fund source pockets", pocketErr.message);
    }

    if (pocketCount && pocketCount > 0) {
      throw new DomainError(
        "Rekening induk masih memiliki kantong aktif",
        400,
        "PARENT_HAS_POCKETS"
      );
    }

    // Integrity check: prevent deletion if transactions exist
    const { count, error: countErr } = await this.ctx.supabase
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .or(`source_fund_id.eq.${id},destination_fund_id.eq.${id}`);

    if (countErr) {
      throw new DatabaseOperationError("check fund source references", countErr.message);
    }

    if (count && count > 0) {
      throw new DomainError(
        `Akun tidak dapat dihapus karena masih terhubung dengan ${count} riwayat transaksi. Nonaktifkan akun sebagai alternatif.`,
        400,
        "ACCOUNT_HAS_TRANSACTIONS"
      );
    }

    const { error } = await this.ctx.supabase
      .from("fund_sources")
      .delete()
      .eq("id", id)
      .eq("user_id", this.ctx.userId);

    if (error) {
      throw new DatabaseOperationError("delete fund source", error.message);
    }
  }

  /**
   * Aggregates total balance and categorization summary across all accounts
   */
  async getBalanceSummary(): Promise<BalanceSummaryDTO> {
    const { accounts, accountTypes, typeById } = await this.listWithAccountTypes(true);

    const byType: Record<string, number> = {};
    for (const at of accountTypes) {
      if (at?.code) {
        byType[at.code] = 0;
      }
    }

    let totalBalance = 0;
    for (const acc of accounts) {
      totalBalance += acc.balance;
      const matchedType = acc.accountTypeId ? typeById.get(acc.accountTypeId) : undefined;
      let code: string;
      if (matchedType?.code) {
        code = matchedType.code;
      } else if (acc.type) {
        const normalized = normalizeTypeCode(acc.type);
        code = byType[normalized] !== undefined ? normalized : acc.type;
      } else {
        code = "other";
      }

      byType[code] = (byType[code] || 0) + acc.balance;
    }

    return {
      totalBalance,
      accountCount: accounts.length,
      byType,
      accounts,
    };
  }
}
