import { redirect } from "next/navigation";
import { BookOpen } from "lucide-react";
import { auth } from "@/lib/auth";
import { getActivePlacementWithSchedule } from "@/lib/placement-service";
import { PlacementSetupForm } from "@/components/PlacementSetupForm";

export default async function SetupPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const existing = await getActivePlacementWithSchedule(session.user.id);
  if (existing) {
    redirect("/dashboard");
  }

  return (
    <main
      id="main-content"
      className="min-h-screen bg-[var(--color-background)] px-4 py-10 sm:py-14"
    >
      <div className="mx-auto max-w-2xl">
        <div className="mb-7 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-primary)] text-white">
            <BookOpen className="h-5 w-5" strokeWidth={1.85} />
          </span>
          <div>
            <p className="text-xs font-medium text-[var(--color-primary)]">
              SIWES Vault · Placement Onboarding
            </p>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--color-text-primary)]">
              Set up your 16-week placement
            </h1>
          </div>
        </div>

        <PlacementSetupForm defaultStudentName={session.user.name ?? ""} />
      </div>
    </main>
  );
}
