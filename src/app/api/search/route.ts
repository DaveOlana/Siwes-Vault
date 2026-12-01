import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getActivePlacementWithSchedule } from "@/lib/placement-service";
import { searchVault } from "@/lib/search-vault";
import { validateSearchVaultParams } from "@/lib/validators";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  }

  const placement = await getActivePlacementWithSchedule(session.user.id);
  if (!placement) {
    return NextResponse.json(
      { error: "Complete placement setup first." },
      { status: 404 }
    );
  }

  const { searchParams } = new URL(request.url);
  const params = validateSearchVaultParams({
    q: searchParams.get("q"),
    week: searchParams.get("week"),
    tool: searchParams.get("tool"),
    scope: searchParams.get("scope"),
  });

  const result = searchVault(placement, params);
  return NextResponse.json(result);
}
