import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { AuthContext } from "@/server/auth/types";
import { AccountTypeDomainService } from "@/server/domain/account-types/account-type.service";

export function registerAccountTypeTools(server: McpServer, ctx: AuthContext) {
  const service = new AccountTypeDomainService(ctx);

  // 1. Tool: list_account_types
  server.registerTool(
    "list_account_types",
    {
      description:
        "Mendapatkan daftar seluruh tipe akun sumber dana milik pengguna (bawaan dan kustom).",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        const accountTypes = await service.list();
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(accountTypes, null, 2),
            },
          ],
        };
      } catch (err: any) {
        return {
          isError: true,
          content: [{ type: "text", text: `Error list_account_types: ${err.message}` }],
        };
      }
    }
  );

  // 2. Tool: create_account_type
  server.registerTool(
    "create_account_type",
    {
      description:
        "Membuat tipe akun sumber dana kustom baru (misal: 'Kripto', 'Rekening Saham', 'Kas Proyek').",
      inputSchema: z.object({
        name: z.string().trim().min(1).max(50).describe("Nama tipe akun."),
        code: z.string().trim().min(1).max(50).optional().describe("Kode unik tipe akun (opsional, otomatis dibuat dari nama jika kosong)."),
        icon: z.string().trim().min(1).nullable().optional().describe("Nama ikon Lucide (default 'wallet')."),
        color: z.string().trim().min(1).nullable().optional().describe("Kode warna hex (default '#65a30d')."),
        sortOrder: z.number().int().optional().describe("Urutan tampilan."),
      }),
    },
    async (args) => {
      try {
        const created = await service.create(args);
        return {
          content: [
            {
              type: "text",
              text: `Tipe akun '${created.name}' (${created.code}) berhasil dibuat. ID: ${created.id}`,
            },
          ],
        };
      } catch (err: any) {
        return {
          isError: true,
          content: [{ type: "text", text: `Error create_account_type: ${err.message}` }],
        };
      }
    }
  );
}
