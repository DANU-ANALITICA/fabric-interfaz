import { buildRunNotebookPayload } from "@/lib/fabric-payload";
import { getFabricToken, parseFabricJobId } from "@/lib/fabric-auth";

const MAX_JSON_CHARS = 350_000;

export const COMPLEMENTO_DESTINOS = {
  "suministro-cenace": { notebook: "SM", carpeta: "ComplementosPago_SM", marker: "complemento-sm-cenace" },
  "suministro-terceros": { notebook: "SM", carpeta: "ComplementosPago_SM_Terceros", marker: "complemento-sm-terceros" },
  "generacion-cenace": { notebook: "SG", carpeta: "ComplementosPago_SG", marker: "complemento-sg-cenace" },
  "generacion-terceros": { notebook: "SG", carpeta: "ComplementosPago_SG_Terceros", marker: "complemento-sg-terceros" },
} as const;

/** prueba = notebooks *_PRUEBA; produccion = notebooks *_PROD (botón Timbrado). */
export type ComplementoModo = "prueba" | "produccion";

const MODO_ENV_SUFFIX: Record<ComplementoModo, string> = { prueba: "PRUEBA", produccion: "PROD" };
const MODO_MARKER_SUFFIX: Record<ComplementoModo, string> = { prueba: "prueba", produccion: "prod" };

export function complementoNotebookEnv(destino: ComplementoDestino, modo: ComplementoModo) {
  return `FABRIC_NOTEBOOK_COMPLEMENTO_${COMPLEMENTO_DESTINOS[destino].notebook}_CENACE_${MODO_ENV_SUFFIX[modo]}`;
}

export function complementoMarker(destino: ComplementoDestino, modo: ComplementoModo) {
  return `[Notebook: ${COMPLEMENTO_DESTINOS[destino].marker}-${MODO_MARKER_SUFFIX[modo]}]`;
}

export type ComplementoDestino = keyof typeof COMPLEMENTO_DESTINOS;

export class ComplementoInputError extends Error {}

export function isComplementoDestino(value: unknown): value is ComplementoDestino {
  return typeof value === "string" && value in COMPLEMENTO_DESTINOS;
}

export function complementoNotebookId(destino: ComplementoDestino, modo: ComplementoModo) {
  const notebookId = process.env[complementoNotebookEnv(destino, modo)]?.trim();
  return notebookId || null;
}

function isComplemento(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  const receptor = row.NombreReceptor ?? row.RfcReceptor;
  return Array.isArray(row.detalleDocumentos) && (typeof receptor === "string" || typeof receptor === "number");
}

export function complementosParaEnvio(payload: unknown) {
  const items = Array.isArray(payload) ? payload : [payload];
  if (items.length === 0 || items.some((item) => !isComplemento(item))) {
    throw new ComplementoInputError("El JSON no tiene la forma de un complemento de pago.");
  }
  const json = JSON.stringify(items.length === 1 ? items[0] : items);
  if (json.length > MAX_JSON_CHARS) {
    throw new ComplementoInputError("El JSON es demasiado grande para el notebook. Marca menos filas.");
  }
  return { json, total: items.length };
}

export async function startComplementoNotebook(
  payloadJson: string,
  destino: ComplementoDestino,
  modo: ComplementoModo
) {
  const workspaceId = process.env.FABRIC_WORKSPACE_ID;
  const notebookId = complementoNotebookId(destino, modo);
  const config = COMPLEMENTO_DESTINOS[destino];
  if (!workspaceId || !notebookId) {
    const tipo = modo === "produccion" ? "de timbrado (PROD)" : "de prueba";
    throw new Error(
      `Falta ${complementoNotebookEnv(destino, modo)} en .env. El notebook ${tipo} todavía no está registrado en Fabric.`
    );
  }

  const token = await getFabricToken();
  const url = `https://api.fabric.microsoft.com/v1/workspaces/${workspaceId}/items/${notebookId}/jobs/instances?jobType=RunNotebook`;
  const body = buildRunNotebookPayload({
    payload_b64: Buffer.from(payloadJson, "utf8").toString("base64"),
    carpeta_sharepoint: config.carpeta,
  });

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errData = await response.text();
    let message = `Fabric no pudo iniciar el notebook (${response.status}).`;
    try {
      const parsed = JSON.parse(errData) as { message?: string };
      if (parsed.message) message = parsed.message;
    } catch {
      if (errData.trim()) message = errData.slice(0, 500);
    }
    throw new Error(message);
  }

  let jobId = parseFabricJobId(response);
  if (jobId === "unknown") {
    try {
      const data = (await response.json()) as { id?: string; jobInstanceId?: string };
      jobId = data.id || data.jobInstanceId || "unknown";
    } catch {
      jobId = "unknown";
    }
  }

  return { jobId, notebookId };
}

type NotebookJob = {
  status?: string;
  failureReason?: { message?: string } | string | null;
  exitValue?: string;
  properties?: { exitValue?: string } | null;
};

/** El endpoint beta de notebooks devuelve el exitValue dentro de `properties`. */
function jobExitValue(job: NotebookJob | null) {
  return job?.exitValue || job?.properties?.exitValue || null;
}

export async function readComplementoJob(
  jobId: string,
  destino: ComplementoDestino,
  modo: ComplementoModo
) {
  const workspaceId = process.env.FABRIC_WORKSPACE_ID;
  const notebookId = complementoNotebookId(destino, modo);
  if (!workspaceId || !notebookId) {
    throw new Error(`Falta ${complementoNotebookEnv(destino, modo)} en .env.`);
  }
  if (!/^[A-Za-z0-9-]+$/.test(jobId)) {
    throw new Error("El identificador del job no es válido.");
  }

  const token = await getFabricToken();
  const headers = { Authorization: `Bearer ${token}` };
  const urls = [
    `https://api.fabric.microsoft.com/v1/workspaces/${workspaceId}/items/${notebookId}/jobs/instances/${jobId}`,
    `https://api.fabric.microsoft.com/v1/workspaces/${workspaceId}/notebooks/${notebookId}/jobs/execute/instances/${jobId}?beta=true`,
  ];

  // Solo el endpoint beta trae el exitValue; el primero se usa para el estado.
  // Se consultan ambos mientras no aparezca el exitValue.
  let job: NotebookJob | null = null;
  for (const url of urls) {
    const response = await fetch(url, { headers });
    if (!response.ok) continue;
    const current = (await response.json()) as NotebookJob;
    job = { ...current, exitValue: jobExitValue(current) ?? jobExitValue(job) ?? undefined };
    if (job.exitValue) break;
  }

  if (!job) {
    throw new Error("No se pudo consultar el notebook en Fabric.");
  }

  const failure =
    typeof job.failureReason === "string"
      ? job.failureReason
      : job.failureReason?.message || null;

  let resumen: unknown = null;
  if (job.exitValue) {
    try {
      resumen = JSON.parse(job.exitValue);
    } catch {
      resumen = { mensaje: job.exitValue };
    }
  }

  return {
    jobId,
    status: job.status || "Unknown",
    failureReason: failure,
    resumen,
  };
}
