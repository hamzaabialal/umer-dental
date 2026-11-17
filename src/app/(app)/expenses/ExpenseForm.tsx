"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { addExpense, updateExpense } from "@/lib/actions/records";
import { BranchField } from "@/components/BranchField";

export type EditableExpense = {
  id: number;
  date: string;
  branch: string;
  category: string;
  description: string;
  amount: number;
};

/** Adds a new expense, or edits `expense` when given (admin only). */
export function ExpenseForm({
  branches,
  defaultBranch,
  today,
  expense,
}: {
  branches: string[];
  defaultBranch: string;
  today: string;
  expense?: EditableExpense;
}) {
  const [msg, action, pending] = useActionState(expense ? updateExpense : addExpense, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (msg === "ok") ref.current?.reset();
  }, [msg]);
  return (
    <form ref={ref} action={action} className="card mb-5 grid gap-3 sm:grid-cols-3 lg:grid-cols-6 lg:items-end">
      {expense && <input type="hidden" name="id" value={expense.id} />}
      <label className="label">
        Date
        <input name="date" type="date" defaultValue={expense?.date ?? today} className="input mt-1" />
      </label>
      <BranchField branches={branches} defaultValue={expense?.branch ?? defaultBranch} />
      <label className="label">
        Category
        <input name="category" list="exp-cats" defaultValue={expense?.category} className="input mt-1" placeholder="Lab Payment" />
        <datalist id="exp-cats">
          {["Lab Payment", "Materials", "Rent", "Salaries", "Utilities", "Other Expense"].map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <label className="label lg:col-span-2">
        Description
        <input name="description" defaultValue={expense?.description} className="input mt-1" />
      </label>
      <label className="label">
        Amount (Rs.)
        <input name="amount" type="number" min={1} required defaultValue={expense?.amount} className="input mt-1" />
      </label>
      <div className="flex items-center gap-3 lg:col-span-6">
        <button disabled={pending} className="btn-gold">
          {pending ? "Saving…" : expense ? "Save changes" : "Add expense"}
        </button>
        {expense && (
          <Link href={`/expenses?month=${expense.date.slice(0, 7)}`} className="btn-ghost">
            Cancel
          </Link>
        )}
        {msg && msg !== "ok" && <span className="text-sm text-red-700">{msg}</span>}
        {msg === "ok" && <span className="text-sm text-emerald-700">Saved.</span>}
      </div>
    </form>
  );
}
