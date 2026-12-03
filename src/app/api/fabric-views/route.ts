import { NextResponse } from "next/server";
import { listFabricSqlSources } from "@/lib/fabric-sql";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sources = await listFabricSqlSources();
    return NextResponse.json({ sources });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudieron listar los orígenes.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
