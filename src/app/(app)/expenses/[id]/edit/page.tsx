import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/Shell";
import { sql } from "@/lib/db";
import { BRANCHES, todayPK } from "@/lib/format";
import { requireAdmin } from "@/lib/session";
import { ExpenseForm, type EditableExpense } from "../../ExpenseForm";

export default async function EditExpensePage({ params }: PageProps<"/expenses/[id]/edit">) {
  await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [row] = await sql`select id, date, branch, category, description, amount from expenses where id = ${id}`;
  if (!row) notFound();
  const expense: EditableExpense = {
    id: row.id,
    date: String(row.date),
    branch: row.branch,
    category: row.category ?? "",
    description: row.description ?? "",
    amount: Number(row.amount),
  };
  return (
    <>
      <Link href={`/expenses?month=${expense.date.slice(0, 7)}`} className="text-sm text-slate-500 hover:text-navy">
        ← Expenses
      </Link>
      <PageHeader title="Edit expense" sub="Change the date, branch, category, description or amount. Only admins can do this." />
      <ExpenseForm branches={[...BRANCHES]} defaultBranch={expense.branch} today={todayPK()} expense={expense} />
    </>
  );
}
