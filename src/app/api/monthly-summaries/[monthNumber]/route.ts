import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { saveMonthlySummary } from "@/lib/logbook-service";
import { validateMonthlySummaryInput } from "@/lib/validators";

export async function PUT(
  request: Request,
  context: { params: Promise<{ monthNumber: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  }

  const { monthNumber } = await context.params;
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

  const parsed = validateMonthlySummaryInput(monthNumber, body);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error, field: parsed.field },
      { status: 400 }
    );
  }

  try {
    const result = await saveMonthlySummary(
      session.user.id,
      parsed.data.monthNumber,
      parsed.data.summaryText
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json({ monthlySummary: result.monthlySummary });
  } catch (error) {
    console.error("[PUT /api/monthly-summaries/[monthNumber]] error:", error);
    return NextResponse.json(
      { error: "Could not save monthly summary. Try again." },
      { status: 500 }
    );
  }
}
