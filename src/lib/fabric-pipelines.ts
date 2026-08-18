/**
 * Definiciones de pipelines del portal.
 *
 * Lista maestra documentada en: MAPEO-PIPELINES.md
 * Los GUIDs reales viven en .env (FABRIC_PIPELINE_ID_N).
 */

export type PipelineKey =
  | "primary"
  | "secondary"
  | "prefactura"
  | "comp_pago_sum_prueba"
  | "comp_pago_sum_prod"
  | "comp_pago_sum_ter_prueba"
  | "comp_pago_sum_ter_prod"
  | "comp_pago_gen_prueba"
  | "comp_pago_gen_prod"
  | "comp_pago_gen_ter_prueba"
  | "comp_pago_gen_ter_prod"
  | "fact_gen_prueba"
  | "fact_gen_prod"
  | "fact_unica_sum_prueba"
  | "fact_unica_sum_prod";

export type CompanyKey = "suministro" | "generacion";

/** Agrupa botones dentro de cada empresa (subtítulos / dropdowns en la UI). */
export type PipelineGroupKey =
  | "facturas"
  | "complementos_pago"
  | "facturacion_unica_suministro";

export type PipelineEnvVar =
  | "FABRIC_PIPELINE_ID_1"
  | "FABRIC_PIPELINE_ID_2"
  | "FABRIC_PIPELINE_ID_3"
  | "FABRIC_PIPELINE_ID_4"
  | "FABRIC_PIPELINE_ID_5"
  | "FABRIC_PIPELINE_ID_6"
  | "FABRIC_PIPELINE_ID_7"
  | "FABRIC_PIPELINE_ID_8"
  | "FABRIC_PIPELINE_ID_9"
  | "FABRIC_PIPELINE_ID_10"
  | "FABRIC_PIPELINE_ID_11"
  | "FABRIC_PIPELINE_ID_12"
  | "FABRIC_PIPELINE_ID_13"
  | "FABRIC_PIPELINE_ID_14"
  | "FABRIC_PIPELINE_ID_15";

export type PipelineDefinition = {
  /** Orden visual dentro de la sección de la empresa (1, 2, 3…). */
  order: number;
  key: PipelineKey;
  company: CompanyKey;
  group: PipelineGroupKey;
  title: string;
  description: string;
  envVar: PipelineEnvVar;
};

export const COMPANY_SECTIONS: { key: CompanyKey; title: string }[] = [
  { key: "suministro", title: "Suministro" },
  { key: "generacion", title: "Generación" },
];

/** Subtítulos / dropdowns dentro de cada empresa. Se muestran aunque no haya botones. */
export const PIPELINE_GROUPS: {
  key: PipelineGroupKey;
  title: string;
  /** Si se omite, el dropdown aparece en todas las empresas. */
  companies?: CompanyKey[];
}[] = [
  { key: "facturas", title: "Facturas" },
  { key: "complementos_pago", title: "Complementos de pago" },
  {
    key: "facturacion_unica_suministro",
    title: "Facturación única suministro",
    companies: ["suministro"],
  },
];

/**
 * Botones del dashboard.
 * Mantener alineado con MAPEO-PIPELINES.md y .env.local.example.
 */
export const PIPELINE_DEFINITIONS: PipelineDefinition[] = [
  // --- Suministro / Facturas ---
  {
    order: 1,
    key: "prefactura",
    company: "suministro",
    group: "facturas",
    title: "Actualizar Info Prefactura",
    description: "Ejecuta el pipeline para actualizar la información de prefactura.",
    envVar: "FABRIC_PIPELINE_ID_1",
  },
  {
    order: 2,
    key: "primary",
    company: "suministro",
    group: "facturas",
    title: "Facturacion Pruebas",
    description: "Ejecuta el pipeline para generar facturas de pruebas.",
    envVar: "FABRIC_PIPELINE_ID_2",
  },
  {
    order: 3,
    key: "secondary",
    company: "suministro",
    group: "facturas",
    title: "Timbrar Facturas",
    description: "Ejecuta el pipeline de timbrado en Fabric.",
    envVar: "FABRIC_PIPELINE_ID_3",
  },
  // --- Suministro / Complementos de pago ---
  {
    order: 4,
    key: "comp_pago_sum_prueba",
    company: "suministro",
    group: "complementos_pago",
    title: "Complementos de Pago Suministro Prueba",
    description: "Ejecuta el pipeline de prueba de complementos de pago (Suministro).",
    envVar: "FABRIC_PIPELINE_ID_4",
  },
  {
    order: 5,
    key: "comp_pago_sum_prod",
    company: "suministro",
    group: "complementos_pago",
    title: "Complementos de Pago Suministro Produccion",
    description: "Ejecuta el pipeline de producción de complementos de pago (Suministro).",
    envVar: "FABRIC_PIPELINE_ID_5",
  },
  {
    order: 6,
    key: "comp_pago_sum_ter_prueba",
    company: "suministro",
    group: "complementos_pago",
    title: "Complementos de Pago Suministro Terceros Prueba",
    description: "Ejecuta el pipeline de prueba de complementos de pago a terceros (Suministro).",
    envVar: "FABRIC_PIPELINE_ID_6",
  },
  {
    order: 7,
    key: "comp_pago_sum_ter_prod",
    company: "suministro",
    group: "complementos_pago",
    title: "Complementos de Pago Suministro Terceros Produccion",
    description: "Ejecuta el pipeline de producción de complementos de pago a terceros (Suministro).",
    envVar: "FABRIC_PIPELINE_ID_7",
  },
  // --- Suministro / Facturación única ---
  {
    order: 14,
    key: "fact_unica_sum_prueba",
    company: "suministro",
    group: "facturacion_unica_suministro",
    title: "Prueba",
    description: "Ejecuta el pipeline de prueba de facturación única (Suministro).",
    envVar: "FABRIC_PIPELINE_ID_14",
  },
  {
    order: 15,
    key: "fact_unica_sum_prod",
    company: "suministro",
    group: "facturacion_unica_suministro",
    title: "Producción",
    description: "Ejecuta el pipeline de producción de facturación única (Suministro).",
    envVar: "FABRIC_PIPELINE_ID_15",
  },
  // --- Generación / Facturas ---
  {
    order: 12,
    key: "fact_gen_prueba",
    company: "generacion",
    group: "facturas",
    title: "Facturación Prueba",
    description: "Ejecuta el pipeline de facturación de prueba (Generación).",
    envVar: "FABRIC_PIPELINE_ID_12",
  },
  {
    order: 13,
    key: "fact_gen_prod",
    company: "generacion",
    group: "facturas",
    title: "Facturación Producción",
    description: "Ejecuta el pipeline de facturación de producción (Generación).",
    envVar: "FABRIC_PIPELINE_ID_13",
  },
  // --- Generación / Complementos de pago ---
  {
    order: 8,
    key: "comp_pago_gen_prueba",
    company: "generacion",
    group: "complementos_pago",
    title: "Complementos de Pago Generacion Prueba",
    description: "Ejecuta el pipeline de prueba de complementos de pago (Generación).",
    envVar: "FABRIC_PIPELINE_ID_8",
  },
  {
    order: 9,
    key: "comp_pago_gen_prod",
    company: "generacion",
    group: "complementos_pago",
    title: "Complementos de Pago Generacion Produccion",
    description: "Ejecuta el pipeline de producción de complementos de pago (Generación).",
    envVar: "FABRIC_PIPELINE_ID_9",
  },
  {
    order: 10,
    key: "comp_pago_gen_ter_prueba",
    company: "generacion",
    group: "complementos_pago",
    title: "Complementos de Pago Generacion Terceros Prueba",
    description: "Ejecuta el pipeline de prueba de complementos de pago a terceros (Generación).",
    envVar: "FABRIC_PIPELINE_ID_10",
  },
  {
    order: 11,
    key: "comp_pago_gen_ter_prod",
    company: "generacion",
    group: "complementos_pago",
    title: "Complementos de Pago Generacion Terceros Produccion",
    description: "Ejecuta el pipeline de producción de complementos de pago a terceros (Generación).",
    envVar: "FABRIC_PIPELINE_ID_11",
  },
];

export function isPipelineKey(value: unknown): value is PipelineKey {
  return (
    typeof value === "string" &&
    PIPELINE_DEFINITIONS.some((pipeline) => pipeline.key === value)
  );
}

export function resolvePipelineId(key: PipelineKey): string | null {
  const def = PIPELINE_DEFINITIONS.find((p) => p.key === key);
  if (!def) return null;
  return process.env[def.envVar] ?? null;
}

export function pipelineMarker(key: PipelineKey) {
  return `[Data Pipeline: ${key}]`;
}

export function pipelineKeyFromParamFile(paramFile: string | null): PipelineKey {
  if (!paramFile) return "primary";
  const match = paramFile.match(/\[Data Pipeline: ([^\]]+)\]/);
  if (match && isPipelineKey(match[1])) return match[1];
  if (paramFile.includes("secondary")) return "secondary";
  if (paramFile.includes("prefactura")) return "prefactura";
  return "primary";
}

export function pipelineTitleFromParamFile(paramFile: string | null): string {
  const key = pipelineKeyFromParamFile(paramFile);
  const def = PIPELINE_DEFINITIONS.find((p) => p.key === key);
  if (def) return def.title;
  if (paramFile?.includes("[Data Pipeline")) return "Data Pipeline";
  return paramFile || "-";
}
