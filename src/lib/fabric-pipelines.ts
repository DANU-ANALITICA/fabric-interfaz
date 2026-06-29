export type PipelineKey = "primary" | "secondary" | "prefactura";

export type PipelineDefinition = {
  key: PipelineKey;
  title: string;
  description: string;
  envVar:
    | "FABRIC_PIPELINE_ID"
    | "FABRIC_PIPELINE_ID_2"
    | "FABRIC_PIPELINE_ID_3";
};

export const PIPELINE_DEFINITIONS: PipelineDefinition[] = [
  {
    key: "prefactura",
    title: "Actualizar Info Prefactura",
    description: "Ejecuta el pipeline para actualizar la información de prefactura.",
    envVar: "FABRIC_PIPELINE_ID_3",
  },
  {
    key: "primary",
    title: "Facturacion Pruebas",
    description: "Ejecuta el pipeline para generar facturas de pruebas.",
    envVar: "FABRIC_PIPELINE_ID",
  },
  {
    key: "secondary",
    title: "Timbrar facturas de Prueba",
    description: "Ejecuta el pipeline de prueba de la interfaz en Fabric.",
    envVar: "FABRIC_PIPELINE_ID_2",
  },
];

export function resolvePipelineId(key: PipelineKey): string | null {
  const def = PIPELINE_DEFINITIONS.find((p) => p.key === key);
  if (!def) return null;
  return process.env[def.envVar] ?? null;
}

export function pipelineMarker(key: PipelineKey) {
  return `[Data Pipeline: ${key}]`;
}

export function pipelineKeyFromParamFile(paramFile: string | null): PipelineKey {
  if (paramFile?.includes("secondary")) return "secondary";
  if (paramFile?.includes("prefactura")) return "prefactura";
  return "primary";
}

export function pipelineTitleFromParamFile(paramFile: string | null): string {
  const key = pipelineKeyFromParamFile(paramFile);
  const def = PIPELINE_DEFINITIONS.find((p) => p.key === key);
  if (def) return def.title;
  if (paramFile?.includes("[Data Pipeline")) return "Data Pipeline";
  return paramFile || "-";
}
