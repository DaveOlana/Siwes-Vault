import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getCloudinaryConfig } from "@/lib/cloudinary";
import { getLagosTodayIso } from "@/lib/date-engine";
import { getActivePlacementWithSchedule } from "@/lib/placement-service";
import { DashboardShell } from "@/components/DashboardShell";

interface DashboardPageProps {
  searchParams: Promise<{ week?: string; day?: string }>;
}

export default async function DashboardPage({
  searchParams,
}: DashboardPageProps) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const placement = await getActivePlacementWithSchedule(session.user.id);
  if (!placement) {
    redirect("/setup");
  }

  const resolvedParams = await searchParams;
  const parsedWeek = resolvedParams.week ? Number(resolvedParams.week) : null;
  const parsedDay = resolvedParams.day ? Number(resolvedParams.day) : null;

  const lagosTodayIso = getLagosTodayIso();
  const cloudinaryConfigured = getCloudinaryConfig().configured;

  return (
    <DashboardShell
      initialPlacement={placement}
      userEmail={session.user.email ?? ""}
      lagosTodayIso={lagosTodayIso}
      cloudinaryConfigured={cloudinaryConfigured}
      initialWeekNumber={
        parsedWeek && Number.isInteger(parsedWeek) ? parsedWeek : null
      }
      initialDayNumber={
        parsedDay && Number.isInteger(parsedDay) ? parsedDay : null
      }
    />
  );
}
