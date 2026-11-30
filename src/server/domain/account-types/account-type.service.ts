import { AuthContext } from "@/server/auth/types";
import {
  AccountTypeDTO,
  CreateAccountTypeDTO,
  IAccountTypeService,
  UpdateAccountTypeDTO,
} from "./account-type.types";
import {
  createAccountTypeSchema,
  slugifyAccountTypeCode,
  updateAccountTypeSchema,
} from "./account-type.schema";
import {
  DatabaseOperationError,
  DomainError,
  NotFoundError,
} from "@/server/errors/domain-error";

export class AccountTypeDomainService implements IAccountTypeService {
  constructor(private ctx: AuthContext) {}

  private mapRow(row: any): AccountTypeDTO {
    return {
      id: row.id,
      userId: row.user_id,
      code: row.code,
      name: row.name,
      icon: row.icon ?? null,
      color: row.color ?? null,
      isDefault: row.is_default ?? false,
      sortOrder: row.sort_order ?? 0,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  /**
   * Lists all account types for the authenticated user ordered by sort_order, name
   */
  async list(): Promise<AccountTypeDTO[]> {
    const { data, error } = await this.ctx.supabase
      .from("account_types")
      .select("*")
      .eq("user_id", this.ctx.userId)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });

    if (error) {
      throw new DatabaseOperationError("list account types", error.message);
    }

    return (data || []).map((row: any) => this.mapRow(row));
  }

  /**
   * Retrieves a single account type by ID
   */
  async getById(id: string): Promise<AccountTypeDTO> {
    const { data, error } = await this.ctx.supabase
      .from("account_types")
      .select("*")
      .eq("id", id)
      .eq("user_id", this.ctx.userId)
      .single();

    if (error || !data) {
      throw new NotFoundError("Tipe akun", id);
    }

    return this.mapRow(data);
  }

  /**
   * Creates a new custom account type for the authenticated user
   */
  async create(payload: CreateAccountTypeDTO): Promise<AccountTypeDTO> {
    const validated = createAccountTypeSchema.parse(payload);
    const code = slugifyAccountTypeCode(validated.code || validated.name);

    const { data, error } = await this.ctx.supabase
      .from("account_types")
      .insert([
        {
          user_id: this.ctx.userId,
          code,
          name: validated.name,
          icon: validated.icon,
          color: validated.color,
          is_default: false,
          sort_order: validated.sortOrder,
        },
      ])
      .select()
      .single();

    if (error?.code === "23505") {
      throw new DomainError(
        "Tipe akun dengan nama atau kode tersebut sudah ada",
        409,
        "ACCOUNT_TYPE_ALREADY_EXISTS"
      );
    }

    if (error || !data) {
      throw new DatabaseOperationError(
        "create account type",
        error?.message || "Gagal membuat tipe akun"
      );
    }

    return this.mapRow(data);
  }

  /**
   * Updates an existing account type (code and isDefault remain immutable)
   */
  async update(id: string, payload: UpdateAccountTypeDTO): Promise<AccountTypeDTO> {
    const validated = updateAccountTypeSchema.parse(payload);
    await this.getById(id);

    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (validated.name !== undefined) updates.name = validated.name;
    if (validated.icon !== undefined) updates.icon = validated.icon;
    if (validated.color !== undefined) updates.color = validated.color;
    if (validated.sortOrder !== undefined) updates.sort_order = validated.sortOrder;

    const { data, error } = await this.ctx.supabase
      .from("account_types")
      .update(updates)
      .eq("id", id)
      .eq("user_id", this.ctx.userId)
      .select()
      .single();

    if (error?.code === "23505") {
      throw new DomainError(
        "Tipe akun dengan nama tersebut sudah ada",
        409,
        "ACCOUNT_TYPE_ALREADY_EXISTS"
      );
    }

    if (error || !data) {
      throw new DatabaseOperationError(
        "update account type",
        error?.message || "Gagal memperbarui tipe akun"
      );
    }

    return this.mapRow(data);
  }

  /**
   * Deletes a custom account type if not default and not referenced by fund_sources
   */
  async delete(id: string): Promise<void> {
    const existing = await this.getById(id);

    if (existing.isDefault === true) {
      throw new DomainError(
        "Tipe akun bawaan tidak dapat dihapus",
        400,
        "DEFAULT_ACCOUNT_TYPE_PROTECTED"
      );
    }

    const { count, error: countErr } = await this.ctx.supabase
      .from("fund_sources")
      .select("id", { count: "exact", head: true })
      .eq("account_type_id", id)
      .eq("user_id", this.ctx.userId);

    if (countErr) {
      throw new DatabaseOperationError("check account type references", countErr.message);
    }

    if (count && count > 0) {
      throw new DomainError(
        "Tipe akun sedang digunakan oleh rekening",
        400,
        "ACCOUNT_TYPE_IN_USE"
      );
    }

    const { error } = await this.ctx.supabase
      .from("account_types")
      .delete()
      .eq("id", id)
      .eq("user_id", this.ctx.userId);

    if (error) {
      throw new DatabaseOperationError("delete account type", error.message);
    }
  }
}
