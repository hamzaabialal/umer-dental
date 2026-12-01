import { LogoMark } from "@/components/Logo";
import { PrintButton } from "@/components/PrintButton";
import { PageHeader } from "@/components/Shell";
import { getSettings } from "@/lib/data";
import { pkr, prettyDate, rs, todayPK } from "@/lib/format";
import { pageContext } from "@/lib/page-helpers";
import {
  parseRange,
  parseSections,
  reportExpenses,
  reportInvoices,
  reportOpd,
  reportSummary,
  type ReportSection,
} from "@/lib/reports";
import { ReportControls } from "./ReportControls";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  const { user, branch } = await pageContext();
  const sp = await searchParams;
  const { from, to, month } = parseRange(sp);
  const sections = parseSections(sp);
  const has = (s: ReportSection) => sections.includes(s);
  const range = { from, to, branch };

  const [settings, summary, invoices, opd, expenses] = await Promise.all([
    getSettings(),
    has("summary") ? reportSummary(range) : null,
    has("invoices") ? reportInvoices(range) : null,
    has("opd") ? reportOpd(range) : null,
    has("expenses") ? reportExpenses(range) : null,
  ]);

  const period = month
    ? `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`
    : `${prettyDate(from)} – ${prettyDate(to)}`;
  const branchLabel = branch ? `${branch} branch` : "All branches";
  const today = todayPK();
  const csv = (kind: string) => `/reports/csv?kind=${kind}&from=${from}&to=${to}`;
  const n = (v: unknown) => Number(v ?? 0);

  // Each section after the first starts on a new printed page.
  let printed = 0;
  const pageBreak = () => (printed++ ? "print:break-before-page" : "");

  return (
    <div className="report">
      <style>{`
        @media print {
          @page { size: A4; margin: 12mm 10mm; }
          .report { font-size: 11px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .report .card { box-shadow: none; border: 1px solid #dfe6ef; padding: 10px 12px; break-inside: avoid; }
          .report .table th { position: static; padding: 5px 6px; font-size: 9.5px; }
          .report .table td { padding: 4px 6px; }
          .report .table tr { break-inside: avoid; }
          .report .overflow-x-auto { overflow: visible; }
        }
      `}</style>

      <PageHeader title="Reports" sub={`${period} • ${branchLabel}`}>
        <PrintButton label="Print / Save PDF" />
      </PageHeader>

      <ReportControls from={from} to={to} month={month} sections={sections} thisMonth={today.slice(0, 7)} />

      {/* Report heading (shown on screen and on paper) */}
      <div className="mb-5 flex items-center justify-between gap-4 border-b-2 border-navy pb-3">
        <div className="flex items-center gap-3">
          <LogoMark size={46} />
          <div className="leading-tight">
            <div className="text-lg font-extrabold tracking-wide text-navy">
              {settings.clinic_name} <span className="text-gold">{settings.clinic_subtitle}</span>
            </div>
            <div className="text-sm text-slate-600">
              {sections.length === 1 ? sectionTitle(sections[0]) : "Clinic Report"} — <b>{period}</b> • {branchLabel}
            </div>
          </div>
        </div>
        <div className="text-right text-xs text-slate-500">
          Generated {prettyDate(today)}
          <br />
          by {user.full_name}
        </div>
      </div>

      {summary && (
        <section className={`mb-6 ${pageBreak()}`}>
          <h2 className="mb-3 text-lg font-bold text-navy">Summary &amp; profit</h2>
          <div className="grid gap-4 md:grid-cols-2 print:grid-cols-2">
            <div className="card">
              <h3 className="mb-2 font-semibold text-navy">Income</h3>
              <Row label={`Invoices issued`} value={summary.totals.invoices.toLocaleString()} />
              <Row label="Total charges" value={pkr(summary.totals.charges)} />
              <Row label="Less: discounts" value={`− ${pkr(summary.totals.discount)}`} />
              <Row label="Net billed" value={pkr(summary.totals.net)} bold />
              <Row label="Received in cash" value={pkr(summary.totals.cash)} />
              <Row label="Received by card / online" value={pkr(summary.totals.card)} />
              <Row label="Total received" value={pkr(summary.totals.received)} bold />
              <Row label="Still pending on these invoices" value={pkr(summary.totals.pending)} cls="text-red-700" />
            </div>
            <div className="card">
              <h3 className="mb-2 font-semibold text-navy">Patients</h3>
              <Row label="OPD visits" value={summary.totals.visits.toLocaleString()} />
              <Row label="Unique patients seen" value={summary.patients.unique_patients.toLocaleString()} />
              <Row label="New patients registered" value={summary.patients.new_patients.toLocaleString()} />
              <h3 className="mt-4 mb-2 font-semibold text-navy">Expenses by category</h3>
              {summary.categories.map((c) => (
                <Row key={c.category} label={`${c.category} (${c.n})`} value={pkr(c.total)} />
              ))}
              {!summary.categories.length && <p className="text-sm text-slate-400">No expenses in this period.</p>}
              <Row label="Total expenses" value={pkr(summary.totals.expenses)} bold />
            </div>
          </div>

          <div className="card mt-4 border-l-4 border-gold">
            <h3 className="mb-2 font-semibold text-navy">Net income (profit)</h3>
            <div className="grid gap-1 text-sm">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-slate-500">Formula:</span>
                <span>Total received</span>−<span>Total expenses</span>=<b>Net income</b>
              </div>
              <div className="flex flex-wrap items-baseline gap-x-2 text-base">
                <span>{pkr(summary.totals.received)}</span>−<span>{pkr(summary.totals.expenses)}</span>=
                <ProfitValue v={summary.totals.received - summary.totals.expenses} big />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                If the {pkr(summary.totals.pending)} still pending is also collected, net income would be{" "}
                <b>{pkr(summary.totals.net - summary.totals.expenses)}</b> (net billed − expenses).
              </p>
            </div>
          </div>

          {!branch && summary.byBranch.length > 1 && (
            <div className="card mt-4 overflow-x-auto p-0">
              <table className="table">
                <thead>
                  <tr>
                    <th>Branch</th>
                    <th className="text-right">OPD visits</th>
                    <th className="text-right">Net billed</th>
                    <th className="text-right">Received</th>
                    <th className="text-right">Expenses</th>
                    <th className="text-right">Net income</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.byBranch.map((b) => (
                    <tr key={b.branch}>
                      <td className="font-medium">{b.branch}</td>
                      <td className="text-right">{b.visits.toLocaleString()}</td>
                      <td className="text-right">{rs(b.net)}</td>
                      <td className="text-right">{rs(b.received)}</td>
                      <td className="text-right">{rs(b.expenses)}</td>
                      <td className="text-right">
                        <ProfitValue v={b.received - b.expenses} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {invoices && (
        <section className={`mb-6 ${pageBreak()}`}>
          <SectionHead title="Invoices" count={`${invoices.length} invoices`} csv={csv("invoices")} />
          <div className="card overflow-x-auto p-0">
            <table className="table">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Date</th>
                  <th>Patient</th>
                  {!branch && <th>Branch</th>}
                  <th>Procedure</th>
                  <th className="text-right">Net</th>
                  <th className="text-right">Cash</th>
                  <th className="text-right">Card</th>
                  <th className="text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((r) => (
                  <tr key={r.invoice_no}>
                    <td className="font-medium whitespace-nowrap text-navy">{r.invoice_no}</td>
                    <td className="whitespace-nowrap">{prettyDate(r.date)}</td>
                    <td>
                      {r.name}
                      <div className="text-xs text-slate-400">{r.mr}</div>
                    </td>
                    {!branch && <td>{r.branch}</td>}
                    <td className="text-slate-600">{r.summary}</td>
                    <td className="text-right">{rs(r.net)}</td>
                    <td className="text-right">{rs(r.paid_cash)}</td>
                    <td className="text-right">{rs(r.paid_card)}</td>
                    <td className={`text-right ${n(r.balance) > 0 ? "font-semibold text-red-700" : "text-slate-400"}`}>
                      {rs(r.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
              {invoices.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-50 font-bold text-navy">
                    <td colSpan={branch ? 4 : 5} className="px-3 py-2.5">
                      Total
                    </td>
                    <td className="px-3 py-2.5 text-right">{rs(sumOf(invoices, "net"))}</td>
                    <td className="px-3 py-2.5 text-right">{rs(sumOf(invoices, "paid_cash"))}</td>
                    <td className="px-3 py-2.5 text-right">{rs(sumOf(invoices, "paid_card"))}</td>
                    <td className="px-3 py-2.5 text-right text-red-700">{rs(sumOf(invoices, "balance"))}</td>
                  </tr>
                </tfoot>
              )}
            </table>
            {!invoices.length && <p className="p-6 text-center text-sm text-slate-500">No invoices in this period.</p>}
          </div>
        </section>
      )}

      {opd && (
        <section className={`mb-6 ${pageBreak()}`}>
          <SectionHead
            title="OPD visits"
            count={`${opd.length} visits • ${new Set(opd.map((v) => v.mr)).size} patients`}
            csv={csv("opd")}
          />
          <div className="card overflow-x-auto p-0">
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Date</th>
                  <th>Patient</th>
                  <th>MR no.</th>
                  {!branch && <th>Branch</th>}
                  <th>Type</th>
                  <th>Procedure</th>
                </tr>
              </thead>
              <tbody>
                {opd.map((v, i) => (
                  <tr key={i}>
                    <td className="text-slate-400">{i + 1}</td>
                    <td className="whitespace-nowrap">{prettyDate(v.date)}</td>
                    <td className="font-medium">{v.name}</td>
                    <td className="whitespace-nowrap text-slate-500">{v.mr}</td>
                    {!branch && <td>{v.branch}</td>}
                    <td>{v.visit_type}</td>
                    <td className="text-slate-600">{v.procedure}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!opd.length && <p className="p-6 text-center text-sm text-slate-500">No OPD visits in this period.</p>}
          </div>
        </section>
      )}

      {expenses && (
        <section className={`mb-6 ${pageBreak()}`}>
          <SectionHead title="Expenses" count={`${expenses.length} entries • ${pkr(sumOf(expenses, "amount"))}`} csv={csv("expenses")} />
          <div className="card overflow-x-auto p-0">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  {!branch && <th>Branch</th>}
                  <th>Category</th>
                  <th>Description</th>
                  <th className="text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((r, i) => (
                  <tr key={i}>
                    <td className="whitespace-nowrap">{prettyDate(r.date)}</td>
                    {!branch && <td>{r.branch}</td>}
                    <td>{r.category}</td>
                    <td className="text-slate-600">{r.description}</td>
                    <td className="text-right font-semibold">{rs(r.amount)}</td>
                  </tr>
                ))}
              </tbody>
              {expenses.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-50 font-bold text-navy">
                    <td colSpan={branch ? 3 : 4} className="px-3 py-2.5">
                      Total
                    </td>
                    <td className="px-3 py-2.5 text-right">{rs(sumOf(expenses, "amount"))}</td>
                  </tr>
                </tfoot>
              )}
            </table>
            {!expenses.length && <p className="p-6 text-center text-sm text-slate-500">No expenses in this period.</p>}
          </div>
        </section>
      )}
    </div>
  );
}

function sectionTitle(s: ReportSection) {
  return { summary: "Profit & Loss Summary", invoices: "Invoice Record", opd: "OPD Record", expenses: "Expense Record" }[s];
}

function sumOf(rows: Record<string, unknown>[], key: string) {
  return rows.reduce((a, r) => a + Number(r[key] ?? 0), 0);
}

function Row({ label, value, bold, cls }: { label: string; value: string; bold?: boolean; cls?: string }) {
  return (
    <div className={`flex justify-between gap-3 py-1 text-sm ${bold ? "border-t border-slate-200 font-bold text-navy" : ""}`}>
      <span className={bold ? "" : "text-slate-600"}>{label}</span>
      <span className={`whitespace-nowrap ${cls ?? ""}`}>{value}</span>
    </div>
  );
}

function ProfitValue({ v, big }: { v: number; big?: boolean }) {
  return (
    <b className={`${big ? "text-xl" : ""} ${v < 0 ? "text-red-700" : "text-emerald-700"}`}>
      {v < 0 ? "− " : ""}
      {pkr(Math.abs(v))}
    </b>
  );
}

function SectionHead({ title, count, csv }: { title: string; count: string; csv: string }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 className="text-lg font-bold text-navy">{title}</h2>
        <p className="text-xs text-slate-500">{count}</p>
      </div>
      <a href={csv} className="no-print btn-ghost" download>
        Download Excel (CSV)
      </a>
    </div>
  );
}
