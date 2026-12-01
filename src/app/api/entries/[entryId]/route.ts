import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { saveDailyEntry } from "@/lib/logbook-service";
import { validateDailyEntryInput } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ entryId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  }

  const { entryId } = await context.params;
  if (!entryId || !entryId.trim()) {
    return NextResponse.json({ error: "Invalid entry ID." }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }

  const parsed = validateDailyEntryInput(body);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error, field: parsed.field },
      { status: 400 }
    );
  }

  try {
    const result = await saveDailyEntry(
      session.user.id,
      entryId.trim(),
      parsed.data
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json({
      entry: result.entry,
      loggedEntryCount: result.loggedEntryCount,
      startDateLocked: result.startDateLocked,
    });
  } catch (error) {
    console.error("[PATCH /api/entries/[entryId]] error:", error);
    return NextResponse.json(
      { error: "Could not save your entry. Try again." },
      { status: 500 }
    );
  }
}
