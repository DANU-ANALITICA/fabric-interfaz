export type ClienteResumen = {
  cliente?: string;
  rfc?: string;
  rpu?: string;
  subtotal?: number | string;
  [key: string]: unknown;
};

export type PipelineNotebookResult = {
  total: number;
  clientes: ClienteResumen[];
  activityName?: string;
};

type ActivityRun = {
  activityName?: string;
  activityType?: string;
  status?: string;
  output?: unknown;
};

type NotebookJobInstance = {
  id?: string;
  jobType?: string;
  status?: string;
  startTimeUtc?: string;
  endTimeUtc?: string;
  exitValue?: string;
};

const SUCCESS_STATUSES = new Set([
  "Succeeded",
  "Completed",
  "Success",
  "Successful",
]);

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isNotebookActivity(activityType: string): boolean {
  return /notebook|trident/i.test(activityType);
}

function isSuccessStatus(status: string | undefined): boolean {
  return status ? SUCCESS_STATUSES.has(status) : false;
}

function deepFindStringField(
  value: unknown,
  field: string,
  depth = 0
): string | null {
  if (depth > 8 || value == null) return null;

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (
      (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]"))
    ) {
      try {
        return deepFindStringField(JSON.parse(trimmed), field, depth + 1);
      } catch {
        return null;
      }
    }
    return null;
  }

  if (typeof value !== "object") return null;

  const obj = value as Record<string, unknown>;
  const direct = obj[field];
  if (typeof direct === "string" && direct.length > 0) {
    return direct;
  }

  for (const key of Object.keys(obj)) {
    const found = deepFindStringField(obj[key], field, depth + 1);
    if (found) return found;
  }

  return null;
}

function extractExitValue(output: unknown): string | null {
  return deepFindStringField(output, "exitValue");
}

function extractNotebookRunId(output: unknown): string | null {
  return (
    deepFindStringField(output, "runId") ??
    deepFindStringField(output, "notebookRunId") ??
    deepFindStringField(output, "jobInstanceId")
  );
}

function normalizeClientes(raw: ClienteResumen[]): ClienteResumen[] {
  return raw.map((row) => ({
    cliente:
      row.cliente ??
      (row.Cliente as string | undefined) ??
      (row.CLIENTE as string | undefined),
    rfc:
      row.rfc ??
      (row.RFC as string | undefined) ??
      (row.Rfc as string | undefined),
    rpu:
      row.rpu ??
      (row.RPU as string | undefined) ??
      (row.Rpu as string | undefined),
    subtotal:
      row.subtotal ??
      (row.SubTotal as number | string | undefined) ??
      (row.Subtotal as number | string | undefined) ??
      (row.SUBTOTAL as number | string | undefined),
  }));
}

function parseExitPayload(exitValue: string): PipelineNotebookResult | null {
  try {
    const parsed = JSON.parse(exitValue) as {
      total?: number;
      clientes?: ClienteResumen[];
    };

    if (!parsed || typeof parsed !== "object") return null;
    const hasClientes = Array.isArray(parsed.clientes);
    const clientes = hasClientes ? normalizeClientes(parsed.clientes!) : [];
    // total = 0 con clientes = [] es una respuesta válida ("no había nada que procesar").
    if (!hasClientes && typeof parsed.total !== "number") return null;

    return {
      total: parsed.total ?? clientes.length,
      clientes,
    };
  } catch {
    return null;
  }
}

function resultFromExitValue(
  exitValue: string,
  activityName?: string
): PipelineNotebookResult | null {
  const parsed = parseExitPayload(exitValue);
  if (!parsed) return null;
  return { ...parsed, activityName };
}

function pickNotebookActivity(
  activities: ActivityRun[],
  preferredName?: string
): ActivityRun | null {
  const notebooks = activities.filter(
    (a) =>
      a.activityType &&
      isNotebookActivity(a.activityType) &&
      isSuccessStatus(a.status)
  );

  if (notebooks.length > 0) {
    if (preferredName) {
      const match = notebooks.find((a) => a.activityName === preferredName);
      if (match) return match;
    }
    // Algunos pipelines tienen varios notebooks (p. ej. RFOP + interfaz) y solo
    // uno hace notebook.exit: preferir el que trae exitValue. La API devuelve
    // las actividades de más reciente a más antigua.
    return (
      notebooks.find((a) => extractExitValue(a.output)) ?? notebooks[0] ?? null
    );
  }

  const withExit = activities.filter(
    (a) => isSuccessStatus(a.status) && extractExitValue(a.output)
  );
  return withExit[withExit.length - 1] ?? null;
}

/**
 * Fabric devuelve fechas UTC sin "Z" (p. ej. "2026-12-02T15:09:11.73").
 * new Date() las interpretaría como hora local y desfasaría la ventana.
 */
export function parseFabricUtc(value: string): number {
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(value.trim());
  return new Date(hasZone ? value : `${value.trim()}Z`).getTime();
}

function buildTimeWindow(
  windowStart?: string,
  windowEnd?: string
): { after: string; before: string; startMs: number; endMs: number } {
  const endMs = windowEnd ? parseFabricUtc(windowEnd) : Date.now();
  const startMs = windowStart
    ? parseFabricUtc(windowStart)
    : endMs - 24 * 60 * 60 * 1000;

  return {
    after: new Date(startMs - 30 * 60 * 1000).toISOString(),
    before: new Date(endMs + 30 * 60 * 1000).toISOString(),
    startMs,
    endMs,
  };
}

function parseActivityRunsResponse(data: unknown): ActivityRun[] {
  if (Array.isArray(data)) {
    return data as ActivityRun[];
  }

  if (data && typeof data === "object") {
    const record = data as { value?: ActivityRun[] };
    if (Array.isArray(record.value)) {
      return record.value;
    }
  }

  return [];
}

function extractContinuationToken(data: unknown): string | undefined {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return undefined;
  }

  const token = (data as { continuationToken?: unknown }).continuationToken;
  if (typeof token === "string" && token.length > 0) {
    return token;
  }

  return undefined;
}

async function queryActivityRunsAtUrl(
  url: string,
  token: string,
  after: string,
  before: string
): Promise<ActivityRun[]> {
  const activities: ActivityRun[] = [];
  let continuationToken: string | undefined;

  do {
    const body: Record<string, unknown> = {
      filters: [],
      orderBy: [{ orderBy: "ActivityRunStart", order: "DESC" }],
      lastUpdatedAfter: after,
      lastUpdatedBefore: before,
    };
    if (continuationToken) body.continuationToken = continuationToken;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("Fabric queryactivityruns error:", response.status, url, errText);
      return [];
    }

    const data: unknown = await response.json();
    activities.push(...parseActivityRunsResponse(data));
    continuationToken = extractContinuationToken(data);
  } while (continuationToken);

  return activities;
}

async function queryActivityRuns(
  workspaceId: string,
  pipelineRunId: string,
  token: string,
  after: string,
  before: string
): Promise<ActivityRun[]> {
  const url = `https://api.fabric.microsoft.com/v1/workspaces/${workspaceId}/datapipelines/pipelineruns/${pipelineRunId}/queryactivityruns`;
  const activities = await queryActivityRunsAtUrl(url, token, after, before);
  if (activities.length > 0) {
    console.log("Pipeline output: activity runs found:", activities.length);
  }
  return activities;
}

function isPipelineNotebookJob(jobType: string | undefined): boolean {
  return jobType ? /pipelinerunnotebook|runnotebook/i.test(jobType) && /pipeline/i.test(jobType) : false;
}

async function fetchExitValueFromNotebookJob(
  workspaceId: string,
  notebookId: string,
  runId: string,
  token: string,
  jobType?: string
): Promise<string | null> {
  const urls = [
    `https://api.fabric.microsoft.com/v1/workspaces/${workspaceId}/notebooks/${notebookId}/jobs/execute/instances/${runId}?beta=true`,
    `https://api.fabric.microsoft.com/v1/workspaces/${workspaceId}/items/${notebookId}/jobs/instances/${runId}`,
    `https://api.fabric.microsoft.com/v1/workspaces/${workspaceId}/notebooks/${notebookId}/jobs/instances/${runId}`,
  ];

  if (jobType) {
    urls.unshift(
      `https://api.fabric.microsoft.com/v1/workspaces/${workspaceId}/items/${notebookId}/jobs/${jobType}/instances/${runId}`
    );
  }

  urls.push(
    `https://api.fabric.microsoft.com/v1/workspaces/${workspaceId}/items/${notebookId}/jobs/PipelineRunNotebook/instances/${runId}`,
    `https://api.fabric.microsoft.com/v1/workspaces/${workspaceId}/items/${notebookId}/jobs/RunNotebook/instances/${runId}`
  );

  for (const url of urls) {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) continue;

    const data = (await response.json()) as { exitValue?: string };
    if (typeof data.exitValue === "string" && data.exitValue.length > 0) {
      console.log("Pipeline output: exitValue from", url);
      return data.exitValue;
    }
  }

  return null;
}

async function listNotebookJobInstances(
  workspaceId: string,
  notebookId: string,
  token: string
): Promise<NotebookJobInstance[]> {
  const url = `https://api.fabric.microsoft.com/v1/workspaces/${workspaceId}/items/${notebookId}/jobs/instances`;
  const instances: NotebookJobInstance[] = [];
  let continuationToken: string | undefined;

  do {
    const requestUrl = continuationToken
      ? `${url}?continuationToken=${encodeURIComponent(continuationToken)}`
      : url;

    const response = await fetch(requestUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      console.error(
        "Fabric list notebook jobs error:",
        response.status,
        await response.text()
      );
      return instances;
    }

    const data = (await response.json()) as {
      value?: NotebookJobInstance[];
      continuationToken?: string;
    };

    if (Array.isArray(data.value)) {
      instances.push(...data.value);
    }

    continuationToken = data.continuationToken;
  } while (continuationToken);

  console.log(
    "Pipeline output: notebook job instances listed:",
    instances.length
  );

  return instances;
}

async function fetchExitValueFromRecentNotebookJobs(
  workspaceId: string,
  notebookId: string,
  token: string,
  windowStart?: string,
  windowEnd?: string
): Promise<string | null> {
  const window = buildTimeWindow(windowStart, windowEnd);
  const instances = await listNotebookJobInstances(workspaceId, notebookId, token);

  const recentCutoff = Date.now() - 20 * 60 * 1000;
  const inPipelineWindow = (job: NotebookJobInstance) => {
    if (!job.startTimeUtc) return false;
    const started = parseFabricUtc(job.startTimeUtc);
    return (
      started >= window.startMs - 2 * 60 * 1000 &&
      started <= window.endMs + 5 * 60 * 1000
    );
  };

  const pipelineJobs = instances
    .filter((job) => isSuccessStatus(job.status))
    .filter((job) => isPipelineNotebookJob(job.jobType))
    .filter(inPipelineWindow)
    .sort(
      (a, b) =>
        (b.startTimeUtc ? parseFabricUtc(b.startTimeUtc) : 0) -
        (a.startTimeUtc ? parseFabricUtc(a.startTimeUtc) : 0)
    );

  const fallbackJobs = instances
    .filter((job) => isSuccessStatus(job.status))
    .filter((job) => {
      if (!job.startTimeUtc) return true;
      return parseFabricUtc(job.startTimeUtc) >= recentCutoff;
    })
    .sort(
      (a, b) =>
        (b.startTimeUtc ? parseFabricUtc(b.startTimeUtc) : 0) -
        (a.startTimeUtc ? parseFabricUtc(a.startTimeUtc) : 0)
    );

  const candidates = [...pipelineJobs, ...fallbackJobs].filter(
    (job, index, arr) =>
      arr.findIndex((other) => other.id === job.id) === index
  );

  console.log(
    "Pipeline output: notebook job candidates:",
    candidates.slice(0, 5).map((job) => ({
      id: job.id,
      type: job.jobType,
      status: job.status,
      start: job.startTimeUtc,
    }))
  );

  for (const job of candidates) {
    if (typeof job.exitValue === "string" && job.exitValue.length > 0) {
      return job.exitValue;
    }

    if (job.id) {
      const exitValue = await fetchExitValueFromNotebookJob(
        workspaceId,
        notebookId,
        job.id,
        token,
        job.jobType
      );
      if (exitValue) return exitValue;
    }
  }

  return null;
}

async function fetchFromActivityRuns(
  workspaceId: string,
  pipelineRunId: string,
  token: string,
  options: {
    windowStart?: string;
    windowEnd?: string;
    activityName?: string;
    notebookItemId?: string;
  }
): Promise<PipelineNotebookResult | null> {
  const primaryWindow = buildTimeWindow(options.windowStart, options.windowEnd);
  let activities = await queryActivityRuns(
    workspaceId,
    pipelineRunId,
    token,
    primaryWindow.after,
    primaryWindow.before
  );

  if (activities.length === 0) {
    const wideAfter = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const wideBefore = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    activities = await queryActivityRuns(
      workspaceId,
      pipelineRunId,
      token,
      wideAfter,
      wideBefore
    );
  }

  const activity = pickNotebookActivity(
    activities,
    options.activityName?.trim() || undefined
  );

  if (!activity) return null;

  let exitValue = extractExitValue(activity.output);

  if (!exitValue && options.notebookItemId) {
    const runId = extractNotebookRunId(activity.output);
    if (runId) {
      exitValue = await fetchExitValueFromNotebookJob(
        workspaceId,
        options.notebookItemId,
        runId,
        token,
        activity.activityType
      );
    }
  }

  if (!exitValue) return null;

  return resultFromExitValue(exitValue, activity.activityName);
}

export async function fetchPipelineNotebookOutput(
  workspaceId: string,
  pipelineRunId: string,
  token: string,
  options?: {
    windowStart?: string;
    windowEnd?: string;
    activityName?: string;
    notebookItemId?: string;
  }
): Promise<PipelineNotebookResult | null> {
  const notebookItemId = options?.notebookItemId?.trim();

  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) {
      await sleep(2500);
    }

    // Estrategia 1: leer exitValue del job del notebook (más fiable con SP)
    if (notebookItemId) {
      const exitValue = await fetchExitValueFromRecentNotebookJobs(
        workspaceId,
        notebookItemId,
        token,
        options?.windowStart,
        options?.windowEnd
      );
      if (exitValue) {
        const parsed = resultFromExitValue(exitValue, "Notebook");
        if (parsed) return parsed;
      }
    }

    // Estrategia 2: actividades del pipeline
    const fromActivities = await fetchFromActivityRuns(
      workspaceId,
      pipelineRunId,
      token,
      options ?? {}
    );
    if (fromActivities) return fromActivities;
  }

  return null;
}
