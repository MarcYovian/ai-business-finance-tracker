export interface McpToolParameter {
  name: string;
  type: string;
  required: boolean;
  description: string;
}

export interface McpToolCatalogEntry {
  name: string;
  domain: string;
  sourceFile: string;
  description: string;
  parameters: McpToolParameter[];
}

export const MCP_SERVER_INFO = {
  name: "ai-finance-tracker-mcp",
  version: "2.0.0",
  transport: "Streamable HTTP (JSON-RPC 2.0)",
  endpoint: "/api/mcp",
} as const;

export const MCP_TOOLS_CATALOG: McpToolCatalogEntry[] = [
  {
    name: "list_transactions",
    domain: "Transactions",
    sourceFile: "src/server/mcp/tools/transaction-tools.ts",
    description:
      "Melihat riwayat transaksi keuangan bisnis pengguna. Mendukung filter rentang tanggal, tipe (income, expense, transfer), dan kategori.",
    parameters: [
      {
        name: "limit",
        type: "number (1..200, default 50)",
        required: false,
        description: "Maksimum jumlah transaksi.",
      },
      {
        name: "type",
        type: "\"income\" | \"expense\" | \"transfer\"",
        required: false,
        description: "Filter tipe transaksi.",
      },
      {
        name: "startDate",
        type: "string (ISO date)",
        required: false,
        description: "Tanggal awal format ISO (contoh: 2026-01-01).",
      },
      {
        name: "endDate",
        type: "string (ISO date)",
        required: false,
        description: "Tanggal akhir format ISO (contoh: 2026-01-31).",
      },
      {
        name: "categoryId",
        type: "string (uuid)",
        required: false,
        description: "ID kategori transaksi.",
      },
    ],
  },
  {
    name: "create_transaction",
    domain: "Transactions",
    sourceFile: "src/server/mcp/tools/transaction-tools.ts",
    description:
      "Mencatat transaksi baru (pengeluaran, pemasukan, atau transfer). Otomatis memperbarui saldo akun kas/bank melalui PostgreSQL RPC function yang aman.",
    parameters: [
      {
        name: "description",
        type: "string",
        required: true,
        description: "Deskripsi atau catatan singkat transaksi.",
      },
      {
        name: "amount",
        type: "number (> 0)",
        required: true,
        description: "Nominal uang dalam Rupiah (contoh: 50000).",
      },
      {
        name: "type",
        type: "\"income\" | \"expense\" | \"transfer\"",
        required: true,
        description: "Tipe transaksi.",
      },
      {
        name: "sourceFundId",
        type: "string (uuid)",
        required: false,
        description: "ID Akun asal (wajib jika expense atau transfer).",
      },
      {
        name: "destinationFundId",
        type: "string (uuid)",
        required: false,
        description: "ID Akun tujuan (wajib jika income atau transfer).",
      },
      {
        name: "categoryId",
        type: "string (uuid)",
        required: false,
        description: "ID Kategori transaksi.",
      },
      {
        name: "transactionDate",
        type: "string (ISO date)",
        required: false,
        description: "Tanggal transaksi format ISO.",
      },
      {
        name: "fee",
        type: "number (>= 0)",
        required: false,
        description: "Biaya admin transfer dalam Rupiah.",
      },
      {
        name: "notes",
        type: "string",
        required: false,
        description: "Catatan tambahan opsional.",
      },
    ],
  },
  {
    name: "update_transaction",
    domain: "Transactions",
    sourceFile: "src/server/mcp/tools/transaction-tools.ts",
    description:
      "Memperbarui detail transaksi yang sudah ada dan merekonsiliasi saldo rekening.",
    parameters: [
      {
        name: "id",
        type: "string (uuid)",
        required: true,
        description: "ID Transaksi yang ingin diperbarui.",
      },
      {
        name: "description",
        type: "string",
        required: false,
        description: "Deskripsi baru.",
      },
      {
        name: "amount",
        type: "number (> 0)",
        required: false,
        description: "Nominal baru dalam Rupiah.",
      },
      {
        name: "type",
        type: "\"income\" | \"expense\" | \"transfer\"",
        required: false,
        description: "Tipe transaksi baru.",
      },
      {
        name: "sourceFundId",
        type: "string (uuid)",
        required: false,
        description: "ID Akun asal baru.",
      },
      {
        name: "destinationFundId",
        type: "string (uuid)",
        required: false,
        description: "ID Akun tujuan baru.",
      },
      {
        name: "categoryId",
        type: "string (uuid)",
        required: false,
        description: "ID Kategori baru.",
      },
      {
        name: "transactionDate",
        type: "string (ISO date)",
        required: false,
        description: "Tanggal baru format ISO.",
      },
      {
        name: "fee",
        type: "number (>= 0)",
        required: false,
        description: "Biaya admin transfer baru.",
      },
      {
        name: "notes",
        type: "string",
        required: false,
        description: "Catatan baru.",
      },
    ],
  },
  {
    name: "delete_transaction",
    domain: "Transactions",
    sourceFile: "src/server/mcp/tools/transaction-tools.ts",
    description:
      "Menghapus transaksi yang sudah ada dan mengembalikan saldo rekening ke kondisi semula.",
    parameters: [
      {
        name: "id",
        type: "string (uuid)",
        required: true,
        description: "ID Transaksi yang ingin dihapus.",
      },
    ],
  },
  {
    name: "list_fund_sources",
    domain: "Fund Sources",
    sourceFile: "src/server/mcp/tools/fund-source-tools.ts",
    description:
      "Mendapatkan daftar seluruh akun sumber dana beserta saldo saat ini, tipe akun kustom (accountTypeId, accountTypeName), dan informasi multi-pocket (parentId, targetAmount, pocketKind, pockets, pocketsBalance, totalBalance).",
    parameters: [
      {
        name: "activeOnly",
        type: "boolean (default true)",
        required: false,
        description: "Hanya tampilkan akun yang aktif.",
      },
    ],
  },
  {
    name: "get_balance",
    domain: "Fund Sources",
    sourceFile: "src/server/mcp/tools/fund-source-tools.ts",
    description:
      "Melihat ringkasan total saldo kas bisnis saat ini, dikelompokkan secara dinamis berdasarkan tipe akun (termasuk tipe akun kustom dan ringkasan kantong/multi-pocket).",
    parameters: [],
  },
  {
    name: "list_account_types",
    domain: "Account Types",
    sourceFile: "src/server/mcp/tools/account-type-tools.ts",
    description:
      "Mendapatkan daftar seluruh tipe akun sumber dana milik pengguna (bawaan dan kustom).",
    parameters: [],
  },
  {
    name: "create_account_type",
    domain: "Account Types",
    sourceFile: "src/server/mcp/tools/account-type-tools.ts",
    description:
      "Membuat tipe akun sumber dana kustom baru (misal: 'Kripto', 'Rekening Saham', 'Kas Proyek').",
    parameters: [
      {
        name: "name",
        type: "string (1..50)",
        required: true,
        description: "Nama tipe akun.",
      },
      {
        name: "code",
        type: "string (1..50)",
        required: false,
        description:
          "Kode unik tipe akun (opsional, otomatis dibuat dari nama jika kosong).",
      },
      {
        name: "icon",
        type: "string | null",
        required: false,
        description: "Nama ikon Lucide (default 'wallet').",
      },
      {
        name: "color",
        type: "string | null",
        required: false,
        description: "Kode warna hex (default '#65a30d').",
      },
      {
        name: "sortOrder",
        type: "integer",
        required: false,
        description: "Urutan tampilan.",
      },
    ],
  },
  {
    name: "list_categories",
    domain: "Categories",
    sourceFile: "src/server/mcp/tools/category-tools.ts",
    description:
      "Mendapatkan daftar kategori pemasukan dan pengeluaran beserta subkategorinya.",
    parameters: [
      {
        name: "type",
        type: "\"income\" | \"expense\"",
        required: false,
        description: "Filter kategori berdasarkan tipe.",
      },
    ],
  },
  {
    name: "create_category",
    domain: "Categories",
    sourceFile: "src/server/mcp/tools/category-tools.ts",
    description:
      "Membuat kategori keuangan baru (misal: 'Pemasukan Proyek', 'Biaya Operasional').",
    parameters: [
      {
        name: "name",
        type: "string",
        required: true,
        description: "Nama kategori.",
      },
      {
        name: "type",
        type: "\"income\" | \"expense\"",
        required: true,
        description: "Tipe kategori ('income' atau 'expense').",
      },
      {
        name: "parentId",
        type: "string (uuid)",
        required: false,
        description: "ID kategori induk (jika merupakan subkategori).",
      },
      {
        name: "description",
        type: "string",
        required: false,
        description: "Deskripsi tujuan kategori.",
      },
    ],
  },
  {
    name: "get_budget",
    domain: "Budgets",
    sourceFile: "src/server/mcp/tools/budget-tools.ts",
    description:
      "Melihat status anggaran (budget) bulanan pengguna, termasuk alokasi per kategori, realisasi belanja, dan sisa anggaran.",
    parameters: [
      {
        name: "month",
        type: "string (YYYY-MM)",
        required: false,
        description: "Bulan format YYYY-MM (default: bulan berjalan).",
      },
    ],
  },
  {
    name: "upsert_budget",
    domain: "Budgets",
    sourceFile: "src/server/mcp/tools/budget-tools.ts",
    description:
      "Membuat atau memperbarui batas anggaran bulanan beserta alokasi kategori-kategorinya secara atomik.",
    parameters: [
      {
        name: "name",
        type: "string",
        required: true,
        description:
          "Nama anggaran, misal: 'Anggaran Operasional November 2026'.",
      },
      {
        name: "startDate",
        type: "string (YYYY-MM-DD)",
        required: true,
        description: "Tanggal awal YYYY-MM-DD.",
      },
      {
        name: "endDate",
        type: "string (YYYY-MM-DD)",
        required: true,
        description: "Tanggal akhir YYYY-MM-DD.",
      },
      {
        name: "items",
        type: "Array<{ categoryId: string (uuid), amount: number (>= 0) }>",
        required: true,
        description: "Daftar alokasi kategori.",
      },
    ],
  },
  {
    name: "query_financial_insights",
    domain: "Insights",
    sourceFile: "src/server/mcp/tools/insight-tools.ts",
    description:
      "Menganalisis status kesehatan keuangan bisnis, kepatuhan anggaran (budget), kategori pengeluaran terbesar, dan saran optimasi arus kas.",
    parameters: [
      {
        name: "query",
        type: "string",
        required: false,
        description: "Pertanyaan finansial spesifik pengguna.",
      },
      {
        name: "month",
        type: "string (YYYY-MM)",
        required: false,
        description: "Bulan target format YYYY-MM (default: bulan berjalan).",
      },
    ],
  },
];
