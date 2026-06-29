import { prisma } from "@/lib/prisma";
import { getFabricToken } from "@/lib/fabric-auth";
import {
  pipelineKeyFromParamFile,
  resolvePipelineId,
} from "@/lib/fabric-pipelines";

type RunRow = {
  id: string;
  jobId: string | null;
  status: string;
  paramFile: string | null;
  errorMsg: string | null;
};

/** Consulta Fabric y actualiza SQLite si el estado cambió. */
export async function syncPipelineRunStatusFromFabric(run: RunRow): Promise<string> {
  if (!run.jobId || run.status === "Completed") {
    return run.status;
  }

  const workspaceId = process.env.FABRIC_WORKSPACE_ID;
  const pipelineKey = pipelineKeyFromParamFile(run.paramFile);
  const itemId = resolvePipelineId(pipelineKey);

  if (!workspaceId || !itemId) {
    return run.status;
  }

  try {
    const token = await getFabricToken();
    const url = `https://api.fabric.microsoft.com/v1/workspaces/${workspaceId}/items/${itemId}/jobs/instances/${run.jobId}`;

    const response = await fetch(url, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      return run.status;
    }

    const data = await response.json();
    const fabricStatus = data.status as string;
    const failureMessage = data.failureReason?.message as string | undefined;

    if (
      fabricStatus !== run.status ||
      (fabricStatus === "Failed" && failureMessage && failureMessage !== run.errorMsg)
    ) {
      await prisma.pipelineRun.update({
        where: { id: run.id },
        data: {
          status: fabricStatus,
          errorMsg: fabricStatus === "Failed" ? failureMessage ?? run.errorMsg : null,
        },
      });
    }

    return fabricStatus;
  } catch {
    return run.status;
  }
}

export async function syncRecentPipelineRuns(
  runs: RunRow[],
  limit = 30
): Promise<Map<string, string>> {
  const toSync = runs
    .filter((run) => run.jobId && run.status !== "Completed")
    .slice(0, limit);

  const results = await Promise.all(
    toSync.map(async (run) => {
      const status = await syncPipelineRunStatusFromFabric(run);
      return [run.id, status] as const;
    })
  );

  return new Map(results);
}
