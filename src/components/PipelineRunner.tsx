"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle, Loader2, Workflow, ChevronDown } from "lucide-react";
import {
  COMPANY_SECTIONS,
  PIPELINE_DEFINITIONS,
  PIPELINE_GROUPS,
  type PipelineKey,
} from "@/lib/fabric-pipelines";
import {
  clearPipelineSessionState,
  loadPipelineSessionState,
  savePipelineSessionState,
  type PipelineSessionStatus,
} from "@/lib/pipeline-session-state";

type JobStatus = PipelineSessionStatus;

type ClienteResumen = {
  cliente?: string;
  rfc?: string;
  rpu?: string;
  subtotal?: number | string;
  [key: string]: unknown;
};

const POLL_INTERVAL_MS = 4000;
const POLL_TIMEOUT_MS = 20 * 60 * 1000;
const POLL_ERROR_FAIL_THRESHOLD = 12;

function formatElapsed(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m} min ${s} s` : `${s} s`;
}

function statusLabel(fabricStatus: string | undefined) {
  switch (fabricStatus) {
    case "Queued":
      return "En cola en Fabric — esperando turno...";
    case "NotStarted":
      return "Job enviado — iniciando pipeline...";
    case "InProgress":
    case "Running":
      return "Ejecutando pipeline en Fabric...";
    default:
      return "Procesando pipeline en Fabric...";
  }
}

function formatSubtotal(value: number | string | undefined) {
  if (value === undefined || value === null || value === "") return "-";
  const num = typeof value === "number" ? value : Number(value);
  if (Number.isNaN(num)) return String(value);
  return num.toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function ClientesTable({
  clientes,
  total,
  activityName,
}: {
  clientes: ClienteResumen[];
  total: number;
  activityName?: string;
}) {
  if (clientes.length === 0) {
    return (
      <p style={{ margin: 0, fontSize: "0.9rem", color: "var(--color-text-secondary)" }}>
        El pipeline terminó sin clientes por procesar (total: 0).
      </p>
    );
  }

  return (
    <div
      style={{
        marginTop: "4px",
        border: "1px solid var(--color-border)",
        borderRadius: "var(--radius-md)",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "12px 16px",
          backgroundColor: "rgba(14, 110, 56, 0.05)",
          borderBottom: "1px solid var(--color-border)",
          display: "flex",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
        }}
      >
        <span style={{ fontWeight: 600, color: "var(--color-primary-green)" }}>
          Clientes procesados: {total}
        </span>
        {activityName && (
          <span style={{ fontSize: "0.85rem", color: "var(--color-text-secondary)" }}>
            Actividad: {activityName}
          </span>
        )}
      </div>
      <div style={{ overflowX: "auto", maxHeight: "420px", overflowY: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
          <thead>
            <tr
              style={{
                borderBottom: "2px solid var(--color-border)",
                backgroundColor: "rgba(14, 110, 56, 0.03)",
                position: "sticky",
                top: 0,
              }}
            >
              <th style={thStyle}>Cliente</th>
              <th style={thStyle}>RFC</th>
              <th style={thStyle}>RPU</th>
              <th style={{ ...thStyle, textAlign: "right" }}>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {clientes.map((row, index) => (
              <tr
                key={`${row.rfc ?? row.cliente ?? index}-${index}`}
                style={{
                  borderBottom:
                    index === clientes.length - 1
                      ? "none"
                      : "1px solid var(--color-border)",
                }}
              >
                <td style={tdStyle}>{row.cliente ?? "-"}</td>
                <td style={{ ...tdStyle, fontFamily: "monospace", fontSize: "0.85rem" }}>
                  {row.rfc ?? "-"}
                </td>
                <td style={tdStyle}>{row.rpu ?? "-"}</td>
                <td style={{ ...tdStyle, textAlign: "right", fontWeight: 600 }}>
                  {formatSubtotal(row.subtotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const thStyle: CSSProperties = {
  padding: "12px 16px",
  color: "var(--color-primary-green)",
  fontWeight: 700,
  fontSize: "0.8rem",
  textTransform: "uppercase",
  letterSpacing: "0.05em",
  whiteSpace: "nowrap",
};

const tdStyle: CSSProperties = {
  padding: "12px 16px",
  fontSize: "0.9rem",
  color: "var(--color-text-primary)",
};

function StatusPanel({
  status,
  fabricStatus,
  elapsedSec,
  jobId,
  errorMsg,
  statusHint,
}: {
  status: JobStatus;
  fabricStatus: string | null;
  elapsedSec: number;
  jobId: string | null;
  errorMsg: string | null;
  statusHint: string | null;
}) {
  if (status === "NotStarted") return null;

  const isRunning = status === "InProgress";

  return (
    <div
      style={{
        padding: "16px",
        borderRadius: "8px",
        backgroundColor: isRunning ? "rgba(245, 158, 11, 0.08)" : "var(--color-bg-base)",
        border: isRunning
          ? "1px solid rgba(245, 158, 11, 0.35)"
          : "1px solid var(--color-border)",
        display: "flex",
        alignItems: "center",
        gap: "12px",
      }}
    >
      {isRunning && <Loader2 className="animate-spin" color="var(--color-warning)" />}
      {status === "Completed" && <CheckCircle2 color="var(--color-success)" />}
      {status === "Failed" && <XCircle color="var(--color-error)" />}

      <div style={{ display: "flex", flexDirection: "column" }}>
        <span style={{ fontWeight: 600 }}>
          {isRunning && statusLabel(fabricStatus ?? undefined)}
          {status === "Completed" && "¡Pipeline completado con éxito!"}
          {status === "Failed" && "Falló la ejecución del pipeline."}
        </span>
        {isRunning && (
          <span style={{ fontSize: "0.85rem", color: "var(--color-text-secondary)" }}>
            Tiempo transcurrido: {formatElapsed(elapsedSec)}
            {fabricStatus && ` · Estado Fabric: ${fabricStatus}`}
          </span>
        )}
        {isRunning && statusHint && (
          <span style={{ fontSize: "0.85rem", color: "var(--color-warning)", marginTop: "4px" }}>
            {statusHint}
          </span>
        )}
        {jobId && (
          <span style={{ fontSize: "0.85rem", color: "var(--color-text-secondary)" }}>
            Job ID: {jobId}
          </span>
        )}
        {errorMsg && status === "Failed" && (
          <span style={{ fontSize: "0.85rem", color: "var(--color-error)", marginTop: "4px" }}>
            {errorMsg}
          </span>
        )}
      </div>
    </div>
  );
}

function TimbradoConfirmDialog({
  open,
  onConfirm,
  onBack,
}: {
  open: boolean;
  onConfirm: () => void;
  onBack: () => void;
}) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="timbrado-confirm-title"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        backgroundColor: "rgba(15, 23, 42, 0.45)",
      }}
      onClick={onBack}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "420px",
          backgroundColor: "var(--color-bg-surface)",
          borderRadius: "var(--radius-lg)",
          border: "1px solid var(--color-border)",
          boxShadow: "var(--shadow-md)",
          padding: "28px 24px",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h4
          id="timbrado-confirm-title"
          style={{
            margin: "0 0 8px 0",
            fontSize: "1.15rem",
            fontWeight: 700,
            color: "var(--color-primary-green)",
            textAlign: "center",
          }}
        >
          ¿Estás seguro de timbrar facturas?
        </h4>
        <p
          style={{
            margin: "0 0 24px 0",
            fontSize: "0.9rem",
            color: "var(--color-text-secondary)",
            textAlign: "center",
          }}
        >
          Esta acción iniciará el proceso de timbrado en Fabric.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <button
            type="button"
            onClick={onConfirm}
            style={{
              width: "100%",
              padding: "12px 16px",
              fontSize: "0.95rem",
              fontWeight: 600,
              borderRadius: "var(--radius-md)",
              border: "2px solid var(--color-primary-green)",
              backgroundColor: "var(--color-primary-green)",
              color: "#ffffff",
              cursor: "pointer",
            }}
          >
            Sí, timbrar
          </button>
          <button
            type="button"
            onClick={onBack}
            style={{
              width: "100%",
              padding: "12px 16px",
              fontSize: "0.95rem",
              fontWeight: 600,
              borderRadius: "var(--radius-md)",
              border: "2px solid var(--color-border)",
              backgroundColor: "var(--color-bg-surface)",
              color: "var(--color-text-primary)",
              cursor: "pointer",
            }}
          >
            Regresar
          </button>
        </div>
      </div>
    </div>
  );
}

function PipelineCard({
  pipelineKey,
  title,
  description,
}: {
  pipelineKey: PipelineKey;
  title: string;
  description: string;
}) {
  const [status, setStatus] = useState<JobStatus>("NotStarted");
  const [jobId, setJobId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fabricStatus, setFabricStatus] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [clientes, setClientes] = useState<ClienteResumen[]>([]);
  const [total, setTotal] = useState(0);
  const [activityName, setActivityName] = useState<string | null>(null);
  const [outputError, setOutputError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [showTimbradoDialog, setShowTimbradoDialog] = useState(false);
  const [statusHint, setStatusHint] = useState<string | null>(null);

  const [isLaunching, setIsLaunching] = useState(false);

  const router = useRouter();
  const isRunning = status === "InProgress";
  const requiresTimbradoConfirmation = pipelineKey === "secondary";
  const isBusy = isRunning || isLaunching;

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const runLockRef = useRef(false);
  const pollErrorCountRef = useRef(0);

  const stopPolling = useCallback(() => {
    if (pollRef.current) clearInterval(pollRef.current);
    if (elapsedRef.current) clearInterval(elapsedRef.current);
    pollRef.current = null;
    elapsedRef.current = null;
  }, []);

  useEffect(() => () => stopPolling(), [stopPolling]);

  useEffect(() => {
    if (status !== "InProgress") {
      runLockRef.current = false;
    }
  }, [status]);

  useEffect(() => {
    const saved = loadPipelineSessionState(pipelineKey);
    if (saved && saved.status !== "NotStarted") {
      const fabricDone = saved.fabricStatus?.toLowerCase();
      const recoveredStatus =
        fabricDone === "failed" || fabricDone === "cancelled"
          ? "Failed"
          : fabricDone === "completed"
            ? "Completed"
            : saved.status;

      setStatus(recoveredStatus);
      setJobId(saved.jobId);
      setErrorMsg(
        recoveredStatus === "Failed"
          ? saved.errorMsg || "La ejecución falló en Fabric."
          : saved.errorMsg
      );
      setFabricStatus(saved.fabricStatus);
      setStartedAt(saved.startedAt);
      startedAtRef.current = saved.startedAt;
      setClientes(saved.clientes);
      setTotal(saved.total);
      setActivityName(saved.activityName);
      setOutputError(saved.outputError);
      if (saved.startedAt) {
        setElapsedSec(Math.floor((Date.now() - saved.startedAt) / 1000));
      }
    }
    setHydrated(true);
  }, [pipelineKey]);

  useEffect(() => {
    if (!hydrated) return;
    if (status === "NotStarted" && !jobId) {
      clearPipelineSessionState(pipelineKey);
      return;
    }
    savePipelineSessionState(pipelineKey, {
      status,
      jobId,
      errorMsg,
      fabricStatus,
      startedAt,
      clientes,
      total,
      activityName,
      outputError,
    });
  }, [
    hydrated,
    pipelineKey,
    status,
    jobId,
    errorMsg,
    fabricStatus,
    startedAt,
    clientes,
    total,
    activityName,
    outputError,
  ]);

  const pollStatus = useCallback(
    (currentJobId: string, resumeStartedAt?: number) => {
      stopPolling();
      pollErrorCountRef.current = 0;
      setStatusHint(null);

      const jobStartedAt = resumeStartedAt ?? Date.now();
      startedAtRef.current = jobStartedAt;
      setStartedAt(jobStartedAt);
      setElapsedSec(Math.floor((Date.now() - jobStartedAt) / 1000));

      elapsedRef.current = setInterval(() => {
        setElapsedSec(Math.floor((Date.now() - jobStartedAt) / 1000));
      }, 1000);

      const checkOnce = async () => {
        try {
          const res = await fetch(
            `/api/job-status?jobId=${currentJobId}&itemType=pipeline&pipelineKey=${pipelineKey}`
          );
          const data = await res.json();

          const fabricStatusValue = (
            typeof data.status === "string" ? data.status : undefined
          ) as string | undefined;
          const normalizedStatus = fabricStatusValue?.toLowerCase();
          const transientError =
            (!res.ok || (data.error && !fabricStatusValue)) &&
            normalizedStatus !== "failed" &&
            normalizedStatus !== "cancelled" &&
            normalizedStatus !== "completed";

          if (transientError) {
            pollErrorCountRef.current += 1;
            setStatus("InProgress");
            setErrorMsg(null);
            setStatusHint(
              "Consultando Fabric… si el pipeline sigue en el monitor, ignora este aviso."
            );

            if (pollErrorCountRef.current >= POLL_ERROR_FAIL_THRESHOLD) {
              setStatus("Failed");
              setStatusHint(null);
              setErrorMsg(
                data.error ||
                  "No se pudo confirmar el estado con Fabric. Revisa el Monitoring hub."
              );
              stopPolling();
            }
            return;
          }

          pollErrorCountRef.current = 0;
          setStatusHint(null);

          if (fabricStatusValue) setFabricStatus(fabricStatusValue);

          if (normalizedStatus === "completed") {
            setStatus("Completed");
            setErrorMsg(null);
            if (data.pipelineOutput) {
              setClientes(data.pipelineOutput.clientes);
              setTotal(data.pipelineOutput.total);
              setActivityName(data.pipelineOutput.activityName ?? "Notebook");
              setOutputError(null);
            } else if (data.pipelineOutputError) {
              setOutputError(data.pipelineOutputError);
            }
            stopPolling();
          } else if (
            normalizedStatus === "failed" ||
            normalizedStatus === "cancelled"
          ) {
            setStatus("Failed");
            setErrorMsg(
              data.error ||
                data.details?.failureReason?.message ||
                (normalizedStatus === "cancelled"
                  ? "La ejecución fue cancelada en Fabric."
                  : "La ejecución falló en Fabric.")
            );
            stopPolling();
          } else {
            setStatus("InProgress");
            setErrorMsg(null);
            if (Date.now() - jobStartedAt > POLL_TIMEOUT_MS) {
              setStatus("Failed");
              setErrorMsg(
                `Tiempo de espera agotado. Estado: "${fabricStatusValue ?? "desconocido"}". Revisa el monitor de Fabric.`
              );
              stopPolling();
            }
          }
        } catch {
          pollErrorCountRef.current += 1;
          setStatus("InProgress");
          setStatusHint("Reintentando conexión con el portal…");
          if (pollErrorCountRef.current >= POLL_ERROR_FAIL_THRESHOLD) {
            setStatus("Failed");
            setStatusHint(null);
            setErrorMsg("No se pudo consultar el estado del pipeline.");
            stopPolling();
          }
        }
      };

      void checkOnce();
      pollRef.current = setInterval(() => void checkOnce(), POLL_INTERVAL_MS);
    },
    [pipelineKey, stopPolling]
  );

  useEffect(() => {
    // Solo reanuda polling si quedó InProgress (p. ej. al recargar la página).
    // NO reabrir Failed/Completed: eso hacía que un Failed real se quedara
    // en "Ejecutando..." en bucle.
    if (!hydrated || !jobId || pollRef.current) return;
    if (status !== "InProgress") return;
    pollStatus(jobId, startedAtRef.current ?? undefined);
  }, [hydrated, status, jobId, startedAt, pollStatus]);

  const clearResult = useCallback(() => {
    stopPolling();
    runLockRef.current = false;
    pollErrorCountRef.current = 0;
    setStatus("NotStarted");
    setJobId(null);
    setErrorMsg(null);
    setFabricStatus(null);
    setStatusHint(null);
    setElapsedSec(0);
    setStartedAt(null);
    startedAtRef.current = null;
    setClientes([]);
    setTotal(0);
    setActivityName(null);
    setOutputError(null);
    clearPipelineSessionState(pipelineKey);
  }, [pipelineKey, stopPolling]);

  const handleRun = async () => {
    if (runLockRef.current || isRunning || isLaunching) return;
    runLockRef.current = true;
    setIsLaunching(true);

    stopPolling();
    pollErrorCountRef.current = 0;
    setStatusHint(null);
    setStatus("InProgress");
    setErrorMsg(null);
    setJobId(null);
    setFabricStatus(null);
    setClientes([]);
    setTotal(0);
    setActivityName(null);
    setOutputError(null);

    try {
      const res = await fetch("/api/run-pipeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pipelineKey }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo iniciar el pipeline.");
      }

      setJobId(data.jobId);
      pollStatus(data.jobId);
    } catch (err: unknown) {
      runLockRef.current = false;
      setIsLaunching(false);
      setStatus("Failed");
      setErrorMsg(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setIsLaunching(false);
    }
  };

  const handleExecuteClick = () => {
    if (isBusy) return;
    if (requiresTimbradoConfirmation && !isBusy) {
      setShowTimbradoDialog(true);
      return;
    }
    void handleRun();
  };

  const handleTimbradoConfirm = () => {
    if (isBusy) return;
    setShowTimbradoDialog(false);
    void handleRun();
  };

  const handleTimbradoBack = () => {
    setShowTimbradoDialog(false);
    router.push("/");
  };

  return (
    <div className="card animate-fade-in">
      <TimbradoConfirmDialog
        open={showTimbradoDialog}
        onConfirm={handleTimbradoConfirm}
        onBack={handleTimbradoBack}
      />
      <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        <div>
          <h3
            style={{
              margin: "0 0 6px 0",
              fontSize: "1.1rem",
              fontWeight: 700,
              color: "var(--color-primary-green)",
            }}
          >
            {title}
          </h3>
          <p
            style={{
              margin: 0,
              fontSize: "0.9rem",
              color: "var(--color-text-secondary)",
            }}
          >
            {description}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExecuteClick}
          disabled={isBusy}
          style={{
            width: "100%",
            padding: "12px 16px",
            fontSize: "0.95rem",
            fontWeight: 600,
            borderRadius: "var(--radius-md)",
            border: "2px solid var(--color-primary-green)",
            backgroundColor: isBusy
              ? "var(--color-bg-base)"
              : "var(--color-bg-surface)",
            color: "var(--color-primary-green)",
            cursor: isBusy ? "not-allowed" : "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "10px",
          }}
        >
          {isBusy ? (
            <>
              <Loader2 className="animate-spin" size={20} />
              Ejecutando...
            </>
          ) : (
            <>
              <Workflow size={20} />
              Ejecutar
            </>
          )}
        </button>

        <StatusPanel
          status={status}
          fabricStatus={fabricStatus}
          elapsedSec={elapsedSec}
          jobId={jobId}
          errorMsg={errorMsg}
          statusHint={statusHint}
        />

        {(status !== "NotStarted" || jobId) && (
          <button
            type="button"
            onClick={clearResult}
            style={{
              alignSelf: "flex-start",
              padding: "6px 12px",
              fontSize: "0.85rem",
              fontWeight: 500,
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--color-border)",
              backgroundColor: "var(--color-bg-surface)",
              color: "var(--color-text-secondary)",
              cursor: "pointer",
            }}
          >
            {isBusy ? "Detener / Limpiar" : "Limpiar resultado"}
          </button>
        )}

        {status === "Completed" && outputError && clientes.length === 0 && (
          <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--color-warning)" }}>
            {outputError}
          </p>
        )}

        {status === "Completed" && (clientes.length > 0 || (activityName && !outputError)) && (
          <ClientesTable
            clientes={clientes}
            total={total}
            activityName={activityName ?? undefined}
          />
        )}
      </div>
    </div>
  );
}

function PipelineGroupDropdown({
  title,
  pipelines,
  defaultOpen = true,
}: {
  title: string;
  pipelines: {
    key: PipelineKey;
    title: string;
    description: string;
  }[];
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div
      style={{
        border: "1px solid var(--color-border)",
        borderRadius: "var(--radius-md)",
        backgroundColor: "var(--color-bg-surface)",
        overflow: "hidden",
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          padding: "14px 16px",
          border: "none",
          background: "transparent",
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <span
          style={{
            fontSize: "1.05rem",
            fontWeight: 650,
            color: "var(--color-text-primary)",
          }}
        >
          {title}
        </span>
        <ChevronDown
          size={20}
          color="var(--color-text-secondary)"
          style={{
            flexShrink: 0,
            transition: "transform 0.2s ease",
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
          }}
        />
      </button>

      {open && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "16px",
            padding: "0 16px 16px 16px",
            borderTop: "1px solid var(--color-border)",
            paddingTop: "16px",
          }}
        >
          {pipelines.length === 0 ? (
            <p
              style={{
                margin: 0,
                fontSize: "0.9rem",
                color: "var(--color-text-secondary)",
              }}
            >
              Aún no hay pipelines en este grupo.
            </p>
          ) : (
            pipelines.map((pipeline) => (
              <PipelineCard
                key={pipeline.key}
                pipelineKey={pipeline.key}
                title={pipeline.title}
                description={pipeline.description}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default function PipelineRunner() {
  return (
    <div
      className="company-columns"
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: "32px",
        alignItems: "start",
      }}
    >
      {COMPANY_SECTIONS.map((section) => {
        const companyPipelines = PIPELINE_DEFINITIONS.filter(
          (pipeline) => pipeline.company === section.key
        );

        return (
          <section
            key={section.key}
            style={{ display: "flex", flexDirection: "column", gap: "20px" }}
          >
            <div
              style={{
                borderBottom: "2px solid var(--color-border)",
                paddingBottom: "10px",
              }}
            >
              <h2
                style={{
                  margin: 0,
                  fontSize: "1.35rem",
                  fontWeight: 700,
                  color: "var(--color-primary-green)",
                }}
              >
                {section.title}
              </h2>
            </div>

            {PIPELINE_GROUPS.filter(
              (group) =>
                !group.companies || group.companies.includes(section.key)
            ).map((group) => {
              const pipelines = companyPipelines
                .filter((pipeline) => pipeline.group === group.key)
                .sort((a, b) => a.order - b.order);

              return (
                <PipelineGroupDropdown
                  key={`${section.key}-${group.key}`}
                  title={group.title}
                  defaultOpen={section.key === "suministro" && group.key === "facturas"}
                  pipelines={pipelines.map((pipeline) => ({
                    key: pipeline.key,
                    title: pipeline.title,
                    description: pipeline.description,
                  }))}
                />
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
