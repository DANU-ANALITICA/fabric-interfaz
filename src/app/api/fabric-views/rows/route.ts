import { NextResponse } from "next/server";
import { readFabricViewRows } from "@/lib/fabric-sql";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const itemId = params.get("itemId") ?? "";
    const schema = params.get("schema") ?? "";
    const name = params.get("name") ?? "";
    const limit = Number(params.get("limit") ?? "100");
    const fechaDesde = params.get("fechaDesde") ?? undefined;
    const fechaHasta = params.get("fechaHasta") ?? undefined;
    const series = params.getAll("serie");

    if (!itemId || !schema || !name) {
      return NextResponse.json({ error: "Faltan el origen o la vista." }, { status: 400 });
    }

    const data = await readFabricViewRows({
      itemId,
      schema,
      name,
      limit,
      fechaDesde,
      fechaHasta,
      series,
    });
    return NextResponse.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo leer la vista.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
