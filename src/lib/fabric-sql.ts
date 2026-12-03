import sql from "mssql";
import { getFabricToken } from "@/lib/fabric-auth";

const PORTAL_VIEWS = [
  "Vista_Interfaz_Complementos_SM",
  "Vista_Interfaz_Complementos_SM_Terceros",
  "Vista_Interfaz_Complementos_SG",
  "Vista_Interfaz_Complementos_SG_Terceros",
] as const;

const PORTAL_VIEW_ORDER = new Map<string, number>(PORTAL_VIEWS.map((name, index) => [name, index]));

const LEADING_COLUMNS = ["FUF", "Importe", "MonedaPago", "Folio", "Serie", "FechaPago", "FechaTimbrado", "NombreReceptor"];
const PAYMENT_DATE_COLUMNS = ["FechaPago", "Fecha_Pago", "fecha_pago"];
const STAMP_DATE_COLUMNS = ["FechaTimbrado", "Fecha_Timbrado", "fecha_timbrado"];

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;
const ITEM_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HIDDEN_SCHEMAS = new Set(["sys", "queryinsights", "INFORMATION_SCHEMA"]);
const MAX_ROWS = 500;

type SqlItemType = "Warehouse" | "Lakehouse";

export type FabricSqlSource = {
  id: string;
  displayName: string;
  type: SqlItemType;
};

type SqlTarget = FabricSqlSource & {
  server: string;
  database: string;
};

type FabricItem = {
  id?: string;
  displayName?: string;
  type?: string;
};

type FabricItemPage = {
  value?: FabricItem[];
  continuationUri?: string;
};

const pools = new Map<string, sql.ConnectionPool>();
const targets = new Map<string, { value: SqlTarget; expiresAt: number }>();

function workspaceId() {
  const id = process.env.FABRIC_WORKSPACE_ID;
  if (!id) {
    throw new Error("Falta FABRIC_WORKSPACE_ID en el entorno.");
  }
  return id;
}

function assertItemId(itemId: string) {
  if (!ITEM_ID.test(itemId)) {
    throw new Error("El origen de datos no es válido.");
  }
}

export function assertSqlIdentifier(value: string, label: string) {
  if (!IDENTIFIER.test(value) || HIDDEN_SCHEMAS.has(value)) {
    throw new Error(`${label} no es válido.`);
  }
  return `[${value}]`;
}

function quoteIdent(value: string) {
  return `[${value.replaceAll("]", "]]")}]`;
}

async function fabricGet<T>(path: string): Promise<T> {
  const token = await getFabricToken();
  const response = await fetch(`https://api.fabric.microsoft.com/v1${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Fabric respondió ${response.status} al consultar ${path}.`);
  }

  return (await response.json()) as T;
}

async function listWorkspaceItems() {
  const items: FabricItem[] = [];
  let path: string | null = `/workspaces/${workspaceId()}/items`;

  while (path) {
    const page: FabricItemPage = await fabricGet<FabricItemPage>(path);
    items.push(...(page.value ?? []));
    if (!page.continuationUri) break;
    const next = new URL(page.continuationUri);
    path = `${next.pathname.replace("/v1", "")}${next.search}`;
  }

  return items;
}

export async function listFabricSqlSources(): Promise<FabricSqlSource[]> {
  const items = await listWorkspaceItems();
  const sources = items.flatMap((item) => {
    if (!item.id || !item.displayName) return [];
    if (item.type !== "Warehouse" && item.type !== "Lakehouse") return [];
    return [
      {
        id: item.id,
        displayName: item.displayName,
        type: item.type,
      } satisfies FabricSqlSource,
    ];
  });

  return sources.sort((a, b) => {
    const aStaging = /staging|dataflow/i.test(a.displayName) ? 1 : 0;
    const bStaging = /staging|dataflow/i.test(b.displayName) ? 1 : 0;
    if (aStaging !== bStaging) return aStaging - bStaging;
    if (a.type !== b.type) return a.type === "Warehouse" ? -1 : 1;
    return a.displayName.localeCompare(b.displayName, "es");
  });
}

async function resolveSqlTarget(itemId: string): Promise<SqlTarget> {
  assertItemId(itemId);
  const cached = targets.get(itemId);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const item = await fabricGet<FabricItem>(
    `/workspaces/${workspaceId()}/items/${itemId}`
  );

  if (item.type !== "Warehouse" && item.type !== "Lakehouse") {
    throw new Error("Ese elemento de Fabric no tiene un endpoint SQL.");
  }
  if (!item.displayName) {
    throw new Error("Fabric no devolvió el nombre del origen.");
  }

  if (item.type === "Warehouse") {
    const warehouse = await fabricGet<{
      displayName?: string;
      properties?: { connectionString?: string };
    }>(`/workspaces/${workspaceId()}/warehouses/${itemId}`);
    const server = warehouse.properties?.connectionString;
    if (!server) throw new Error("El warehouse no tiene cadena de conexión SQL.");
    const target: SqlTarget = {
      id: itemId,
      displayName: warehouse.displayName || item.displayName,
      type: "Warehouse",
      server,
      database: warehouse.displayName || item.displayName,
    };
    targets.set(itemId, { value: target, expiresAt: Date.now() + 10 * 60 * 1000 });
    return target;
  }

  const lakehouse = await fabricGet<{
    displayName?: string;
    properties?: {
      sqlEndpointProperties?: {
        connectionString?: string;
        provisioningStatus?: string;
      };
    };
  }>(`/workspaces/${workspaceId()}/lakehouses/${itemId}`);
  const endpoint = lakehouse.properties?.sqlEndpointProperties;
  if (!endpoint?.connectionString) {
    throw new Error("El lakehouse no tiene endpoint SQL.");
  }
  if (endpoint.provisioningStatus && endpoint.provisioningStatus !== "Success") {
    throw new Error("El endpoint SQL del lakehouse todavía no está listo.");
  }

  const target: SqlTarget = {
    id: itemId,
    displayName: lakehouse.displayName || item.displayName,
    type: "Lakehouse",
    server: endpoint.connectionString,
    database: lakehouse.displayName || item.displayName,
  };
  targets.set(itemId, { value: target, expiresAt: Date.now() + 10 * 60 * 1000 });
  return target;
}

async function getPool(target: SqlTarget) {
  const key = `${target.server}\n${target.database}`;
  const existing = pools.get(key);
  if (existing?.connected) return existing;
  if (existing) {
    pools.delete(key);
    await existing.close().catch(() => undefined);
  }

  const tenantId = process.env.AZURE_TENANT_ID;
  const clientId = process.env.AZURE_CLIENT_ID;
  const clientSecret = process.env.AZURE_CLIENT_SECRET;
  if (!tenantId || !clientId || !clientSecret) {
    throw new Error("Faltan credenciales de Azure en el entorno.");
  }

  const pool = new sql.ConnectionPool({
    server: target.server,
    database: target.database,
    connectionTimeout: 30000,
    requestTimeout: 60000,
    authentication: {
      type: "azure-active-directory-service-principal-secret",
      options: { clientId, clientSecret, tenantId },
    },
    options: {
      encrypt: true,
      trustServerCertificate: false,
    },
  });

  pool.on("error", () => {
    pools.delete(key);
  });

  try {
    await pool.connect();
  } catch (error) {
    pools.delete(key);
    throw error;
  }

  pools.set(key, pool);
  return pool;
}

export async function listFabricViews(itemId: string) {
  const target = await resolveSqlTarget(itemId);
  const pool = await getPool(target);
  const request = pool.request();
  PORTAL_VIEWS.forEach((name, index) => {
    request.input(`view${index}`, sql.NVarChar, name);
  });
  const placeholders = PORTAL_VIEWS.map((_, index) => `@view${index}`).join(", ");
  const result = await request.query(`
    SELECT TABLE_SCHEMA, TABLE_NAME
    FROM INFORMATION_SCHEMA.VIEWS
    WHERE TABLE_SCHEMA = N'dbo'
      AND TABLE_NAME IN (${placeholders})
  `);

  return result.recordset
    .flatMap((row) => {
      const schema = String(row.TABLE_SCHEMA ?? "");
      const name = String(row.TABLE_NAME ?? "");
      if (!PORTAL_VIEW_ORDER.has(name) || !IDENTIFIER.test(schema)) return [];
      return [{ schema, name }];
    })
    .sort(
      (a, b) =>
        (PORTAL_VIEW_ORDER.get(a.name) ?? 0) - (PORTAL_VIEW_ORDER.get(b.name) ?? 0)
    );
}

function orderColumns(columns: string[]) {
  const available = new Set(columns);
  const leading = LEADING_COLUMNS.filter((column) => available.has(column));
  const rest = columns.filter((column) => !LEADING_COLUMNS.includes(column));
  return [...leading, ...rest];
}

function normalizeValue(value: unknown): unknown {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "bigint") return value.toString();
  if (Buffer.isBuffer(value)) return value.toString("base64");
  if (Array.isArray(value)) return value.map(normalizeValue);
  if (typeof value === "object") {
    const record: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      record[key] = normalizeValue(nested);
    }
    return record;
  }
  return value;
}

function optionalDate(value: string | undefined) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("La fecha de filtro no es válida.");
  }
  return value;
}

function optionalSeries(values: string[] | undefined) {
  const series = [...new Set((values ?? []).map((value) => value.trim()).filter(Boolean))];
  if (series.length > 30) {
    throw new Error("Selecciona menos series.");
  }
  for (const serie of series) {
    if (serie.length > 40 || !/^[\w ./-]+$/.test(serie)) {
      throw new Error("La serie no es válida.");
    }
  }
  return series;
}

export async function readFabricViewRows(input: {
  itemId: string;
  schema: string;
  name: string;
  limit: number;
  fechaDesde?: string;
  fechaHasta?: string;
  series?: string[];
}) {
  assertSqlIdentifier(input.schema, "El esquema");
  assertSqlIdentifier(input.name, "La vista");
  if (!PORTAL_VIEW_ORDER.has(input.name)) {
    throw new Error("Esa vista no está disponible en el portal.");
  }
  const limit = Math.min(Math.max(Math.trunc(input.limit) || 100, 1), MAX_ROWS);
  const fechaDesde = optionalDate(input.fechaDesde);
  const fechaHasta = optionalDate(input.fechaHasta);
  const selectedSeries = optionalSeries(input.series);
  if (fechaDesde && fechaHasta && fechaDesde > fechaHasta) {
    throw new Error("La fecha inicial no puede ser posterior a la final.");
  }

  const target = await resolveSqlTarget(input.itemId);
  const pool = await getPool(target);
  const exists = await pool
    .request()
    .input("schema", sql.NVarChar, input.schema)
    .input("name", sql.NVarChar, input.name)
    .query(`
      SELECT 1 AS ok
      FROM INFORMATION_SCHEMA.VIEWS
      WHERE TABLE_SCHEMA = @schema AND TABLE_NAME = @name
    `);

  if (exists.recordset.length === 0) {
    throw new Error("Esa vista no existe en el origen seleccionado.");
  }

  const columnList = await pool
    .request()
    .input("schema", sql.NVarChar, input.schema)
    .input("name", sql.NVarChar, input.name)
    .query(`
      SELECT COLUMN_NAME
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = @schema AND TABLE_NAME = @name
    `);
  const viewColumns = new Set(columnList.recordset.map((row) => String(row.COLUMN_NAME)));
  const paymentDateColumn = PAYMENT_DATE_COLUMNS.find((column) => viewColumns.has(column));
  const stampDateColumn = STAMP_DATE_COLUMNS.find((column) => viewColumns.has(column));
  if ((fechaDesde || fechaHasta) && !stampDateColumn) {
    throw new Error("Esta vista no tiene columna FechaTimbrado.");
  }

  if (selectedSeries.length > 0 && !viewColumns.has("Serie")) {
    throw new Error("Esta vista no tiene columna Serie.");
  }

  const dateSql = stampDateColumn ? quoteIdent(stampDateColumn) : "";
  const seriePlaceholders = selectedSeries.map((_, index) => `@serie${index}`).join(", ");
  const filters = [
    stampDateColumn
      ? `(@desde IS NULL OR CONVERT(date, ${dateSql}) >= CONVERT(date, @desde))`
      : "",
    stampDateColumn
      ? `(@hasta IS NULL OR CONVERT(date, ${dateSql}) <= CONVERT(date, @hasta))`
      : "",
    selectedSeries.length > 0 ? `CONVERT(varchar(100), Serie) IN (${seriePlaceholders})` : "",
  ].filter(Boolean);
  const dateFilter = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const orderParts = [
    stampDateColumn ? `${dateSql} DESC` : "",
    viewColumns.has("NombreReceptor") ? "[NombreReceptor]" : "",
    viewColumns.has("Folio") ? "[Folio]" : "",
  ].filter(Boolean);

  const request = pool
    .request()
    .input("limit", sql.Int, limit + 1)
    .input("desde", sql.NVarChar, fechaDesde)
    .input("hasta", sql.NVarChar, fechaHasta);
  selectedSeries.forEach((serie, index) => {
    request.input(`serie${index}`, sql.NVarChar, serie);
  });
  const result = await request.query(`
    SELECT TOP (@limit) *
    FROM ${quoteIdent(input.schema)}.${quoteIdent(input.name)}
    ${dateFilter}
    ${orderParts.length ? `ORDER BY ${orderParts.join(", ")}` : ""}
  `);

  const truncated = result.recordset.length > limit;
  const rawRows = truncated ? result.recordset.slice(0, limit) : result.recordset;
  const columnMeta = result.recordset.columns ?? {};
  const sourceColumns =
    Object.keys(columnMeta).length > 0
      ? Object.keys(columnMeta)
      : Object.keys(rawRows[0] ?? {});
  const displayColumn = (column: string) =>
    column === paymentDateColumn && paymentDateColumn !== "FechaPago" ? "FechaPago" : column;
  const columns = orderColumns(sourceColumns.map(displayColumn));

  const rows = rawRows.map((row) => {
    const record: Record<string, unknown> = {};
    for (const column of sourceColumns) {
      record[displayColumn(column)] = normalizeValue(row[column]);
    }
    return record;
  });

  const availableSeries = viewColumns.has("Serie")
    ? (
        await pool.request().query(`
          SELECT DISTINCT CONVERT(varchar(100), Serie) AS Serie
          FROM ${quoteIdent(input.schema)}.${quoteIdent(input.name)}
          WHERE Serie IS NOT NULL AND CONVERT(varchar(100), Serie) <> ''
        `)
      ).recordset
        .map((row) => String(row.Serie ?? "").trim())
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, "es"))
    : [];

  return {
    source: target.displayName,
    schema: input.schema,
    name: input.name,
    columns,
    rows,
    series: availableSeries,
    limit,
    truncated,
  };
}
