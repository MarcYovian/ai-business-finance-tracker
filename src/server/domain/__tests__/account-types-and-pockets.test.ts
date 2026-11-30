import { describe, it, expect, vi, beforeEach } from "vitest";
import { AuthContext } from "@/server/auth/types";
import { AccountTypeDomainService } from "../account-types/account-type.service";
import { slugifyAccountTypeCode } from "../account-types/account-type.schema";
import { FundSourceDomainService } from "../fund-sources/fund-source.service";
import { DomainError, NotFoundError } from "@/server/errors/domain-error";
import * as authResolver from "@/server/auth/resolver";
import {
  GET as listAccountTypesRoute,
  POST as createAccountTypeRoute,
} from "@/app/api/v1/account-types/route";
import {
  GET as getAccountTypeRoute,
  PATCH as patchAccountTypeRoute,
  PUT as putAccountTypeRoute,
  DELETE as deleteAccountTypeRoute,
} from "@/app/api/v1/account-types/[id]/route";

describe("Account Types & Multi-Pocket Fund Sources", () => {
  let mockSupabase: any;
  let mockAuthContext: AuthContext;

  const userId = "user-uuid-1234";
  const bankTypeId = "11111111-1111-4111-8111-111111111111";
  const customTypeId = "22222222-2222-4222-8222-222222222222";
  const parentFundId = "33333333-3333-4333-8333-333333333333";
  const pocketFundId = "44444444-4444-4444-8444-444444444444";

  beforeEach(() => {
    mockSupabase = {
      from: vi.fn(),
      rpc: vi.fn(),
      auth: { getUser: vi.fn() },
    };

    mockAuthContext = {
      userId,
      authMethod: "api_key",
      scopes: ["*"],
      supabase: mockSupabase,
    };

    vi.restoreAllMocks();
  });

  describe("slugifyAccountTypeCode", () => {
    it("should slugify names and fallback to custom when empty", () => {
      expect(slugifyAccountTypeCode("Rekening Saham & Obligasi!")).toBe("rekening_saham_obligasi");
      expect(slugifyAccountTypeCode("  E-Wallet Bisnis  ")).toBe("e_wallet_bisnis");
      expect(slugifyAccountTypeCode("!!!")).toBe("custom");
    });
  });

  describe("AccountTypeDomainService", () => {
    it("should list account types ordered by sort_order and name", async () => {
      const qb: any = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
      };
      qb.order.mockReturnValueOnce(qb).mockResolvedValueOnce({
        data: [
          {
            id: bankTypeId,
            user_id: userId,
            code: "bank",
            name: "Bank",
            icon: "landmark",
            color: "#529E42",
            is_default: true,
            sort_order: 1,
            created_at: "2026-12-01T00:00:00Z",
            updated_at: "2026-12-01T00:00:00Z",
          },
        ],
        error: null,
      });
      mockSupabase.from.mockReturnValue(qb);

      const service = new AccountTypeDomainService(mockAuthContext);
      const res = await service.list();

      expect(res).toHaveLength(1);
      expect(res[0]).toMatchObject({
        id: bankTypeId,
        code: "bank",
        name: "Bank",
        isDefault: true,
        sortOrder: 1,
      });
    });

    it("should getById or throw NotFoundError when missing", async () => {
      const qb = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: { message: "Not found" } }),
      };
      mockSupabase.from.mockReturnValue(qb);

      const service = new AccountTypeDomainService(mockAuthContext);
      await expect(service.getById(customTypeId)).rejects.toThrow(NotFoundError);
    });

    it("should create account type with auto-slugified code and explicit code", async () => {
      const createQb = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            id: customTypeId,
            user_id: userId,
            code: "kripto_aset",
            name: "Kripto & Aset",
            icon: "wallet",
            color: "#65a30d",
            is_default: false,
            sort_order: 0,
            created_at: "2026-12-01T00:00:00Z",
            updated_at: "2026-12-01T00:00:00Z",
          },
          error: null,
        }),
      };
      mockSupabase.from.mockReturnValue(createQb);

      const service = new AccountTypeDomainService(mockAuthContext);
      const created = await service.create({ name: "Kripto & Aset" });

      expect(created.code).toBe("kripto_aset");
      expect(created.isDefault).toBe(false);
      expect(createQb.insert).toHaveBeenCalledWith([
        expect.objectContaining({
          user_id: userId,
          code: "kripto_aset",
          name: "Kripto & Aset",
          icon: "wallet",
          color: "#65a30d",
          is_default: false,
          sort_order: 0,
        }),
      ]);

      // Explicit code
      createQb.single.mockResolvedValueOnce({
        data: {
          id: customTypeId,
          user_id: userId,
          code: "my_crypto",
          name: "Kripto",
          icon: "coins",
          color: "#000000",
          is_default: false,
          sort_order: 6,
          created_at: "2026-12-01T00:00:00Z",
          updated_at: "2026-12-01T00:00:00Z",
        },
        error: null,
      });

      const createdExplicit = await service.create({
        name: "Kripto",
        code: "My-Crypto",
        icon: "coins",
        color: "#000000",
        sortOrder: 6,
      });
      expect(createdExplicit.code).toBe("my_crypto");
    });

    it("should throw 409 ACCOUNT_TYPE_ALREADY_EXISTS on duplicate create", async () => {
      const createQb = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { code: "23505", message: "duplicate key value" },
        }),
      };
      mockSupabase.from.mockReturnValue(createQb);

      const service = new AccountTypeDomainService(mockAuthContext);
      await expect(service.create({ name: "Bank" })).rejects.toMatchObject({
        statusCode: 409,
        code: "ACCOUNT_TYPE_ALREADY_EXISTS",
      });
    });

    it("should update account type while keeping code and isDefault immutable", async () => {
      const getQb = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            id: customTypeId,
            user_id: userId,
            code: "kripto",
            name: "Kripto",
            icon: "wallet",
            color: "#65a30d",
            is_default: false,
            sort_order: 6,
            created_at: "2026-12-01T00:00:00Z",
            updated_at: "2026-12-01T00:00:00Z",
          },
          error: null,
        }),
      };
      const updateQb = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            id: customTypeId,
            user_id: userId,
            code: "kripto",
            name: "Kripto Updated",
            icon: "bitcoin",
            color: "#f59e0b",
            is_default: false,
            sort_order: 7,
            created_at: "2026-12-01T00:00:00Z",
            updated_at: "2026-12-01T01:00:00Z",
          },
          error: null,
        }),
      };

      mockSupabase.from.mockReturnValueOnce(getQb).mockReturnValueOnce(updateQb);

      const service = new AccountTypeDomainService(mockAuthContext);
      const updated = await service.update(customTypeId, {
        name: "Kripto Updated",
        icon: "bitcoin",
        color: "#f59e0b",
        sortOrder: 7,
        ...( { code: "hacked", isDefault: true } as any ),
      });

      expect(updated.code).toBe("kripto");
      expect(updated.isDefault).toBe(false);
      expect(updated.name).toBe("Kripto Updated");
      const updatePayload = updateQb.update.mock.calls[0][0];
      expect(updatePayload.code).toBeUndefined();
      expect(updatePayload.is_default).toBeUndefined();
    });

    it("should reject deleting default account type with DEFAULT_ACCOUNT_TYPE_PROTECTED", async () => {
      const getQb = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            id: bankTypeId,
            user_id: userId,
            code: "bank",
            name: "Bank",
            is_default: true,
            sort_order: 1,
          },
          error: null,
        }),
      };
      mockSupabase.from.mockReturnValueOnce(getQb);

      const service = new AccountTypeDomainService(mockAuthContext);
      await expect(service.delete(bankTypeId)).rejects.toMatchObject({
        statusCode: 400,
        code: "DEFAULT_ACCOUNT_TYPE_PROTECTED",
      });
    });

    it("should reject deleting custom account type in use by fund_sources", async () => {
      const getQb = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            id: customTypeId,
            user_id: userId,
            code: "kripto",
            name: "Kripto",
            is_default: false,
            sort_order: 6,
          },
          error: null,
        }),
      };
      const countQb: any = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
      };
      countQb.eq.mockReturnValueOnce(countQb).mockResolvedValueOnce({ count: 2, error: null });

      mockSupabase.from.mockReturnValueOnce(getQb).mockReturnValueOnce(countQb);

      const service = new AccountTypeDomainService(mockAuthContext);
      await expect(service.delete(customTypeId)).rejects.toMatchObject({
        statusCode: 400,
        code: "ACCOUNT_TYPE_IN_USE",
      });
    });

    it("should delete unused custom account type", async () => {
      const getQb = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            id: customTypeId,
            user_id: userId,
            code: "kripto",
            name: "Kripto",
            is_default: false,
            sort_order: 6,
          },
          error: null,
        }),
      };
      const countQb: any = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
      };
      countQb.eq.mockReturnValueOnce(countQb).mockResolvedValueOnce({ count: 0, error: null });
      const deleteQb: any = {
        delete: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
      };
      deleteQb.eq.mockReturnValueOnce(deleteQb).mockResolvedValueOnce({ error: null });

      mockSupabase.from
        .mockReturnValueOnce(getQb)
        .mockReturnValueOnce(countQb)
        .mockReturnValueOnce(deleteQb);

      const service = new AccountTypeDomainService(mockAuthContext);
      await expect(service.delete(customTypeId)).resolves.toBeUndefined();
    });
  });

  describe("REST API Routes /api/v1/account-types", () => {
    beforeEach(() => {
      vi.spyOn(authResolver, "resolveAuthContext").mockResolvedValue({
        success: true,
        context: mockAuthContext,
      });
    });

    it("GET and POST /api/v1/account-types", async () => {
      const listQb: any = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
      };
      listQb.order.mockReturnValueOnce(listQb).mockResolvedValueOnce({
        data: [{ id: bankTypeId, user_id: userId, code: "bank", name: "Bank", is_default: true, sort_order: 1 }],
        error: null,
      });
      mockSupabase.from.mockReturnValueOnce(listQb);

      const getRes = await listAccountTypesRoute(new Request("http://localhost/api/v1/account-types"));
      expect(getRes.status).toBe(200);
      const getJson = await getRes.json();
      expect(getJson.data).toHaveLength(1);

      const createQb = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: customTypeId, user_id: userId, code: "emas", name: "Emas", is_default: false, sort_order: 0 },
          error: null,
        }),
      };
      mockSupabase.from.mockReturnValueOnce(createQb);

      const postRes = await createAccountTypeRoute(
        new Request("http://localhost/api/v1/account-types", {
          method: "POST",
          body: JSON.stringify({ name: "Emas" }),
        })
      );
      expect(postRes.status).toBe(201);
      const postJson = await postRes.json();
      expect(postJson.data.code).toBe("emas");
    });

    it("GET, PATCH, PUT, DELETE /api/v1/account-types/[id]", async () => {
      const singleRow = {
        id: customTypeId,
        user_id: userId,
        code: "emas",
        name: "Emas",
        is_default: false,
        sort_order: 0,
      };
      const getQb = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: singleRow, error: null }),
      };

      // GET
      mockSupabase.from.mockReturnValueOnce(getQb);
      const getRes = await getAccountTypeRoute(
        new Request(`http://localhost/api/v1/account-types/${customTypeId}`),
        { params: Promise.resolve({ id: customTypeId }) }
      );
      expect(getRes.status).toBe(200);

      // PATCH & PUT
      const updateQb = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: { ...singleRow, name: "Emas Batangan" }, error: null }),
      };
      mockSupabase.from.mockReturnValueOnce(getQb).mockReturnValueOnce(updateQb);
      const patchRes = await patchAccountTypeRoute(
        new Request(`http://localhost/api/v1/account-types/${customTypeId}`, {
          method: "PATCH",
          body: JSON.stringify({ name: "Emas Batangan" }),
        }),
        { params: Promise.resolve({ id: customTypeId }) }
      );
      expect(patchRes.status).toBe(200);

      mockSupabase.from.mockReturnValueOnce(getQb).mockReturnValueOnce(updateQb);
      const putRes = await putAccountTypeRoute(
        new Request(`http://localhost/api/v1/account-types/${customTypeId}`, {
          method: "PUT",
          body: JSON.stringify({ name: "Emas Batangan" }),
        }),
        { params: Promise.resolve({ id: customTypeId }) }
      );
      expect(putRes.status).toBe(200);

      // DELETE
      const countQb: any = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
      };
      countQb.eq.mockReturnValueOnce(countQb).mockResolvedValueOnce({ count: 0, error: null });
      const deleteQb: any = {
        delete: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
      };
      deleteQb.eq.mockReturnValueOnce(deleteQb).mockResolvedValueOnce({ error: null });

      mockSupabase.from
        .mockReturnValueOnce(getQb)
        .mockReturnValueOnce(countQb)
        .mockReturnValueOnce(deleteQb);
      const delRes = await deleteAccountTypeRoute(
        new Request(`http://localhost/api/v1/account-types/${customTypeId}`, { method: "DELETE" }),
        { params: Promise.resolve({ id: customTypeId }) }
      );
      expect(delRes.status).toBe(200);
    });
  });

  describe("FundSourceDomainService Multi-Pocket & Custom Account Types", () => {
    it("should list parents with pockets, pocketsBalance, totalBalance and compute getBalanceSummary without double-counting", async () => {
      const fundRows = [
        {
          id: parentFundId,
          user_id: userId,
          name: "Bank Jago",
          type: "bank",
          account_type_id: bankTypeId,
          parent_id: null,
          balance: 200000000, // 2,000,000
          is_active: true,
          created_at: "2026-12-01T00:00:00Z",
        },
        {
          id: pocketFundId,
          user_id: userId,
          name: "Kantong Dana Darurat",
          type: "bank",
          account_type_id: bankTypeId,
          parent_id: parentFundId,
          target_amount: 1000000000, // 10,000,000
          pocket_kind: "emergency",
          balance: 150000000, // 1,500,000
          is_active: true,
          created_at: "2026-12-01T00:01:00Z",
        },
      ];

      const accountTypeRows = [
        { id: bankTypeId, user_id: userId, code: "bank", name: "Bank", icon: "landmark", color: "#529E42" },
        { id: customTypeId, user_id: userId, code: "kripto", name: "Kripto", icon: "coins", color: "#f59e0b" },
      ];

      const fundQb = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: fundRows, error: null }),
      };
      const typeQb = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: accountTypeRows, error: null }),
      };

      mockSupabase.from.mockImplementation((table: string) =>
        table === "account_types" ? typeQb : fundQb
      );

      const service = new FundSourceDomainService(mockAuthContext);
      const list = await service.list(true);

      const parent = list.find((a) => a.id === parentFundId)!;
      expect(parent.pockets).toHaveLength(1);
      expect(parent.pocketsBalance).toBe(1500000);
      expect(parent.totalBalance).toBe(3500000);
      expect(parent.accountTypeName).toBe("Bank");

      const pocket = list.find((a) => a.id === pocketFundId)!;
      expect(pocket.targetAmount).toBe(10000000);
      expect(pocket.pocketKind).toBe("emergency");

      const summary = await service.getBalanceSummary();
      // Should be 2,000,000 + 1,500,000 = 3,500,000 (not double-counting parent.totalBalance)
      expect(summary.totalBalance).toBe(3500000);
      expect(summary.byType.bank).toBe(3500000);
      expect(summary.byType.kripto).toBe(0);
    });

    it("should inherit accountTypeId from parent on pocket create and reject 3rd-level pocket", async () => {
      const service = new FundSourceDomainService(mockAuthContext);

      // 1. Inherit accountTypeId from parent
      const parentQb = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            id: parentFundId,
            user_id: userId,
            account_type_id: bankTypeId,
            type: "bank",
            parent_id: null,
          },
          error: null,
        }),
      };
      const typeQb = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: bankTypeId, user_id: userId, code: "bank", name: "Bank", icon: "landmark", color: "#529E42" },
          error: null,
        }),
      };
      const insertQb = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            id: pocketFundId,
            user_id: userId,
            name: "Kantong Liburan",
            account_type_id: bankTypeId,
            type: "bank",
            parent_id: parentFundId,
            target_amount: 500000000,
            pocket_kind: "saving",
            balance: 10000000,
            is_active: true,
            created_at: "2026-12-01T00:00:00Z",
          },
          error: null,
        }),
      };

      mockSupabase.from
        .mockReturnValueOnce(parentQb)
        .mockReturnValueOnce(typeQb)
        .mockReturnValueOnce(insertQb);

      const created = await service.create({
        name: "Kantong Liburan",
        parentId: parentFundId,
        targetAmount: 5000000,
        pocketKind: "saving",
        balance: 100000,
      });

      expect(created.accountTypeId).toBe(bankTypeId);
      expect(created.parentId).toBe(parentFundId);
      expect(created.targetAmount).toBe(5000000);

      // 2. Reject 3rd-level pocket
      const pocketParentQb = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            id: pocketFundId,
            user_id: userId,
            parent_id: parentFundId,
          },
          error: null,
        }),
      };
      mockSupabase.from.mockReturnValueOnce(pocketParentQb);

      await expect(
        service.create({
          name: "Sub Kantong",
          parentId: pocketFundId,
        })
      ).rejects.toMatchObject({
        statusCode: 400,
        code: "INVALID_POCKET_HIERARCHY",
      });
    });

    it("should reject self-parent, parent-with-pockets, and nested parent on update", async () => {
      const service = new FundSourceDomainService(mockAuthContext);

      const mockGetById = () => {
        const getQb = {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({
            data: { id: parentFundId, user_id: userId, name: "Bank Jago", balance: 0 },
            error: null,
          }),
        };
        const typesQb = {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockResolvedValue({ data: [], error: null }),
        };
        const childQb: any = {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
        };
        childQb.eq.mockReturnValueOnce(childQb).mockResolvedValueOnce({ data: [], error: null });
        mockSupabase.from
          .mockReturnValueOnce(getQb)
          .mockReturnValueOnce(typesQb)
          .mockReturnValueOnce(childQb);
      };

      // Self-parent
      mockGetById();
      await expect(service.update(parentFundId, { parentId: parentFundId })).rejects.toMatchObject({
        code: "INVALID_POCKET_HIERARCHY",
      });

      // Parent-with-pockets cannot become a pocket
      mockGetById();
      const childCountQb: any = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
      };
      childCountQb.eq.mockReturnValueOnce(childCountQb).mockResolvedValueOnce({ count: 1, error: null });
      mockSupabase.from.mockReturnValueOnce(childCountQb);

      await expect(service.update(parentFundId, { parentId: pocketFundId })).rejects.toMatchObject({
        code: "INVALID_POCKET_HIERARCHY",
      });

      // Nested parent (target parent already has parent_id)
      mockGetById();
      const zeroCountQb: any = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
      };
      zeroCountQb.eq.mockReturnValueOnce(zeroCountQb).mockResolvedValueOnce({ count: 0, error: null });
      const nestedParentQb = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: pocketFundId, user_id: userId, parent_id: "99999999-9999-4999-8999-999999999999" },
          error: null,
        }),
      };
      mockSupabase.from.mockReturnValueOnce(zeroCountQb).mockReturnValueOnce(nestedParentQb);

      await expect(service.update(parentFundId, { parentId: pocketFundId })).rejects.toMatchObject({
        code: "INVALID_POCKET_HIERARCHY",
      });
    });

    it("should reject delete when parent still has active pockets (PARENT_HAS_POCKETS)", async () => {
      const getQb = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: parentFundId, user_id: userId, name: "Bank Jago", balance: 0 },
          error: null,
        }),
      };
      const typesQb = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockResolvedValue({ data: [], error: null }),
      };
      const childQb: any = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
      };
      childQb.eq.mockReturnValueOnce(childQb).mockResolvedValueOnce({ data: [], error: null });
      const checkPocketsQb: any = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
      };
      checkPocketsQb.eq.mockReturnValueOnce(checkPocketsQb).mockResolvedValueOnce({ count: 2, error: null });

      mockSupabase.from
        .mockReturnValueOnce(getQb)
        .mockReturnValueOnce(typesQb)
        .mockReturnValueOnce(childQb)
        .mockReturnValueOnce(checkPocketsQb);

      const service = new FundSourceDomainService(mockAuthContext);
      await expect(service.delete(parentFundId)).rejects.toMatchObject({
        statusCode: 400,
        code: "PARENT_HAS_POCKETS",
      });
    });
  });
});
