import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { SIWES_TOTAL_WEEKS } from "@/lib/date-engine";
import { removeWeekDiagram, saveWeekDiagram } from "@/lib/logbook-service";
import { validateDiagramMeta } from "@/lib/validators";

export async function POST(
  request: Request,
  context: { params: Promise<{ weekNumber: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  }

  const { weekNumber: rawWeek } = await context.params;
  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json(
      { error: "Send a valid image form upload." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  const diagramSource = formData.get("diagramSource");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Select an image or draw a sketch first." },
      { status: 400 }
    );
  }

  const validated = validateDiagramMeta({
    weekNumber: rawWeek,
    diagramSource: typeof diagramSource === "string" ? diagramSource : "",
    mimeType: file.type,
    sizeBytes: file.size,
  });

  if (!validated.ok) {
    return NextResponse.json(
      { error: validated.error, field: validated.field },
      { status: 400 }
    );
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await saveWeekDiagram({
      userId: session.user.id,
      weekNumber: validated.data.weekNumber,
      buffer,
      mimeType: validated.data.mimeType,
      diagramSource: validated.data.diagramSource,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.error,
          code: result.code,
          missingKeys: result.missingKeys,
        },
        { status: result.status }
      );
    }

    return NextResponse.json({ week: result.week });
  } catch (error) {
    console.error("[POST /api/weeks/[weekNumber]/diagram] error:", error);
    return NextResponse.json(
      { error: "Could not save the diagram. Try again." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ weekNumber: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  }

  const { weekNumber: rawWeek } = await context.params;
  const weekNumber = Number(rawWeek);
  if (
    !Number.isInteger(weekNumber) ||
    weekNumber < 1 ||
    weekNumber > SIWES_TOTAL_WEEKS
  ) {
    return NextResponse.json(
      { error: "Choose a valid week from Week 1 to Week 16." },
      { status: 400 }
    );
  }

  try {
    const result = await removeWeekDiagram(session.user.id, weekNumber);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json({ week: result.week });
  } catch (error) {
    console.error("[DELETE /api/weeks/[weekNumber]/diagram] error:", error);
    return NextResponse.json(
      { error: "Could not remove the diagram. Try again." },
      { status: 500 }
    );
  }
}
