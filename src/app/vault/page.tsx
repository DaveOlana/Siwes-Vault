import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getActivePlacementWithSchedule } from "@/lib/placement-service";
import { SearchVaultClient } from "@/components/SearchVaultClient";

export default async function VaultPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const placement = await getActivePlacementWithSchedule(session.user.id);
  if (!placement) {
    redirect("/setup");
  }

  return (
    <SearchVaultClient
      placement={placement}
      userEmail={session.user.email ?? ""}
    />
  );
}
