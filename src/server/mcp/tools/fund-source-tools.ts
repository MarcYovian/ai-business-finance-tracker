import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { AuthContext } from "@/server/auth/types";
import { FundSourceDomainService } from "@/server/domain/fund-sources/fund-source.service";

const DEFAULT_TYPE_LABELS: Record<string, string> = {
  bank: "Bank",
  cash: "Kas Tunai",
  wallet: "E-Wallet",
  "e-wallet": "Dompet Digital",
  credit_card: "Kartu Kredit",
  other: "Lainnya",
};

export function registerFundSourceTools(server: McpServer, ctx: AuthContext) {
  const service = new FundSourceDomainService(ctx);

  // 1. Tool: list_fund_sources
  server.registerTool(
    "list_fund_sources",
    {
      description:
        "Mendapatkan daftar seluruh akun sumber dana beserta saldo saat ini, tipe akun kustom (accountTypeId, accountTypeName), dan informasi multi-pocket (parentId, targetAmount, pocketKind, pockets, pocketsBalance, totalBalance).",
      inputSchema: z.object({
        activeOnly: z.boolean().optional().default(true).describe("Hanya tampilkan akun yang aktif."),
      }),
    },
    async (args) => {
      try {
        const accounts = await service.list(args.activeOnly);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(accounts, null, 2),
            },
          ],
        };
      } catch (err: any) {
        return {
          isError: true,
          content: [{ type: "text", text: `Error list_fund_sources: ${err.message}` }],
        };
      }
    }
  );

  // 2. Tool: get_balance
  server.registerTool(
    "get_balance",
    {
      description:
        "Melihat ringkasan total saldo kas bisnis saat ini, dikelompokkan secara dinamis berdasarkan tipe akun (termasuk tipe akun kustom dan ringkasan kantong/multi-pocket).",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        const summary = await service.getBalanceSummary();

        const typeNameByCode = new Map<string, string>();
        for (const acc of summary.accounts) {
          if (acc.type && acc.accountTypeName) {
            typeNameByCode.set(acc.type, acc.accountTypeName);
          }
        }

        const typeLines = Object.entries(summary.byType).map(([code, amount]) => {
          const label = typeNameByCode.get(code) ?? DEFAULT_TYPE_LABELS[code] ?? code;
          return `- ${label}: Rp${(amount ?? 0).toLocaleString("id-ID")}`;
        });

        const pocketAccounts = summary.accounts.filter((a) => Boolean(a.parentId));
        const parentWithPockets = summary.accounts.filter(
          (a) => !a.parentId && Array.isArray(a.pockets) && a.pockets.length > 0
        );

        const pocketLines: string[] = [];
        if (pocketAccounts.length > 0) {
          pocketLines.push(
            `Total Kantong (Pockets): ${pocketAccounts.length} pada ${parentWithPockets.length} rekening induk`
          );
          for (const parent of parentWithPockets) {
            pocketLines.push(
              `  • ${parent.name}: Saldo utama Rp${parent.balance.toLocaleString("id-ID")}, Kantong Rp${(parent.pocketsBalance ?? 0).toLocaleString("id-ID")}, Total Rp${(parent.totalBalance ?? parent.balance).toLocaleString("id-ID")}`
            );
          }
        }

        const lines = [
          `Total Saldo Kas Bisnis: Rp${summary.totalBalance.toLocaleString("id-ID")}`,
          ...typeLines,
          `Jumlah Akun Aktif: ${summary.accountCount}`,
          ...pocketLines,
        ];

        return {
          content: [
            {
              type: "text",
              text: lines.join("\n"),
            },
          ],
        };
      } catch (err: any) {
        return {
          isError: true,
          content: [{ type: "text", text: `Error get_balance: ${err.message}` }],
        };
      }
    }
  );
}
