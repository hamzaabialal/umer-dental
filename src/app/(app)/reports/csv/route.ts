import { activeBranch, getUser } from "@/lib/session";
import { parseRange, reportExpenses, reportInvoices, reportOpd } from "@/lib/reports";

type Col = [header: string, key: string];

const KINDS: Record<string, { cols: Col[]; load: typeof reportInvoices; totals?: string[] }> = {
  invoices: {
    load: reportInvoices,
    totals: ["total_charges", "discount", "net", "paid_cash", "paid_card", "balance"],
    cols: [
      ["Invoice", "invoice_no"],
      ["Date", "date"],
      ["MR", "mr"],
      ["Patient", "name"],
      ["Branch", "branch"],
      ["Procedure", "summary"],
      ["Total charges", "total_charges"],
      ["Discount", "discount"],
      ["Net", "net"],
      ["Paid cash", "paid_cash"],
      ["Paid card/online", "paid_card"],
      ["Balance", "balance"],
    ],
  },
  opd: {
    load: reportOpd,
    cols: [
      ["Date", "date"],
      ["MR", "mr"],
      ["Patient", "name"],
      ["Phone", "phone"],
      ["Branch", "branch"],
      ["Visit type", "visit_type"],
      ["Procedure", "procedure"],
    ],
  },
  expenses: {
    load: reportExpenses,
    totals: ["amount"],
    cols: [
      ["Date", "date"],
      ["Branch", "branch"],
      ["Category", "category"],
      ["Description", "description"],
      ["Amount", "amount"],
    ],
  },
};

function cell(v: unknown): string {
  let s = String(v ?? "");
  // Stop spreadsheet apps treating text as a formula.
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const params = new URL(request.url).searchParams;
  const kind = KINDS[params.get("kind") ?? ""];
  if (!kind) return new Response("Unknown report", { status: 400 });

  const { from, to } = parseRange(Object.fromEntries(params));
  const branch = await activeBranch(user);
  const rows = await kind.load({ from, to, branch });

  const out = [kind.cols.map(([h]) => h).join(",")];
  for (const r of rows) out.push(kind.cols.map(([, k]) => cell(r[k])).join(","));
  if (kind.totals) {
    const t = kind.totals;
    const total = (k: string) => rows.reduce((a, r) => a + Number(r[k] ?? 0), 0);
    out.push(kind.cols.map(([, k], i) => (t.includes(k) ? total(k) : i === 0 ? "TOTAL" : "")).join(","));
  }

  const name = `${params.get("kind")}_${branch ?? "all"}_${from}_to_${to}.csv`;
  return new Response("\uFEFF" + out.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
