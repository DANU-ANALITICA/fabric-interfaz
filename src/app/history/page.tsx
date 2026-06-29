import type { CSSProperties } from "react";
import { prisma } from "@/lib/prisma";
import { pipelineTitleFromParamFile } from "@/lib/fabric-pipelines";
import { syncRecentPipelineRuns } from "@/lib/sync-pipeline-run-status";

function statusLabel(status: string) {
  switch (status) {
    case "Completed":
      return "Completado";
    case "Failed":
      return "Fallido";
    case "InProgress":
      return "En Progreso";
    case "NotStarted":
      return "Sin confirmar";
    case "Cancelled":
      return "Cancelado";
    default:
      return status;
  }
}

export default async function HistoryPage() {
  const runs = await prisma.pipelineRun.findMany({
    include: { user: true },
    orderBy: { createdAt: "desc" },
  });

  await syncRecentPipelineRuns(runs);

  const updatedRuns = await prisma.pipelineRun.findMany({
    include: { user: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div
      style={{
        maxWidth: "1500px",
        margin: "0 auto",
        width: "100%",
        padding: "24px 0 60px 0",
      }}
      className="animate-fade-in"
    >
      <div style={{ marginBottom: "32px" }}>
        <h1
          style={{
            fontSize: "2.25rem",
            fontWeight: 800,
            color: "var(--color-primary-green)",
            marginBottom: "8px",
          }}
        >
          Historial de Ejecuciones
        </h1>
        <p style={{ color: "var(--color-text-secondary)", fontSize: "1rem" }}>
          Monitorea y revisa todas las corridas anteriores de tu pipeline de Fabric.
          Los estados se sincronizan con Fabric al abrir esta página.
        </p>
      </div>

      {updatedRuns.length === 0 ? (
        <div
          style={{
            backgroundColor: "var(--color-bg-surface)",
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius-lg)",
            padding: "48px 24px",
            textAlign: "center",
            boxShadow: "var(--shadow-sm)",
          }}
        >
          <p style={{ color: "var(--color-text-secondary)", fontSize: "1.1rem" }}>
            No se ha ejecutado ningún pipeline todavía.
          </p>
        </div>
      ) : (
        <div
          style={{
            backgroundColor: "var(--color-bg-surface)",
            border: "1px solid var(--color-border)",
            borderTop: "4px solid var(--color-primary-green)",
            borderRadius: "var(--radius-lg)",
            boxShadow: "var(--shadow-md)",
            overflow: "hidden",
          }}
        >
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
              <thead>
                <tr
                  style={{
                    borderBottom: "2px solid var(--color-border)",
                    backgroundColor: "rgba(14, 110, 56, 0.03)",
                  }}
                >
                  <th style={thStyle}>ID de Trabajo (Job)</th>
                  <th style={thStyle}>Pipeline</th>
                  <th style={thStyle}>Estado</th>
                  <th style={thStyle}>Detalle</th>
                  <th style={thStyle}>Fecha Ejecución</th>
                </tr>
              </thead>
              <tbody>
                {updatedRuns.map((run, index) => {
                  const status = run.status;
                  const pipelineName = pipelineTitleFromParamFile(run.paramFile);

                  return (
                    <tr
                      key={run.id}
                      style={{
                        borderBottom:
                          index === updatedRuns.length - 1
                            ? "none"
                            : "1px solid var(--color-border)",
                      }}
                    >
                      <td style={tdStyleMono}>{run.jobId || run.id}</td>
                      <td style={tdStyle}>{pipelineName}</td>
                      <td style={{ padding: "16px 20px" }}>
                        <StatusBadge status={status} />
                      </td>
                      <td
                        style={{
                          padding: "16px 20px",
                          fontSize: "0.85rem",
                          color: "var(--color-text-secondary)",
                          maxWidth: "360px",
                        }}
                      >
                        {status === "Failed" && run.errorMsg ? (
                          <span title={run.errorMsg}>{run.errorMsg}</span>
                        ) : status === "NotStarted" && !run.jobId ? (
                          "No llegó a iniciarse en Fabric (sin Job ID)."
                        ) : (
                          "-"
                        )}
                      </td>
                      <td style={tdStyleMuted}>
                        {new Date(run.createdAt).toLocaleString("es-ES", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const label = statusLabel(status);
  const isCompleted = status === "Completed";
  const isFailed = status === "Failed";
  const isInProgress = status === "InProgress";

  return (
    <span
      style={{
        padding: "6px 12px",
        borderRadius: "var(--radius-full)",
        fontSize: "0.8rem",
        fontWeight: 700,
        textTransform: "uppercase",
        letterSpacing: "0.025em",
        backgroundColor: isCompleted
          ? "rgba(16, 185, 129, 0.12)"
          : isFailed
            ? "rgba(239, 68, 68, 0.12)"
            : isInProgress
              ? "rgba(245, 158, 11, 0.12)"
              : "rgba(100, 116, 139, 0.12)",
        color: isCompleted
          ? "#065f46"
          : isFailed
            ? "#991b1b"
            : isInProgress
              ? "#92400e"
              : "#334155",
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
      }}
    >
      <span
        style={{
          width: "6px",
          height: "6px",
          borderRadius: "50%",
          backgroundColor: isCompleted
            ? "#10b981"
            : isFailed
              ? "#ef4444"
              : isInProgress
                ? "#f59e0b"
                : "#64748b",
        }}
      />
      {label}
    </span>
  );
}

const thStyle: CSSProperties = {
  padding: "16px 20px",
  color: "var(--color-primary-green)",
  fontWeight: 700,
  fontSize: "0.85rem",
  textTransform: "uppercase",
  letterSpacing: "0.05em",
};

const tdStyle: CSSProperties = {
  padding: "16px 20px",
  fontSize: "0.95rem",
  color: "var(--color-text-primary)",
};

const tdStyleMono: CSSProperties = {
  ...tdStyle,
  fontFamily: "monospace",
  fontSize: "0.85rem",
  fontWeight: 500,
};

const tdStyleMuted: CSSProperties = {
  padding: "16px 20px",
  fontSize: "0.9rem",
  color: "var(--color-text-secondary)",
};
