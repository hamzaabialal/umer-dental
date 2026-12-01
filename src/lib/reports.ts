import "server-only";
import { sql } from "./db";
import { todayPK } from "./format";

export const REPORT_SECTIONS = ["summary", "invoices", "opd", "expenses"] as const;
export type ReportSection = (typeof REPORT_SECTIONS)[number];

type SP = Record<string, string | string[] | undefined>;
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const YM = /^\d{4}-\d{2}$/;

function monthBounds(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

/**
 * Reads the report period from the query string: ?from=&to= (any date range) or ?month=YYYY-MM.
 * Defaults to the current clinic month. `month` is set when the range is exactly one calendar month.
 */
export function parseRange(sp: SP): { from: string; to: string; month: string | null } {
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  let { from, to } = monthBounds(todayPK().slice(0, 7));
  if (YMD.test(s("from")) && YMD.test(s("to"))) {
    from = s("from");
    to = s("to");
    if (from > to) [from, to] = [to, from];
  } else if (YM.test(s("month"))) {
    ({ from, to } = monthBounds(s("month")));
  }
  const b = monthBounds(from.slice(0, 7));
  return { from, to, month: b.from === from && b.to === to ? from.slice(0, 7) : null };
}

/** Which sections were ticked (?show=summary&show=opd …). None ticked = all of them. */
export function parseSections(sp: SP): ReportSection[] {
  const raw = ([] as string[]).concat(sp.show ?? []);
  const picked = REPORT_SECTIONS.filter((s) => raw.includes(s));
  return picked.length ? picked : [...REPORT_SECTIONS];
}

type Range = { from: string; to: string; branch: string | null };

export async function reportInvoices({ from, to, branch }: Range) {
  return sql`
    select i.invoice_no, i.date, i.mr, p.name, i.branch, i.summary, i.total_charges, i.discount, i.net,
           i.paid_cash, i.paid_card, greatest(i.net - i.paid_cash - i.paid_card, 0) as balance
    from invoices i join patients p on p.mr = i.mr
    where i.date between ${from} and ${to} and (${branch}::text is null or i.branch = ${branch})
    order by i.date, i.id`;
}

export async function reportOpd({ from, to, branch }: Range) {
  return sql`
    select v.date, v.mr, p.name, p.phone, v.branch, v.visit_type, v.procedure
    from opd_visits v join patients p on p.mr = v.mr
    where v.date between ${from} and ${to} and (${branch}::text is null or v.branch = ${branch})
    order by v.date, v.id`;
}

export async function reportExpenses({ from, to, branch }: Range) {
  return sql`
    select date, branch, category, description, amount from expenses
    where date between ${from} and ${to} and (${branch}::text is null or branch = ${branch})
    order by date, id`;
}

/** Headline figures for the period, per branch (so "All branches" can show a breakdown). */
export async function reportSummary({ from, to, branch }: Range) {
  const [byBranch, [patients], categories] = await Promise.all([
    sql`
      select b.code as branch,
        coalesce(i.charges, 0)::int as charges, coalesce(i.discount, 0)::int as discount, coalesce(i.net, 0)::int as net,
        coalesce(i.cash, 0)::int as cash, coalesce(i.card, 0)::int as card, coalesce(i.pending, 0)::int as pending,
        coalesce(i.n, 0)::int as invoices, coalesce(e.total, 0)::int as expenses, coalesce(v.n, 0)::int as visits
      from branches b
      left join (
        select branch, count(*) as n, sum(total_charges) as charges, sum(discount) as discount, sum(net) as net,
               sum(paid_cash) as cash, sum(paid_card) as card, sum(greatest(net - paid_cash - paid_card, 0)) as pending
        from invoices where date between ${from} and ${to} group by branch
      ) i on i.branch = b.code
      left join (select branch, sum(amount) as total from expenses where date between ${from} and ${to} group by branch) e
        on e.branch = b.code
      left join (select branch, count(*) as n from opd_visits where date between ${from} and ${to} group by branch) v
        on v.branch = b.code
      where ${branch}::text is null or b.code = ${branch}
      order by b.code`,
    sql`
      select
        (select count(distinct mr)::int from opd_visits
          where date between ${from} and ${to} and (${branch}::text is null or branch = ${branch})) as unique_patients,
        (select count(*)::int from patients
          where first_visit between ${from} and ${to} and (${branch}::text is null or branch = ${branch})) as new_patients`,
    sql`
      select coalesce(nullif(trim(category), ''), 'Uncategorised') as category, count(*)::int as n, sum(amount)::int as total
      from expenses
      where date between ${from} and ${to} and (${branch}::text is null or branch = ${branch})
      group by 1 order by total desc`,
  ]);

  const sum = (k: string) => byBranch.reduce((a, r) => a + Number(r[k]), 0);
  const totals = {
    invoices: sum("invoices"),
    visits: sum("visits"),
    charges: sum("charges"),
    discount: sum("discount"),
    net: sum("net"),
    cash: sum("cash"),
    card: sum("card"),
    pending: sum("pending"),
    expenses: sum("expenses"),
  };
  return {
    totals: { ...totals, received: totals.cash + totals.card },
    byBranch: byBranch.map((r) => ({
      branch: String(r.branch),
      received: Number(r.cash) + Number(r.card),
      expenses: Number(r.expenses),
      net: Number(r.net),
      visits: Number(r.visits),
    })),
    patients: patients as { unique_patients: number; new_patients: number },
    categories: categories as { category: string; n: number; total: number }[],
  };
}
