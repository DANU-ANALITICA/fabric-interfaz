# Mapeo de pipelines → botones → empresa

Este archivo es la **lista maestra** de qué botón ejecuta qué pipeline.
Cuando agregues pipelines nuevos, actualiza **aquí primero** y luego el código / `.env`.

---

## Cómo funciona (resumen)

2. En la UI hay secciones por empresa: **Suministro** | **Generación** (lado a lado).
3. Dentro de cada empresa hay dropdowns: **Facturas** y **Complementos de pago**. En **Suministro** también hay **Facturación única suministro**.
4. Cada botón tiene:
   - un **título** (lo que ve el usuario)
   - una **empresa** (`suministro` / `generacion`)
   - un **grupo** (`facturas` / `complementos_pago` / `facturacion_unica_suministro`)
   - una **clave interna** (`pipelineKey`)
   - una **variable** en `.env` (`FABRIC_PIPELINE_ID_N`)
   - un **Pipeline ID** (GUID de Microsoft Fabric)
5. El código lee el GUID desde `.env` usando esa variable.

Archivos involucrados:

| Qué | Dónde |
|---|---|
| Lista de botones (código) | `src/lib/fabric-pipelines.ts` → `PIPELINE_DEFINITIONS` |
| GUIDs reales | archivo `.env` (no se sube a GitHub) |
| Plantilla de variables | `.env.local.example` |
| Esta documentación | `MAPEO-PIPELINES.md` |

---

## Convención de variables

Usamos números corridos (un botón = una variable = un GUID):

| # | Variable | Empresa | Grupo |
|---|---|---|---|
| 1 | `FABRIC_PIPELINE_ID_1` | Suministro | Facturas |
| 2 | `FABRIC_PIPELINE_ID_2` | Suministro | Facturas |
| 3 | `FABRIC_PIPELINE_ID_3` | Suministro | Facturas |
| 4 | `FABRIC_PIPELINE_ID_4` | Suministro | Complementos de pago |
| 5 | `FABRIC_PIPELINE_ID_5` | Suministro | Complementos de pago |
| 6 | `FABRIC_PIPELINE_ID_6` | Suministro | Complementos de pago |
| 7 | `FABRIC_PIPELINE_ID_7` | Suministro | Complementos de pago |
| 8 | `FABRIC_PIPELINE_ID_8` | Generación | Complementos de pago |
| 9 | `FABRIC_PIPELINE_ID_9` | Generación | Complementos de pago |
| 10 | `FABRIC_PIPELINE_ID_10` | Generación | Complementos de pago |
| 11 | `FABRIC_PIPELINE_ID_11` | Generación | Complementos de pago |
| 12 | `FABRIC_PIPELINE_ID_12` | Generación | Facturas |
| 13 | `FABRIC_PIPELINE_ID_13` | Generación | Facturas |
| 14 | `FABRIC_PIPELINE_ID_14` | Suministro | Facturación única suministro |
| 15 | `FABRIC_PIPELINE_ID_15` | Suministro | Facturación única suministro |
| 16+ | `FABRIC_PIPELINE_ID_16` … | (siguiente libre) | según corresponda |

Regla: **no reutilizar números**.

---

## Suministro

### Facturas

| # | Título en la UI | Clave interna | Variable `.env` | Pipeline ID (Fabric) |
|---|---|---|---|---|
| 1 | Actualizar Info Prefactura | `prefactura` | `FABRIC_PIPELINE_ID_1` | `a55406d5-17d1-4470-b89f-628ac11a018c` |
| 2 | Facturacion Pruebas | `primary` | `FABRIC_PIPELINE_ID_2` | `91049edc-df09-48cb-afda-51eaaa8fab4f` |
| 3 | Timbrar Facturas | `secondary` | `FABRIC_PIPELINE_ID_3` | `d61ccfa5-77a0-49af-8eba-2a1b8cf821bc` |

### Complementos de pago

| # | Título en la UI | Clave interna | Variable `.env` | Pipeline ID (Fabric) |
|---|---|---|---|---|
| 4 | Complementos de Pago Suministro Prueba | `comp_pago_sum_prueba` | `FABRIC_PIPELINE_ID_4` | `ba72213c-1b5c-483a-a1eb-cc4eab2d8b1a` |
| 5 | Complementos de Pago Suministro Produccion | `comp_pago_sum_prod` | `FABRIC_PIPELINE_ID_5` | `81a29006-0e8b-4293-b2e5-a8d2ef8c4d17` |
| 6 | Complementos de Pago Suministro Terceros Prueba | `comp_pago_sum_ter_prueba` | `FABRIC_PIPELINE_ID_6` | `9dbdd198-1107-420b-a8d3-4e4849814550` |
| 7 | Complementos de Pago Suministro Terceros Produccion | `comp_pago_sum_ter_prod` | `FABRIC_PIPELINE_ID_7` | `ff43ee7b-ae79-4543-a8c9-dd7a7ab18844` |

Links Fabric (referencia):

- Prueba: https://app.fabric.microsoft.com/groups/98d2093c-af4d-4e52-8484-32138645b5ce/pipelines/ba72213c-1b5c-483a-a1eb-cc4eab2d8b1a
- Producción: https://app.fabric.microsoft.com/groups/98d2093c-af4d-4e52-8484-32138645b5ce/pipelines/81a29006-0e8b-4293-b2e5-a8d2ef8c4d17
- Terceros Prueba: https://app.fabric.microsoft.com/groups/98d2093c-af4d-4e52-8484-32138645b5ce/pipelines/9dbdd198-1107-420b-a8d3-4e4849814550
- Terceros Producción: https://app.fabric.microsoft.com/groups/98d2093c-af4d-4e52-8484-32138645b5ce/pipelines/ff43ee7b-ae79-4543-a8c9-dd7a7ab18844

### Facturación única suministro

| # | Título en la UI | Clave interna | Variable `.env` | Pipeline ID (Fabric) |
|---|---|---|---|---|
| 14 | Prueba | `fact_unica_sum_prueba` | `FABRIC_PIPELINE_ID_14` | `1259c446-22b3-49e0-9217-1bded4cd31c3` |
| 15 | Producción | `fact_unica_sum_prod` | `FABRIC_PIPELINE_ID_15` | `e3d98b82-7522-4431-bea2-d4bda4d071f6` |

Links Fabric (referencia):

- Prueba: https://app.fabric.microsoft.com/groups/98d2093c-af4d-4e52-8484-32138645b5ce/pipelines/1259c446-22b3-49e0-9217-1bded4cd31c3
- Producción: https://app.fabric.microsoft.com/groups/98d2093c-af4d-4e52-8484-32138645b5ce/pipelines/e3d98b82-7522-4431-bea2-d4bda4d071f6

Descripciones:

| # | Descripción en la UI |
|---|---|
| 1 | Ejecuta el pipeline para actualizar la información de prefactura. |
| 2 | Ejecuta el pipeline para generar facturas de pruebas. |
| 3 | Ejecuta el pipeline de timbrado en Fabric. |
| 4 | Ejecuta el pipeline de prueba de complementos de pago (Suministro). |
| 5 | Ejecuta el pipeline de producción de complementos de pago (Suministro). |
| 6 | Ejecuta el pipeline de prueba de complementos de pago a terceros (Suministro). |
| 7 | Ejecuta el pipeline de producción de complementos de pago a terceros (Suministro). |
| 14 | Ejecuta el pipeline de prueba de facturación única (Suministro). |
| 15 | Ejecuta el pipeline de producción de facturación única (Suministro). |

---

## Generación

### Facturas

| # | Título en la UI | Clave interna | Variable `.env` | Pipeline ID (Fabric) |
|---|---|---|---|---|
| 12 | Facturación Prueba | `fact_gen_prueba` | `FABRIC_PIPELINE_ID_12` | `826c3f55-840d-4ba6-8cad-c49319458d82` |
| 13 | Facturación Producción | `fact_gen_prod` | `FABRIC_PIPELINE_ID_13` | `2e7c61e2-5bb7-471d-855a-f0d73cad382f` |

Links Fabric (referencia):

- Prueba: https://app.fabric.microsoft.com/groups/98d2093c-af4d-4e52-8484-32138645b5ce/pipelines/826c3f55-840d-4ba6-8cad-c49319458d82
- Producción: https://app.fabric.microsoft.com/groups/98d2093c-af4d-4e52-8484-32138645b5ce/pipelines/2e7c61e2-5bb7-471d-855a-f0d73cad382f

### Complementos de pago

| # | Título en la UI | Clave interna | Variable `.env` | Pipeline ID (Fabric) |
|---|---|---|---|---|
| 8 | Complementos de Pago Generacion Prueba | `comp_pago_gen_prueba` | `FABRIC_PIPELINE_ID_8` | `94649124-70d8-4aa7-977e-8f076dc13717` |
| 9 | Complementos de Pago Generacion Produccion | `comp_pago_gen_prod` | `FABRIC_PIPELINE_ID_9` | `573ef5bd-d873-4d8b-bc32-f6aaae130c74` |
| 10 | Complementos de Pago Generacion Terceros Prueba | `comp_pago_gen_ter_prueba` | `FABRIC_PIPELINE_ID_10` | `15aa2ee1-ded5-43ac-9d2e-5f6f98ddfd34` |
| 11 | Complementos de Pago Generacion Terceros Produccion | `comp_pago_gen_ter_prod` | `FABRIC_PIPELINE_ID_11` | `a9a1a29b-81e2-411a-9d6f-a8778ad86add` |

Links Fabric (referencia):

- Prueba: https://app.fabric.microsoft.com/groups/98d2093c-af4d-4e52-8484-32138645b5ce/pipelines/94649124-70d8-4aa7-977e-8f076dc13717
- Producción: https://app.fabric.microsoft.com/groups/98d2093c-af4d-4e52-8484-32138645b5ce/pipelines/573ef5bd-d873-4d8b-bc32-f6aaae130c74
- Terceros Prueba: https://app.fabric.microsoft.com/groups/98d2093c-af4d-4e52-8484-32138645b5ce/pipelines/15aa2ee1-ded5-43ac-9d2e-5f6f98ddfd34
- Terceros Producción: https://app.fabric.microsoft.com/groups/98d2093c-af4d-4e52-8484-32138645b5ce/pipelines/a9a1a29b-81e2-411a-9d6f-a8778ad86add

> Los siguientes botones nuevos empiezan en el número libre (`_16`, `_17`, …).

---

## Ejemplo en `.env`

```env
FABRIC_WORKSPACE_ID=98d2093c-af4d-4e52-8484-32138645b5ce

# --- Suministro / Facturas ---
FABRIC_PIPELINE_ID_1=a55406d5-17d1-4470-b89f-628ac11a018c
FABRIC_PIPELINE_ID_2=91049edc-df09-48cb-afda-51eaaa8fab4f
FABRIC_PIPELINE_ID_3=d61ccfa5-77a0-49af-8eba-2a1b8cf821bc

# --- Suministro / Complementos de pago ---
FABRIC_PIPELINE_ID_4=ba72213c-1b5c-483a-a1eb-cc4eab2d8b1a
FABRIC_PIPELINE_ID_5=81a29006-0e8b-4293-b2e5-a8d2ef8c4d17
FABRIC_PIPELINE_ID_6=9dbdd198-1107-420b-a8d3-4e4849814550
FABRIC_PIPELINE_ID_7=ff43ee7b-ae79-4543-a8c9-dd7a7ab18844

# --- Suministro / Facturación única ---
FABRIC_PIPELINE_ID_14=1259c446-22b3-49e0-9217-1bded4cd31c3
FABRIC_PIPELINE_ID_15=e3d98b82-7522-4431-bea2-d4bda4d071f6

# --- Generación / Facturas ---
FABRIC_PIPELINE_ID_12=826c3f55-840d-4ba6-8cad-c49319458d82
FABRIC_PIPELINE_ID_13=2e7c61e2-5bb7-471d-855a-f0d73cad382f

# --- Generación / Complementos de pago ---
FABRIC_PIPELINE_ID_8=94649124-70d8-4aa7-977e-8f076dc13717
FABRIC_PIPELINE_ID_9=573ef5bd-d873-4d8b-bc32-f6aaae130c74
FABRIC_PIPELINE_ID_10=15aa2ee1-ded5-43ac-9d2e-5f6f98ddfd34
FABRIC_PIPELINE_ID_11=a9a1a29b-81e2-411a-9d6f-a8778ad86add

# --- Próximos ---
# FABRIC_PIPELINE_ID_16=...
```

---

## Checklist para agregar un botón nuevo

1. Anotar en esta tabla: empresa, grupo, título, variable nueva, GUID.
2. Agregar la variable en `.env` y en `.env.local.example`.
3. Agregar la definición en `src/lib/fabric-pipelines.ts` (`PIPELINE_DEFINITIONS`) con:
   - `company: "suministro"` o `"generacion"`
   - `group: "facturas"`, `"complementos_pago"` o `"facturacion_unica_suministro"`
4. Si la clave interna es nueva, incluirla en el tipo `PipelineKey`.
5. Reiniciar / recompilar (`npm run build` + `npm start`, o `npm run dev`).

---

## Dónde sacar el Pipeline ID en Fabric

1. Entra al workspace de Fabric.
2. Abre el Data Pipeline.
3. Copia el GUID de la URL (`/pipelines/<GUID>`).
4. Pégalo en la variable correspondiente del `.env`.
