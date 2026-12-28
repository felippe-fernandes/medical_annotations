import { getUser } from "@/lib/auth/session";
import { NextResponse } from "next/server";

// This endpoint has been discontinued
// Tags are now simple strings stored as an array in DailyNote.tags
// There is no longer a separate table for tags

export async function DELETE() {
  const user = await getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Não autorizado" },
      { status: 401 }
    );
  }

  return NextResponse.json(
    { error: "Endpoint descontinuado - tags são gerenciadas diretamente nas anotações" },
    { status: 410 }
  );
}

export async function PUT() {
  const user = await getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Não autorizado" },
      { status: 401 }
    );
  }

  return NextResponse.json(
    { error: "Endpoint descontinuado - tags são gerenciadas diretamente nas anotações" },
    { status: 410 }
  );
}
