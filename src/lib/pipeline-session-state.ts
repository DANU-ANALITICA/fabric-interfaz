import type { PipelineKey } from "@/lib/fabric-pipelines";

export type PipelineSessionStatus = "NotStarted" | "InProgress" | "Completed" | "Failed";

export type PipelineSessionState = {
  status: PipelineSessionStatus;
  jobId: string | null;
  errorMsg: string | null;
  fabricStatus: string | null;
  startedAt: number | null;
  clientes: Array<{
    cliente?: string;
    rfc?: string;
    rpu?: string;
    subtotal?: number | string;
    [key: string]: unknown;
  }>;
  total: number;
  activityName: string | null;
  outputError: string | null;
};

const LEGACY_STORAGE_KEY = "fabric-pipeline-dashboard-state";

function storageKey(pipelineKey: PipelineKey) {
  return `fabric-pipeline-dashboard-state-${pipelineKey}`;
}

export function loadPipelineSessionState(
  pipelineKey: PipelineKey
): PipelineSessionState | null {
  if (typeof window === "undefined") return null;
  try {
    let raw = sessionStorage.getItem(storageKey(pipelineKey));
    if (!raw && pipelineKey === "primary") {
      raw = sessionStorage.getItem(LEGACY_STORAGE_KEY);
    }
    if (!raw) return null;
    return JSON.parse(raw) as PipelineSessionState;
  } catch {
    return null;
  }
}

export function savePipelineSessionState(
  pipelineKey: PipelineKey,
  state: PipelineSessionState
) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(storageKey(pipelineKey), JSON.stringify(state));
    if (pipelineKey === "primary") {
      sessionStorage.removeItem(LEGACY_STORAGE_KEY);
    }
  } catch {
    /* ignore quota errors */
  }
}

export function clearPipelineSessionState(pipelineKey: PipelineKey) {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(storageKey(pipelineKey));
  if (pipelineKey === "primary") {
    sessionStorage.removeItem(LEGACY_STORAGE_KEY);
  }
}
