import { PageHeader } from "@/components/Shell";
import { sql } from "@/lib/db";
import { BRANCHES, todayPK } from "@/lib/format";
import { pageContext, prefillPatient } from "@/lib/page-helpers";
import { AppointmentForm } from "./AppointmentForm";

export default async function NewAppointmentPage({ searchParams }: PageProps<"/appointments/new">) {
  const { user, defaultBranch } = await pageContext();
  // Unlike other records, appointments can be booked at either branch by any staff member.
  const branches: string[] = [...BRANCHES];
  const [rates, patient] = await Promise.all([
    sql`select name from rates where active order by sort, name`,
    prefillPatient(searchParams),
  ]);
  const date = (await searchParams).date;
  return (
    <>
      <PageHeader
        title="Book Appointment"
        sub={
          "The patient gets a confirmation link that adds the appointment to their phone's calendar." +
          (user.branch ? " You can also book at the other branch — pick it under Branch." : "")
        }
      />
      <AppointmentForm
        today={todayPK()}
        branches={branches}
        defaultBranch={user.branch ?? (patient?.branch && branches.includes(patient.branch) ? patient.branch : defaultBranch)}
        procedures={rates.map((r) => r.name as string)}
        patient={patient}
        date={typeof date === "string" ? date : undefined}
      />
    </>
  );
}
