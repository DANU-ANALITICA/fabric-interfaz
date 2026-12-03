"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Copy, Download, RefreshCw, Send, Stamp } from "lucide-react";
import { buildComplementosPago } from "@/lib/complemento-pago";

type SqlSource = {
  id: string;
  displayName: string;
  type: "Warehouse" | "Lakehouse";
};

type SqlView = {
  schema: string;
  name: string;
};

type ViewRows = {
  columns: string[];
  rows: Record<string, unknown>[];
  limit: number;
  truncated: boolean;
};

const LIMITS = [50, 100, 200, 500];

const COMPANY_TABS = [
  { key: "suministro", title: "Suministro" },
  { key: "generacion", title: "Generación" },
] as const;

type CompanyTab = (typeof COMPANY_TABS)[number]["key"];

function companyOfView(name: string): CompanyTab | null {
  if (name.includes("_SM")) return "suministro";
  if (name.includes("_SG")) return "generacion";
  return null;
}

function viewLabel(name: string) {
  return name.endsWith("_Terceros") ? "Terceros" : "CENACE";
}

function viewKey(view: SqlView) {
  return `${view.schema}.${view.name}`;
}

function todayInput() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function formatCell(value: unknown) {
  if (value == null || value === "") return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

const EDITABLE_COLUMNS = new Set(["Pago", "Adeudo"]);

type AjusteFila = { Pago?: string; Adeudo?: string };

function aplicarAjuste(row: Record<string, unknown>, ajuste: AjusteFila | undefined) {
  if (!ajuste) return row;
  const next = { ...row };
  for (const column of ["Pago", "Adeudo"] as const) {
    const typed = ajuste[column];
    if (typed == null) continue;
    const number = Number(typed.trim().replace(",", "."));
    if (Number.isFinite(number)) next[column] = number;
  }
  return next;
}

type EnvioModo = "prueba" | "produccion";

const ENVIO_ENDPOINT: Record<EnvioModo, string> = {
  prueba: "/api/complementos/prueba",
  produccion: "/api/complementos/timbrado",
};

function destinoPrueba(company: CompanyTab, view: string) {
  const terceros = view.endsWith("_Terceros");
  if (company === "suministro" && view.endsWith(terceros ? "Vista_Interfaz_Complementos_SM_Terceros" : "Vista_Interfaz_Complementos_SM")) {
    return terceros ? "suministro-terceros" : "suministro-cenace";
  }
  if (company === "generacion" && view.endsWith(terceros ? "Vista_Interfaz_Complementos_SG_Terceros" : "Vista_Interfaz_Complementos_SG")) {
    return terceros ? "generacion-terceros" : "generacion-cenace";
  }
  return null;
}

function SerieFilter({
  options,
  value,
  disabled,
  onChange,
}: {
  options: string[];
  value: string[];
  disabled: boolean;
  onChange: (next: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const label = value.length === 0 ? "Todas" : value.join(", ");

  function toggle(item: string) {
    onChange(value.includes(item) ? value.filter((current) => current !== item) : [...value, item]);
  }

  return (
    <div className="input-group" style={{ marginBottom: 0, position: "relative" }} ref={rootRef}>
      <label htmlFor="serie">Serie</label>
      <button
        id="serie"
        type="button"
        className="serie-trigger"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((current) => !current)}
      >
        <span>{label}</span>
      </button>
      {open ? (
        <div className="serie-menu" role="listbox" aria-multiselectable="true">
          <label>
            <input type="checkbox" checked={value.length === 0} onChange={() => onChange([])} />
            Todas
          </label>
          {options.map((item) => (
            <label key={item}>
              <input type="checkbox" checked={value.includes(item)} onChange={() => toggle(item)} />
              {item}
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function FabricViewExplorer() {
  const [sourceId, setSourceId] = useState("");
  const [views, setViews] = useState<SqlView[]>([]);
  const [company, setCompany] = useState<CompanyTab>("suministro");
  const [selectedView, setSelectedView] = useState("");
  const [limit, setLimit] = useState(100);
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [serie, setSerie] = useState<string[]>([]);
  const [series, setSeries] = useState<string[]>([]);
  const [fechaComplemento, setFechaComplemento] = useState(todayInput);
  const [table, setTable] = useState<ViewRows | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [loadingSources, setLoadingSources] = useState(true);
  const [loadingViews, setLoadingViews] = useState(false);
  const [loadingRows, setLoadingRows] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [enviandoPrueba, setEnviandoPrueba] = useState(false);
  const [pruebaJobId, setPruebaJobId] = useState<string | null>(null);
  const [pruebaDestino, setPruebaDestino] = useState<string | null>(null);
  const [envioModo, setEnvioModo] = useState<EnvioModo>("prueba");
  const [pruebaEstado, setPruebaEstado] = useState<string | null>(null);
  const [pruebaMensaje, setPruebaMensaje] = useState<string | null>(null);
  const [pruebaResumen, setPruebaResumen] = useState<ResumenNotebook | null>(null);
  const [ajustes, setAjustes] = useState<Record<number, AjusteFila>>({});
  const requestId = useRef(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/fabric-views");
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "No se pudieron cargar los orígenes.");
        if (cancelled) return;
        const nextSources = (data.sources ?? []) as SqlSource[];
        const warehouse = nextSources.find(
          (source) => source.type === "Warehouse" && source.displayName === "Data Warehouse"
        );
        if (!warehouse) {
          throw new Error("No se encontró el Data Warehouse con las vistas de complementos.");
        }
        setSourceId(warehouse.id);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Error al cargar orígenes.");
        }
      } finally {
        if (!cancelled) setLoadingSources(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!sourceId) return;
    let cancelled = false;
    requestId.current += 1;
    setLoadingViews(true);
    setViews([]);
    setSelectedView("");
    setTable(null);
    setSelected([]);
    setError(null);

    (async () => {
      try {
        const response = await fetch(`/api/fabric-views/catalog?itemId=${encodeURIComponent(sourceId)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "No se pudieron cargar las vistas.");
        if (cancelled) return;
        setViews((data.views ?? []) as SqlView[]);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Error al cargar vistas.");
        }
      } finally {
        if (!cancelled) setLoadingViews(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sourceId]);

  const companyViews = useMemo(
    () =>
      views
        .filter((view) => companyOfView(view.name) === company)
        .sort((a, b) => Number(a.name.endsWith("_Terceros")) - Number(b.name.endsWith("_Terceros"))),
    [views, company]
  );

  const selectedRows = useMemo(() => {
    if (!table) return [];
    return selected
      .filter((index) => index >= 0 && index < table.rows.length)
      .sort((a, b) => a - b)
      .map((index) => aplicarAjuste(table.rows[index], ajustes[index]));
  }, [ajustes, selected, table]);

  const complementos = useMemo(
    () => buildComplementosPago(selectedRows, fechaComplemento),
    [selectedRows, fechaComplemento]
  );

  const jsonText = useMemo(() => {
    if (complementos.length === 0) return "";
    const payload = complementos.length === 1 ? complementos[0] : complementos;
    return JSON.stringify(payload, null, 2);
  }, [complementos]);

  async function loadRows(
    view = selectedView,
    rowLimit = limit,
    desde = fechaDesde,
    hasta = fechaHasta,
    serieFiltro = serie
  ) {
    const match = views.find((item) => viewKey(item) === view);
    if (!sourceId || !match) return;
    const currentRequest = ++requestId.current;
    setLoadingRows(true);
    setError(null);
    setSelected([]);
    setAjustes({});
    try {
      const params = new URLSearchParams({
        itemId: sourceId,
        schema: match.schema,
        name: match.name,
        limit: String(rowLimit),
      });
      if (desde) params.set("fechaDesde", desde);
      if (hasta) params.set("fechaHasta", hasta);
      for (const item of serieFiltro) params.append("serie", item);
      const response = await fetch(`/api/fabric-views/rows?${params.toString()}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo leer la vista.");
      if (currentRequest !== requestId.current) return;
      setTable({
        columns: data.columns ?? [],
        rows: data.rows ?? [],
        limit: data.limit ?? rowLimit,
        truncated: Boolean(data.truncated),
      });
      setSeries(Array.isArray(data.series) ? data.series : []);
    } catch (loadError) {
      if (currentRequest !== requestId.current) return;
      setTable(null);
      setError(loadError instanceof Error ? loadError.message : "Error al leer la vista.");
    } finally {
      if (currentRequest === requestId.current) setLoadingRows(false);
    }
  }

  function toggleRow(index: number) {
    setSelected((current) =>
      current.includes(index) ? current.filter((item) => item !== index) : [...current, index]
    );
  }

  function toggleAll() {
    if (!table) return;
    setSelected((current) =>
      current.length === table.rows.length ? [] : table.rows.map((_, index) => index)
    );
  }

  async function copyJson() {
    await navigator.clipboard.writeText(jsonText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  function downloadJson() {
    const filename = `complemento-pago${fechaComplemento ? `-${fechaComplemento}` : ""}.json`;
    const blob = new Blob([jsonText], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  const allSelected = Boolean(table && table.rows.length > 0 && selected.length === table.rows.length);
  const destinoEnvio = destinoPrueba(company, selectedView);
  const puedeEnviarPrueba = Boolean(destinoEnvio);

  useEffect(() => {
    if (!pruebaJobId || !pruebaDestino || !enviandoPrueba) return;
    let cancelled = false;

    async function consultar() {
      try {
        const response = await fetch(
          `${ENVIO_ENDPOINT[envioModo]}?jobId=${pruebaJobId}&destino=${pruebaDestino}`
        );
        const data = await response.json();
        if (cancelled) return;
        if (!response.ok) throw new Error(data.error || "No se pudo consultar el notebook.");
        setPruebaEstado(data.status ?? null);
        const resumen = data.resumen as ResumenNotebook | null;
        if (resumen && typeof resumen === "object") {
          setPruebaResumen(resumen);
          setPruebaMensaje(
            `Total ${resumen.total ?? resumen.clientes?.length ?? 0} · procesados ${resumen.timbrados ?? 0} · omitidos ${resumen.omitidos ?? 0} · errores ${resumen.errores ?? 0}.`
          );
        } else if (data.status === "Completed") {
          setPruebaMensaje("El notebook terminó, pero Fabric no devolvió el resultado (exitValue).");
        } else if (data.failureReason) {
          setPruebaMensaje(String(data.failureReason));
        }
        if (["Completed", "Failed", "Cancelled"].includes(data.status)) {
          setEnviandoPrueba(false);
        }
      } catch (pollError) {
        if (cancelled) return;
        setPruebaMensaje(pollError instanceof Error ? pollError.message : "Error al consultar el notebook.");
        setEnviandoPrueba(false);
      }
    }

    void consultar();
    const timer = window.setInterval(() => void consultar(), 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [enviandoPrueba, envioModo, pruebaDestino, pruebaJobId]);

  async function enviarComplementos(modo: EnvioModo) {
    if (!destinoEnvio || complementos.length === 0) return;
    if (
      modo === "produccion" &&
      !window.confirm(
        `Vas a TIMBRAR en producción ${complementos.length === 1 ? "1 complemento" : `${complementos.length} complementos`} con FechaPago ${fechaComplemento}. ¿Continuar?`
      )
    ) {
      return;
    }
    const accion = modo === "produccion" ? "el timbrado" : "la prueba";
    setEnviandoPrueba(true);
    setEnvioModo(modo);
    setPruebaEstado("InProgress");
    setPruebaJobId(null);
    setPruebaResumen(null);
    setPruebaDestino(destinoEnvio);
    setPruebaMensaje(
      modo === "produccion"
        ? "Enviando el JSON al notebook de timbrado (PROD) en Fabric..."
        : "Enviando el JSON al notebook de Fabric..."
    );
    try {
      const payload = complementos.length === 1 ? complementos[0] : complementos;
      const response = await fetch(ENVIO_ENDPOINT[modo], {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destino: destinoEnvio,
          fechaComplemento,
          payload,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `No se pudo enviar ${accion}.`);
      setPruebaJobId(data.jobId);
      setPruebaMensaje("El notebook está corriendo en Fabric. Esto puede tardar unos minutos.");
    } catch (sendError) {
      setEnviandoPrueba(false);
      setPruebaEstado("Failed");
      setPruebaMensaje(sendError instanceof Error ? sendError.message : `No se pudo enviar ${accion}.`);
    }
  }

  function selectCompany(next: CompanyTab) {
    if (next === company) return;
    requestId.current += 1;
    setCompany(next);
    setSelectedView("");
    setSerie([]);
    setSeries([]);
    setTable(null);
    setEnviandoPrueba(false);
    setPruebaJobId(null);
    setPruebaDestino(null);
    setPruebaEstado(null);
    setPruebaMensaje(null);
    setPruebaResumen(null);
    setAjustes({});
    setSelected([]);
    setLoadingRows(false);
    setError(null);
  }

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      <div style={{ display: "flex", gap: "8px" }}>
        {COMPANY_TABS.map((tab) => {
          const active = tab.key === company;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => selectCompany(tab.key)}
              style={{
                border: "1px solid var(--color-border)",
                borderBottom: active ? "3px solid var(--color-primary-green)" : "1px solid var(--color-border)",
                backgroundColor: active ? "#ffffff" : "transparent",
                color: active ? "var(--color-primary-green)" : "var(--color-text-secondary)",
                borderRadius: "10px 10px 0 0",
                padding: "12px 22px",
                fontWeight: 700,
                fontSize: "1rem",
                cursor: "pointer",
              }}
            >
              {tab.title}
            </button>
          );
        })}
      </div>
      <section
        style={{
          backgroundColor: "var(--color-bg-surface)",
          border: "1px solid var(--color-border)",
          borderTop: "4px solid var(--color-primary-green)",
          borderRadius: "var(--radius-lg)",
          boxShadow: "var(--shadow-sm)",
          padding: "20px",
          display: "grid",
          gridTemplateColumns: "minmax(180px, 1fr) minmax(140px, 0.7fr) repeat(3, minmax(140px, 0.7fr)) 100px auto",
          gap: "16px",
          alignItems: "end",
        }}
        className="vista-toolbar"
      >
        <div className="input-group" style={{ marginBottom: 0 }}>
          <label htmlFor="fabric-view">Vista</label>
          <select
            id="fabric-view"
            value={selectedView}
            disabled={loadingSources || loadingViews || companyViews.length === 0}
            onChange={(event) => {
              const next = event.target.value;
              setSelectedView(next);
              setSerie([]);
              setSeries([]);
              setEnviandoPrueba(false);
              setPruebaJobId(null);
              setPruebaDestino(null);
              setPruebaEstado(null);
              setPruebaMensaje(null);
              setAjustes({});
              void loadRows(next, limit, fechaDesde, fechaHasta, []);
            }}
          >
            <option value="">
              {loadingViews ? "Cargando vistas..." : "Selecciona una vista"}
            </option>
            {companyViews.map((view) => (
              <option key={viewKey(view)} value={viewKey(view)}>
                {viewLabel(view.name)}
              </option>
            ))}
          </select>
        </div>

        <SerieFilter
          options={series}
          value={serie}
          disabled={!selectedView}
          onChange={(next) => {
            setSerie(next);
            if (selectedView) void loadRows(selectedView, limit, fechaDesde, fechaHasta, next);
          }}
        />

        <div className="input-group" style={{ marginBottom: 0 }}>
          <label htmlFor="fecha-desde">Timbrado desde</label>
          <input
            id="fecha-desde"
            type="date"
            value={fechaDesde}
            onChange={(event) => {
              const next = event.target.value;
              setFechaDesde(next);
              if (selectedView) void loadRows(selectedView, limit, next, fechaHasta);
            }}
          />
        </div>
        <div className="input-group" style={{ marginBottom: 0 }}>
          <label htmlFor="fecha-hasta">Timbrado hasta</label>
          <input
            id="fecha-hasta"
            type="date"
            value={fechaHasta}
            onChange={(event) => {
              const next = event.target.value;
              setFechaHasta(next);
              if (selectedView) void loadRows(selectedView, limit, fechaDesde, next);
            }}
          />
        </div>
        <div className="input-group" style={{ marginBottom: 0 }}>
          <label htmlFor="fecha-complemento">Fecha del complemento</label>
          <input
            id="fecha-complemento"
            type="date"
            value={fechaComplemento}
            onChange={(event) => setFechaComplemento(event.target.value)}
          />
        </div>

        <div className="input-group" style={{ marginBottom: 0 }}>
          <label htmlFor="fabric-limit">Filas</label>
          <select
            id="fabric-limit"
            value={limit}
            onChange={(event) => {
              const next = Number(event.target.value);
              setLimit(next);
              if (selectedView) void loadRows(selectedView, next, fechaDesde, fechaHasta);
            }}
          >
            {LIMITS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="btn-primary"
          disabled={!selectedView || loadingRows}
          onClick={() => void loadRows()}
          style={{ marginBottom: "2px", whiteSpace: "nowrap" }}
        >
          <RefreshCw size={16} className={loadingRows ? "animate-spin" : undefined} />
          {loadingRows ? "Leyendo..." : "Actualizar"}
        </button>
      </section>

      {error ? (
        <p
          style={{
            color: "#991b1b",
            backgroundColor: "rgba(239, 68, 68, 0.1)",
            border: "1px solid rgba(239, 68, 68, 0.25)",
            borderRadius: "var(--radius-md)",
            padding: "12px 14px",
          }}
        >
          {error}
        </p>
      ) : null}

      <section
        style={{
          backgroundColor: "var(--color-bg-surface)",
          border: "1px solid var(--color-border)",
          borderRadius: "var(--radius-lg)",
          boxShadow: "var(--shadow-md)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: "12px",
            alignItems: "center",
            padding: "14px 18px",
            borderBottom: "1px solid var(--color-border)",
          }}
        >
          <strong style={{ color: "var(--color-primary-green)" }}>
            {table
              ? `${table.rows.length} filas${table.truncated ? ` (hay más de ${table.limit})` : ""}`
              : "Selecciona una vista para ver sus filas"}
          </strong>
          <span style={{ color: "var(--color-text-secondary)", fontSize: "0.9rem" }}>
            {selectedRows.length} seleccionadas
          </span>
        </div>
        {table && table.columns.some((column) => EDITABLE_COLUMNS.has(column)) ? (
          <p style={{ margin: "0 0 10px", color: "var(--color-text-secondary)", fontSize: "0.88rem" }}>
            Pago y Adeudo se pueden corregir. El JSON usa esos valores.
          </p>
        ) : null}
        <div style={{ overflow: "auto", maxHeight: "520px" }}>
          <table style={{ width: "max-content", minWidth: "100%", borderCollapse: "collapse", textAlign: "left" }}>
            <thead>
              <tr style={{ backgroundColor: "rgba(14, 110, 56, 0.05)" }}>
                <th style={stickyHeader}>
                  <input
                    type="checkbox"
                    aria-label="Seleccionar todas las filas"
                    checked={allSelected}
                    disabled={!table || table.rows.length === 0}
                    onChange={toggleAll}
                  />
                </th>
                {(table?.columns ?? []).map((column) => (
                  <th key={column} style={headerCell}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table?.rows.map((row, index) => {
                const checked = selected.includes(index);
                return (
                  <tr
                    key={index}
                    style={{
                      backgroundColor: checked ? "rgba(14, 110, 56, 0.06)" : "transparent",
                      borderTop: "1px solid var(--color-border)",
                    }}
                  >
                    <td style={{ ...checkCell, backgroundColor: checked ? "#f3faf6" : "#ffffff" }}>
                      <input
                        type="checkbox"
                        aria-label={`Seleccionar fila ${index + 1}`}
                        checked={checked}
                        onChange={() => toggleRow(index)}
                      />
                    </td>
                    {table.columns.map((column) => {
                      if (EDITABLE_COLUMNS.has(column)) {
                        const typed = ajustes[index]?.[column as "Pago" | "Adeudo"];
                        const shown = typed ?? (row[column] == null ? "" : String(row[column]));
                        return (
                          <td key={column} style={bodyCell}>
                            <input
                              className="ajuste-input"
                              aria-label={`${column} de la fila ${index + 1}`}
                              inputMode="decimal"
                              value={shown}
                              onChange={(event) => {
                                const value = event.target.value;
                                const field = column as "Pago" | "Adeudo";
                                setAjustes((current) => ({
                                  ...current,
                                  [index]: { ...current[index], [field]: value },
                                }));
                              }}
                            />
                          </td>
                        );
                      }
                      return (
                        <td key={column} style={bodyCell} title={formatCell(row[column])}>
                          {formatCell(row[column])}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!loadingRows && table && table.rows.length === 0 ? (
            <p style={{ padding: "28px 18px", color: "var(--color-text-secondary)" }}>
              La vista no devolvió filas.
            </p>
          ) : null}
        </div>
      </section>

      <section
        style={{
          backgroundColor: "var(--color-bg-surface)",
          border: "1px solid var(--color-border)",
          borderRadius: "var(--radius-lg)",
          boxShadow: "var(--shadow-sm)",
          padding: "18px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: "12px",
            alignItems: "center",
            marginBottom: "12px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <h2 style={{ fontSize: "1.15rem", color: "var(--color-primary-green)", marginBottom: "4px" }}>
              JSON del complemento de pago
            </h2>
            <p style={{ color: "var(--color-text-secondary)", fontSize: "0.92rem" }}>
              {selectedRows.length === 0
                ? puedeEnviarPrueba
                  ? "Marca filas, corrige Pago o Adeudo si hace falta, y envía la prueba. Terceros usa el mismo enlace de su empresa."
                  : "Marca filas para armar el JSON del pipeline."
                : `${complementos.length === 1 ? "Un complemento" : `${complementos.length} complementos`} con FechaPago ${fechaComplemento || "sin definir"}.`}
            </p>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <button
              type="button"
              className="btn-secondary"
              disabled={selectedRows.length === 0}
              onClick={() => void copyJson()}
            >
              <Copy size={16} />
              {copied ? "Copiado" : "Copiar"}
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={selectedRows.length === 0}
              onClick={downloadJson}
            >
              <Download size={16} />
              Descargar JSON
            </button>
            {puedeEnviarPrueba ? (
              <button
                type="button"
                className="btn-primary"
                disabled={selectedRows.length === 0 || enviandoPrueba || !fechaComplemento}
                onClick={() => void enviarComplementos("prueba")}
              >
                <Send size={16} />
                {enviandoPrueba && envioModo === "prueba" ? "Enviando prueba..." : "Enviar prueba"}
              </button>
            ) : null}
            {puedeEnviarPrueba ? (
              <button
                type="button"
                className="btn-primary"
                title="Corre el notebook de producción (PROD) y timbra los complementos marcados"
                disabled={selectedRows.length === 0 || enviandoPrueba || !fechaComplemento}
                onClick={() => void enviarComplementos("produccion")}
              >
                <Stamp size={16} />
                {enviandoPrueba && envioModo === "produccion" ? "Timbrando..." : "Timbrado"}
              </button>
            ) : null}
          </div>
        </div>
        {pruebaMensaje ? (
          <p style={{ color: pruebaEstado === "Failed" ? "var(--color-error)" : "var(--color-text-secondary)", marginBottom: "12px" }}>
            {pruebaMensaje}
            {pruebaJobId ? ` Job ${pruebaJobId}.` : ""}
          </p>
        ) : null}
        {pruebaResumen ? <ResumenClientesTable resumen={pruebaResumen} /> : null}
        <pre
          style={{
            margin: 0,
            maxHeight: "360px",
            overflow: "auto",
            backgroundColor: "#0f172a",
            color: "#e2e8f0",
            borderRadius: "var(--radius-md)",
            padding: "16px",
            fontSize: "0.82rem",
            lineHeight: 1.5,
            fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
          }}
        >
          {jsonText}
        </pre>
      </section>

      <style>{`
        .ajuste-input {
          width: 120px;
          padding: 6px 8px;
          border: 1px solid var(--color-input-border);
          border-radius: 8px;
          font-size: 0.88rem;
          color: var(--color-text-primary);
          background: #fff;
        }
        .ajuste-input:focus {
          border-color: var(--color-primary-green);
          outline: none;
        }
        .serie-trigger {
          display: flex;
          align-items: center;
          width: 100%;
          min-height: 48px;
          background-color: var(--color-input-bg);
          border: 1px solid var(--color-input-border);
          color: var(--color-text-primary);
          padding: 12px 16px;
          border-radius: var(--radius-md);
          font-size: 1rem;
          text-align: left;
          cursor: pointer;
          box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.05);
        }
        .serie-trigger span {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .serie-trigger:hover:not(:disabled) {
          border-color: #94a3b8;
        }
        .serie-trigger:focus {
          border-color: var(--color-primary-green);
          box-shadow: 0 0 0 3px rgba(14, 110, 56, 0.15);
          outline: none;
        }
        .serie-trigger:disabled {
          cursor: not-allowed;
          opacity: 0.6;
        }
        .serie-menu {
          position: absolute;
          z-index: 5;
          top: calc(100% + 6px);
          left: 0;
          right: 0;
          min-width: 180px;
          max-height: 280px;
          overflow: auto;
          background: #fff;
          border: 1px solid var(--color-border);
          border-radius: var(--radius-md);
          box-shadow: var(--shadow-sm);
          padding: 6px;
        }
        .serie-menu label {
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 0;
          padding: 8px 10px;
          text-transform: none;
          letter-spacing: 0;
          font-size: 0.95rem;
          color: var(--color-text-primary);
          font-weight: 500;
          cursor: pointer;
          border-radius: 8px;
        }
        .serie-menu label:hover {
          background: #f4faf6;
        }
        @media (max-width: 980px) {
          .vista-toolbar {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}

const headerCell: CSSProperties = {
  position: "sticky",
  top: 0,
  zIndex: 1,
  padding: "12px 14px",
  backgroundColor: "#f4faf6",
  color: "var(--color-primary-green)",
  fontSize: "0.78rem",
  fontWeight: 700,
  letterSpacing: "0.04em",
  textTransform: "uppercase",
  whiteSpace: "nowrap",
};

const stickyHeader: CSSProperties = {
  ...headerCell,
  left: 0,
  zIndex: 2,
  width: "48px",
};

const checkCell: CSSProperties = {
  position: "sticky",
  left: 0,
  backgroundColor: "#ffffff",
  padding: "10px 14px",
  width: "48px",
};

const bodyCell: CSSProperties = {
  padding: "10px 14px",
  fontSize: "0.88rem",
  maxWidth: "240px",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  color: "var(--color-text-primary)",
};

type ResumenNotebook = {
  total?: number;
  timbrados?: number;
  omitidos?: number;
  errores?: number;
  clientes?: {
    cliente?: string;
    rfc?: string;
    rpu?: string;
    subtotal?: number | string;
    estado?: string;
    mensaje?: string;
  }[];
};

const ESTADO_COLOR: Record<string, string> = {
  procesado: "var(--color-primary-green)",
  timbrado: "var(--color-primary-green)",
  omitido: "var(--color-warning)",
  error: "var(--color-error)",
};

function formatMonto(value: number | string | undefined) {
  if (value === undefined || value === null || value === "") return "-";
  const num = typeof value === "number" ? value : Number(value);
  if (Number.isNaN(num)) return String(value);
  return num.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function ResumenClientesTable({ resumen }: { resumen: ResumenNotebook }) {
  const clientes = Array.isArray(resumen.clientes) ? resumen.clientes : [];
  if (clientes.length === 0) {
    return (
      <p style={{ margin: "0 0 12px", color: "var(--color-text-secondary)" }}>
        El notebook terminó sin clientes por procesar.
      </p>
    );
  }

  const th: CSSProperties = {
    padding: "10px 12px",
    color: "var(--color-primary-green)",
    fontWeight: 700,
    fontSize: "0.78rem",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    whiteSpace: "nowrap",
  };
  const td: CSSProperties = {
    padding: "10px 12px",
    fontSize: "0.88rem",
    color: "var(--color-text-primary)",
    verticalAlign: "top",
  };

  return (
    <div
      style={{
        marginBottom: "12px",
        border: "1px solid var(--color-border)",
        borderRadius: "var(--radius-md)",
        overflow: "auto",
        maxHeight: "420px",
      }}
    >
      <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
        <thead>
          <tr
            style={{
              borderBottom: "2px solid var(--color-border)",
              backgroundColor: "var(--color-bg-surface, #fff)",
              position: "sticky",
              top: 0,
            }}
          >
            <th style={th}>Cliente</th>
            <th style={th}>RFC</th>
            <th style={th}>RPU</th>
            <th style={{ ...th, textAlign: "right" }}>Subtotal</th>
            <th style={th}>Estado</th>
            <th style={th}>Mensaje</th>
          </tr>
        </thead>
        <tbody>
          {clientes.map((row, index) => {
            const estado = (row.estado ?? "").toLowerCase();
            return (
              <tr
                key={`${row.rfc ?? row.cliente ?? "fila"}-${index}`}
                style={{ borderBottom: index === clientes.length - 1 ? "none" : "1px solid var(--color-border)" }}
              >
                <td style={td}>{row.cliente || "-"}</td>
                <td style={{ ...td, fontFamily: "monospace", fontSize: "0.84rem" }}>{row.rfc || "-"}</td>
                <td style={td}>{row.rpu || "-"}</td>
                <td style={{ ...td, textAlign: "right", fontWeight: 600 }}>{formatMonto(row.subtotal)}</td>
                <td style={{ ...td, fontWeight: 600, color: ESTADO_COLOR[estado] ?? td.color }}>{row.estado || "-"}</td>
                <td style={{ ...td, whiteSpace: "pre-wrap", minWidth: "260px" }}>{row.mensaje || "-"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
