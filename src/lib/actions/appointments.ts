"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "../db";
import { canAccessAppt, parseBranch, requireUser } from "../session";
import { intOr0, resolvePatientFromForm } from "../data";
import { APPT_STATUSES } from "../format";

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const isTime = (s: string) => /^\d{2}:\d{2}$/.test(s);

export async function createAppointment(_prev: string | null, form: FormData): Promise<string | null> {
  const user = await requireUser();
  let id: number;
  try {
    // Reception at either branch can book for the other one too (e.g. Bahria front desk booking a PWD slot).
    const branch = parseBranch(String(form.get("branch")));
    const date = String(form.get("date"));
    const time = String(form.get("time"));
    if (!isDate(date) || !isTime(time)) return "Choose a valid date and time.";
    const duration = Math.min(480, Math.max(10, intOr0(form.get("duration_min")) || 30));

    const patient = await resolvePatientFromForm(form, branch, date, user.role === "admin");
    const [row] = await sql`
      insert into appointments (mr, branch, date, time, duration_min, procedure, status, notes, created_by)
      values (${patient.mr}, ${branch}, ${date}, ${time}, ${duration},
              ${String(form.get("procedure") ?? "").trim()}, 'Booked', ${String(form.get("notes") ?? "").trim()}, ${user.id})
      returning id`;
    id = row.id as number;
  } catch (e) {
    return e instanceof Error ? e.message : "Could not book appointment.";
  }
  revalidatePath("/appointments");
  redirect(`/appointments/${id}?created=1`);
}

export async function updateAppointment(form: FormData) {
  const user = await requireUser();
  const id = Number(form.get("id"));
  const [a] = await sql`select branch, date, time, created_by from appointments where id = ${id}`;
  if (!a) return;
  if (!canAccessAppt(user, { branch: a.branch as string, created_by: a.created_by as number | null })) {
    throw new Error("You can only work in your own branch");
  }

  const status = String(form.get("status") ?? "");
  const date = String(form.get("date") ?? "");
  const time = String(form.get("time") ?? "");
  if (status && (APPT_STATUSES as readonly string[]).includes(status)) {
    await sql`update appointments set status = ${status}, updated_at = now() where id = ${id}`;
  }
  // Anyone may update the status; only admin may reschedule.
  if (isDate(date) && isTime(time) && (date !== a.date || time !== a.time)) {
    if (user.role !== "admin") throw new Error("Only admin can reschedule appointments");
    await sql`update appointments set date = ${date}, time = ${time}, updated_at = now() where id = ${id}`;
  }
  revalidatePath(`/appointments/${id}`);
  revalidatePath("/appointments");
}

/** Clears the notification bell: marks every new website booking the user can see as seen. */
export async function markAllBookingsSeen() {
  const user = await requireUser();
  await sql`
    update appointments set seen_at = now()
    where source = 'website' and seen_at is null and (${user.branch}::text is null or branch = ${user.branch})`;
  revalidatePath("/appointments");
}
