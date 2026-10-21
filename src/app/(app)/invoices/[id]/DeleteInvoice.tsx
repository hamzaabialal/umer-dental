"use client";

import { deleteInvoice } from "@/lib/actions/invoices";

/** Admin-only delete button; asks for confirmation since it can't be undone. */
export function DeleteInvoice({ id, invoiceNo }: { id: number; invoiceNo: string }) {
  return (
    <form
      action={deleteInvoice}
      onSubmit={(e) => {
        if (!confirm(`Delete invoice ${invoiceNo}? This can't be undone.`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button className="btn-danger">Delete</button>
    </form>
  );
}
