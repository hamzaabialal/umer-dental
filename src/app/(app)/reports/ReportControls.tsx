"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

const SECTIONS = [
  ["summary", "Summary & profit"],
  ["invoices", "Invoices"],
  ["opd", "OPD visits"],
  ["expenses", "Expenses"],
] as const;

function shiftMonth(month: string, by: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

export function ReportControls({
  from,
  to,
  month,
  sections,
  thisMonth,
}: {
  from: string;
  to: string;
  month: string | null;
  sections: string[];
  thisMonth: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"month" | "range">(month ? "month" : "range");
  const [m, setM] = useState(month ?? from.slice(0, 7));
  const [f, setF] = useState(from);
  const [t, setT] = useState(to);
  const [show, setShow] = useState<string[]>(sections);

  function go(e?: FormEvent, override?: { month: string }) {
    e?.preventDefault();
    const q = new URLSearchParams();
    if (override || mode === "month") q.set("month", override?.month ?? m);
    else {
      q.set("from", f);
      q.set("to", t);
    }
    if (show.length && show.length < SECTIONS.length) show.forEach((s) => q.append("show", s));
    router.push(`/reports?${q}`);
  }

  const quick = (label: string, value: string) => (
    <button
      type="button"
      className="btn-ghost"
      onClick={() => {
        setMode("month");
        setM(value);
        go(undefined, { month: value });
      }}
    >
      {label}
    </button>
  );

  return (
    <form onSubmit={go} className="no-print card mb-5 space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <span className="label mb-1">Period</span>
          <div className="flex overflow-hidden rounded-lg ring-1 ring-slate-300">
            {(["month", "range"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setMode(v)}
                className={`cursor-pointer px-3 py-2 text-sm ${mode === v ? "bg-navy font-semibold text-white" : "bg-white text-slate-600"}`}
              >
                {v === "month" ? "Month" : "Custom dates"}
              </button>
            ))}
          </div>
        </div>
        {mode === "month" ? (
          <label>
            <span className="label mb-1">Month</span>
            <input type="month" value={m} onChange={(e) => setM(e.target.value)} required className="input w-auto" />
          </label>
        ) : (
          <>
            <label>
              <span className="label mb-1">From</span>
              <input type="date" value={f} onChange={(e) => setF(e.target.value)} required className="input w-auto" />
            </label>
            <label>
              <span className="label mb-1">To</span>
              <input type="date" value={t} onChange={(e) => setT(e.target.value)} required className="input w-auto" />
            </label>
          </>
        )}
        <button className="btn-primary">Show report</button>
        <div className="flex flex-wrap gap-2">
          {quick("This month", thisMonth)}
          {quick("Last month", shiftMonth(thisMonth, -1))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <span className="label">Include:</span>
        {SECTIONS.map(([key, label]) => (
          <label key={key} className="flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={show.includes(key)}
              onChange={(e) => setShow((s) => (e.target.checked ? [...s, key] : s.filter((x) => x !== key)))}
              className="h-4 w-4 accent-[#123a6b]"
            />
            {label}
          </label>
        ))}
        <span className="text-xs text-slate-400">Tick only one to print just that record.</span>
      </div>
    </form>
  );
}
