import { NextResponse } from "next/server";
import { listFabricViews } from "@/lib/fabric-sql";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  try {
    const itemId = new URL(request.url).searchParams.get("itemId") ?? "";
    if (!itemId) {
      return NextResponse.json({ error: "Falta el origen de datos." }, { status: 400 });
    }
    const views = await listFabricViews(itemId);
    return NextResponse.json({ views });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudieron listar las vistas.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
