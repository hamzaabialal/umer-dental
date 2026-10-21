import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/Shell";
import { sql } from "@/lib/db";
import { loadInvoice } from "@/lib/docs";
import { BRANCHES, todayPK } from "@/lib/format";
import { requireAdmin } from "@/lib/session";
import { InvoiceForm } from "../../new/InvoiceForm";

export default async function EditInvoicePage({ params }: PageProps<"/invoices/[id]/edit">) {
  await requireAdmin();
  const [data, rates] = await Promise.all([
    loadInvoice({ id: Number((await params).id) }),
    sql`select name, price from rates where active order by sort, name`,
  ]);
  if (!data) notFound();
  const { invoice, patient } = data;
  return (
    <>
      <Link href={`/invoices/${invoice.id}`} className="text-sm text-slate-500 hover:text-navy">
        ← {invoice.invoice_no}
      </Link>
      <PageHeader title={`Edit ${invoice.invoice_no}`} sub="Change the procedures, amounts or payment. Only admins can do this." />
      <InvoiceForm
        rates={rates as { name: string; price: number }[]}
        today={todayPK()}
        branches={[...BRANCHES]}
        defaultBranch={invoice.branch}
        invoice={{
          id: invoice.id,
          date: invoice.date,
          branch: invoice.branch,
          items: invoice.items.map(({ procedure, tooth, qty, rate }) => ({ procedure, tooth, qty, rate })),
          discount: invoice.discount,
          paid_cash: invoice.paid_cash,
          paid_card: invoice.paid_card,
          payment_method: invoice.payment_method,
          remarks: invoice.remarks,
          patient: { mr: patient.mr, name: patient.name, phone: patient.phone },
        }}
      />
    </>
  );
}
