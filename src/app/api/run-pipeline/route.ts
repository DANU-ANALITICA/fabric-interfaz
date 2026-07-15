import { NextResponse } from "next/server";
import { getFabricToken, parseFabricJobId } from "@/lib/fabric-auth";
import { buildRunDataPipelinePayload } from "@/lib/fabric-pipeline-payload";
import {
  PIPELINE_DEFINITIONS,
  pipelineMarker,
  resolvePipelineId,
  type PipelineKey,
} from "@/lib/fabric-pipelines";
import { ensurePortalUser } from "@/lib/portal-user";
import { savePipelineRun } from "@/lib/pipeline-run-db";

function parsePipelineKey(value: unknown): PipelineKey | null {
  if (value === "primary" || value === "secondary" || value === "prefactura") {
    return value;
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const pipelineKey = parsePipelineKey(body.pipelineKey) ?? "primary";
    const definition = PIPELINE_DEFINITIONS.find((p) => p.key === pipelineKey);

    await ensurePortalUser();

    const workspaceId = process.env.FABRIC_WORKSPACE_ID;
    const pipelineId = resolvePipelineId(pipelineKey);

    if (!workspaceId || !pipelineId) {
      return NextResponse.json(
        {
          error: `Falta ${definition?.envVar ?? "FABRIC_PIPELINE_ID_1"} en .env. Reinicia npm run dev.`,
        },
        { status: 500 }
      );
    }

    const token = await getFabricToken();
    const ownerUpn = process.env.FABRIC_OWNER_UPN || null;
    const payload = buildRunDataPipelinePayload(ownerUpn);

    const url = `https://api.fabric.microsoft.com/v1/workspaces/${workspaceId}/items/${pipelineId}/jobs/instances?jobType=Pipeline`;

    console.log(
      `Fabric Run Pipeline (${pipelineKey}):`,
      JSON.stringify(payload, null, 2)
    );

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errData = await response.text();
      console.error("Fabric Pipeline API error:", errData);

      let cleanErrorMessage = `Fabric API Error: ${response.statusText}`;
      try {
        const parsed = JSON.parse(errData);
        cleanErrorMessage = parsed.message || cleanErrorMessage;
      } catch {
        /* ignore */
      }

      await savePipelineRun({
        user: { connect: { id: "portal-system-user" } },
        status: "Failed",
        paramFile: pipelineMarker(pipelineKey),
        errorMsg: cleanErrorMessage,
      });

      return NextResponse.json({ error: cleanErrorMessage }, { status: 500 });
    }

    const jobId = parseFabricJobId(response);

    await savePipelineRun({
      user: { connect: { id: "portal-system-user" } },
      jobId,
      status: "InProgress",
      paramFile: pipelineMarker(pipelineKey),
    });

    return NextResponse.json({ jobId, pipelineKey });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    console.error("Error running data pipeline:", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
