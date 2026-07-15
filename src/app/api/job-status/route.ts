import { NextResponse } from 'next/server';
import { prisma } from "@/lib/prisma";
import { getFabricToken } from "@/lib/fabric-auth";
import { fetchPipelineNotebookOutput } from "@/lib/fabric-pipeline-output";
import { resolvePipelineId, type PipelineKey } from "@/lib/fabric-pipelines";

function parsePipelineKey(value: string | null): PipelineKey {
  if (value === "secondary") return "secondary";
  if (value === "prefactura") return "prefactura";
  return "primary";
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const jobId = searchParams.get('jobId');
    const itemType = searchParams.get('itemType') ?? 'notebook';
    const pipelineKey = parsePipelineKey(searchParams.get('pipelineKey'));

    if (!jobId) {
      return NextResponse.json({ error: 'Job ID missing' }, { status: 400 });
    }

    const workspaceId = process.env.FABRIC_WORKSPACE_ID;
    const itemId =
      itemType === 'pipeline'
        ? resolvePipelineId(pipelineKey)
        : process.env.FABRIC_NOTEBOOK_ID;

    // Mock logic for testing if env vars missing or mock-job ID used
    if (!workspaceId || !itemId || jobId.startsWith('mock-job')) {
      const dbRun = await prisma.pipelineRun.findFirst({ where: { jobId: jobId } });
      
      let nextStatus = "Completed";
      
      if (dbRun) {
        // If the mock run is younger than 6 seconds, simulate that it's still InProgress.
        // Otherwise, transition to Completed to show a beautiful success state!
        const elapsedMs = Date.now() - new Date(dbRun.createdAt).getTime();
        if (elapsedMs < 6000) {
          nextStatus = "InProgress";
        } else {
          nextStatus = "Completed";
        }
        
        if (dbRun.status !== nextStatus) {
          await prisma.pipelineRun.update({
            where: { id: dbRun.id },
            data: { status: nextStatus }
          });
        }
      }
      
      return NextResponse.json({ status: nextStatus });
    }

    const token = await getFabricToken();

    const url = `https://api.fabric.microsoft.com/v1/workspaces/${workspaceId}/items/${itemId}/jobs/instances/${jobId}`;
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) {
      const dbRun = await prisma.pipelineRun.findFirst({ where: { jobId: jobId } });
      if (dbRun && dbRun.status !== "Failed" && dbRun.status !== "Cancelled") {
        return NextResponse.json({
          status: dbRun.status,
          transient: true,
          warning: `Fabric API: ${response.statusText}`,
        });
      }
      throw new Error(`Fabric API Error: ${response.statusText}`);
    }

    const data = await response.json();
    const failureMessage = data.failureReason?.message as string | undefined;

    // Update the database if the status has changed
    const dbRun = await prisma.pipelineRun.findFirst({ where: { jobId: jobId } });
    if (dbRun && (dbRun.status !== data.status || (data.status === "Failed" && failureMessage))) {
      await prisma.pipelineRun.update({
        where: { id: dbRun.id },
        data: {
          status: data.status,
          errorMsg: data.status === "Failed" ? failureMessage ?? dbRun.errorMsg : null,
        }
      });
    }

    let pipelineOutput = null;
    let pipelineOutputError: string | null = null;

    if (itemType === "pipeline" && data.status === "Completed") {
      const activityName = process.env.FABRIC_PIPELINE_NOTEBOOK_ACTIVITY_NAME;
      const windowStart = data.startTimeUtc as string | undefined;
      const windowEnd = data.endTimeUtc as string | undefined;

      const notebookItemId =
        process.env.FABRIC_PIPELINE_NOTEBOOK_ID ||
        process.env.FABRIC_NOTEBOOK_ID;

      pipelineOutput = await fetchPipelineNotebookOutput(
        workspaceId,
        jobId,
        token,
        {
          windowStart,
          windowEnd: windowEnd
            ? new Date(new Date(windowEnd).getTime() + 30 * 60 * 1000).toISOString()
            : undefined,
          activityName,
          notebookItemId,
        }
      );

      if (!pipelineOutput) {
        pipelineOutputError =
          "El pipeline terminó, pero el portal no pudo leer el exitValue del notebook. Revisa el output en Fabric: Monitoring hub → tu pipeline → actividad Notebook → Output/exitValue.";
      }
    }

    // Fabric job statuses usually are: NotStarted, InProgress, Completed, Failed, Cancelled
    return NextResponse.json({
      status: data.status,
      error: failureMessage,
      details: data,
      pipelineOutput,
      pipelineOutputError,
    });

  } catch (error: any) {
    console.error("Error getting job status:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
