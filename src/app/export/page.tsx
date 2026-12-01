import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getActivePlacementWithSchedule } from "@/lib/placement-service";
import { ExportStudioClient } from "@/components/ExportStudioClient";

export default async function ExportPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const placement = await getActivePlacementWithSchedule(session.user.id);
  if (!placement) {
    redirect("/setup");
  }

  return (
    <ExportStudioClient
      initialPlacement={placement}
      userEmail={session.user.email ?? ""}
    />
  );
}
