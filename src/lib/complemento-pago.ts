type Row = Record<string, unknown>;

export type DetalleDocumento = {
  Uuid: unknown;
  Adeudo: unknown;
  Folio: unknown;
  Serie: unknown;
  Pago: unknown;
  Moneda: unknown;
  MetodoPago: unknown;
  NumParcialidad: unknown;
  SaldoInsoluto: unknown;
  BaseDR: unknown;
  impuestoDR: unknown;
  tipoFactorDR: unknown;
  ImporteDR: unknown;
  tasaoCuotaDR: unknown;
  equivalenciaDR: unknown;
  TipoCambio: unknown;
  objetoImpuesto: unknown;
};

export type ComplementoPipeline = {
  Importe: number;
  FechaPago: string;
  FormaPago: string;
  MonedaPago: unknown;
  TipoCambioPago: unknown;
  RfcReceptor: unknown;
  NombreReceptor: unknown;
  domicilioFiscalReceptor: unknown;
  regimenFiscalReceptor: unknown;
  baseP: string;
  impuestoP: unknown;
  tipoFactorP: unknown;
  importeP: string;
  tasaoCuotaP: unknown;
  versionCFDI: unknown;
  detalleDocumentos: DetalleDocumento[];
};

function text(value: unknown) {
  if (value == null) return "";
  return String(value);
}

function amount(value: unknown) {
  if (value == null || value === "") return 0;
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : 0;
}

function money(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function moneyText(value: number) {
  return money(value).toFixed(2);
}

export function fechaComplementoPipeline(fecha: string) {
  const match = fecha.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return "";
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function detalle(row: Row): DetalleDocumento {
  return {
    Uuid: row.UUID ?? "",
    Adeudo: row.Adeudo ?? "",
    Folio: row.Folio ?? "",
    Serie: row.Serie ?? "",
    Pago: row.Pago ?? "",
    Moneda: row.Moneda ?? "",
    MetodoPago: row.MetodoPago ?? "",
    NumParcialidad: row.NumParcialidad ?? "",
    SaldoInsoluto: row.SaldoInsoluto ?? "",
    BaseDR: row.BaseDR ?? "",
    impuestoDR: row.ImpuestoDR ?? "",
    tipoFactorDR: row.TipoFactorDR ?? "",
    ImporteDR: row.ImporteDR ?? "",
    tasaoCuotaDR: row.TasaOCuotaDR ?? "",
    equivalenciaDR: row.EquivalenciaDR ?? "",
    TipoCambio: row.TipoCambio ?? "",
    objetoImpuesto: row.ObjetoImpuesto ?? "",
  };
}

function complemento(rows: Row[], fechaPago: string): ComplementoPipeline {
  const main = rows[0];
  const forma = main.Num_FormaPago ?? main.FormaPago;
  return {
    Importe: money(rows.reduce((sum, row) => sum + amount(row.Pago), 0)),
    FechaPago: fechaPago,
    FormaPago: forma == null ? "" : text(forma),
    MonedaPago: main.MonedaPago ?? "",
    TipoCambioPago: main.TipoCambioPago ?? "",
    RfcReceptor: main.RfcReceptor ?? "",
    NombreReceptor: main.NombreReceptor ?? "",
    domicilioFiscalReceptor: main.DomicilioFiscalReceptor ?? "",
    regimenFiscalReceptor: main.RegimenFiscalReceptor ?? "",
    baseP: moneyText(rows.reduce((sum, row) => sum + amount(row.BaseDR), 0)),
    impuestoP: main.ImpuestoP ?? "",
    tipoFactorP: main.TipoFactorP ?? "",
    importeP: moneyText(rows.reduce((sum, row) => sum + amount(row.ImporteDR), 0)),
    tasaoCuotaP: main.TasaOCuotaP ?? "",
    versionCFDI: main.VersionCFDI ?? "",
    detalleDocumentos: rows.map(detalle),
  };
}

export function buildComplementosPago(rows: Row[], fechaComplemento: string): ComplementoPipeline[] {
  const fechaPago = fechaComplementoPipeline(fechaComplemento);
  const byReceptor = new Map<string, Row[]>();

  for (const row of rows) {
    const key = text(row.NombreReceptor) || text(row.RfcReceptor);
    const current = byReceptor.get(key);
    if (current) current.push(row);
    else byReceptor.set(key, [row]);
  }

  return [...byReceptor.values()].map((group) => complemento(group, fechaPago));
}
