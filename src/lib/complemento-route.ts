import { NextResponse } from "next/server";
import {
  ComplementoInputError,
  complementoMarker,
  complementosParaEnvio,
  isComplementoDestino,
  readComplementoJob,
  startComplementoNotebook,
  type ComplementoModo,
} from "@/lib/complemento-prueba";
import { ensurePortalUser } from "@/lib/portal-user";
import { prisma } from "@/lib/prisma";
import { savePipelineRun } from "@/lib/pipeline-run-db";

/** Handlers POST/GET compartidos por /api/complementos/prueba y /api/complementos/timbrado. */
export function complementoRouteHandlers(modo: ComplementoModo) {
  const accion = modo === "produccion" ? "el timbrado" : "la prueba";

  async function POST(request: Request) {
    try {
      const body = await request.json().catch(() => null);
      if (!body || !isComplementoDestino(body.destino)) {
        return NextResponse.json(
          { error: `El destino ${modo === "produccion" ? "del timbrado" : "de la prueba"} no es válido.` },
          { status: 400 }
        );
      }

      const { json, total } = complementosParaEnvio(body.payload);
      await ensurePortalUser();
      const { jobId } = await startComplementoNotebook(json, body.destino, modo);

      await savePipelineRun({
        user: { connect: { id: "portal-system-user" } },
        jobId,
        status: "InProgress",
        paramFile: complementoMarker(body.destino, modo),
        paramDate: typeof body.fechaComplemento === "string" ? body.fechaComplemento : null,
      });

      return NextResponse.json({ jobId, total });
    } catch (error) {
      const message = error instanceof Error ? error.message : `No se pudo enviar ${accion}.`;
      const status = error instanceof ComplementoInputError ? 400 : 500;
      if (status === 500) console.error(`Error al iniciar ${accion} de complemento:`, message);
      return NextResponse.json({ error: message }, { status });
    }
  }

  async function GET(request: Request) {
    try {
      const params = new URL(request.url).searchParams;
      const jobId = params.get("jobId") ?? "";
      const destino = params.get("destino");
      if (!jobId || !isComplementoDestino(destino)) {
        return NextResponse.json({ error: "Faltan el job o el destino." }, { status: 400 });
      }
      const data = await readComplementoJob(jobId, destino, modo);
      if (data.status === "Completed" || data.status === "Failed" || data.status === "Cancelled") {
        await ensurePortalUser();
        await prisma.pipelineRun.updateMany({
          where: { jobId },
          data: {
            status: data.status === "Completed" ? "Completed" : "Failed",
            errorMsg: data.failureReason,
          },
        });
      }
      return NextResponse.json(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : `No se pudo consultar ${accion}.`;
      return NextResponse.json({ error: message }, { status: 500 });
    }
  }

  return { POST, GET };
}
