# Fabric Pipeline UI

Portal web para ejecutar Data Pipelines de Microsoft Fabric desde el navegador y consultar el historial de corridas.

## Cómo correr el proyecto

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) (historial: [http://localhost:3000/history](http://localhost:3000/history)).

Copia `.env.local.example` a `.env` y completa las credenciales de Azure/Fabric antes de ejecutar pipelines reales.

### Crear el `.env` en Windows (PowerShell)

El archivo `.env` **no viene en GitHub** (por seguridad). En la PC servidor, abre PowerShell y ejecuta **un comando por línea**:

```powershell
cd C:\Users\Saturnia\Desktop\fabric-interfaz
```

```powershell
copy .env.local.example .env
```

```powershell
notepad .env
```

> Ajusta la ruta del `cd` si la carpeta está en otro sitio o tiene otro nombre (por ejemplo `interfaz`). En Windows la carpeta del escritorio suele ser `Desktop`, aunque en pantalla diga **Escritorio**.

En el Bloc de notas, completa `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET` y los IDs de Fabric. Guarda y cierra.

---

## Botones del dashboard: qué pipeline ejecuta cada uno

La lista completa (empresa, botón, variable `.env` y Pipeline ID) está en:

**[MAPEO-PIPELINES.md](MAPEO-PIPELINES.md)** ← úsalo como lista maestra al agregar botones.

Resumen actual:

| # | Empresa | Grupo | Título en la UI | Variable `.env` | Pipeline ID |
|---|---|---|---|---|---|
| 1 | Suministro | Facturas | Actualizar Info Prefactura | `FABRIC_PIPELINE_ID_1` | `a55406d5-17d1-4470-b89f-628ac11a018c` |
| 2 | Suministro | Facturas | Facturacion Pruebas | `FABRIC_PIPELINE_ID_2` | `91049edc-df09-48cb-afda-51eaaa8fab4f` |
| 3 | Suministro | Facturas | Timbrar Facturas | `FABRIC_PIPELINE_ID_3` | `d61ccfa5-77a0-49af-8eba-2a1b8cf821bc` |
| 4 | Suministro | Complementos de pago | Complementos de Pago Suministro Prueba | `FABRIC_PIPELINE_ID_4` | `ba72213c-1b5c-483a-a1eb-cc4eab2d8b1a` |
| 5 | Suministro | Complementos de pago | Complementos de Pago Suministro Produccion | `FABRIC_PIPELINE_ID_5` | `81a29006-0e8b-4293-b2e5-a8d2ef8c4d17` |
| 6 | Suministro | Complementos de pago | Complementos de Pago Suministro Terceros Prueba | `FABRIC_PIPELINE_ID_6` | `9dbdd198-1107-420b-a8d3-4e4849814550` |
| 7 | Suministro | Complementos de pago | Complementos de Pago Suministro Terceros Produccion | `FABRIC_PIPELINE_ID_7` | `ff43ee7b-ae79-4543-a8c9-dd7a7ab18844` |
| 8 | Generación | Complementos de pago | Complementos de Pago Generacion Prueba | `FABRIC_PIPELINE_ID_8` | `94649124-70d8-4aa7-977e-8f076dc13717` |
| 9 | Generación | Complementos de pago | Complementos de Pago Generacion Produccion | `FABRIC_PIPELINE_ID_9` | `573ef5bd-d873-4d8b-bc32-f6aaae130c74` |
| 10 | Generación | Complementos de pago | Complementos de Pago Generacion Terceros Prueba | `FABRIC_PIPELINE_ID_10` | `15aa2ee1-ded5-43ac-9d2e-5f6f98ddfd34` |
| 11 | Generación | Complementos de pago | Complementos de Pago Generacion Terceros Produccion | `FABRIC_PIPELINE_ID_11` | `a9a1a29b-81e2-411a-9d6f-a8778ad86add` |
| 12 | Generación | Facturas | Facturación Prueba | `FABRIC_PIPELINE_ID_12` | `826c3f55-840d-4ba6-8cad-c49319458d82` |
| 13 | Generación | Facturas | Facturación Producción | `FABRIC_PIPELINE_ID_13` | `2e7c61e2-5bb7-471d-855a-f0d73cad382f` |
| 14 | Suministro | Facturación única suministro | Prueba | `FABRIC_PIPELINE_ID_14` | `1259c446-22b3-49e0-9217-1bded4cd31c3` |
| 15 | Suministro | Facturación única suministro | Producción | `FABRIC_PIPELINE_ID_15` | `e3d98b82-7522-4431-bea2-d4bda4d071f6` |

### Flujo técnico

1. Pulsas **Ejecutar** en una tarjeta.
2. El frontend llama a `POST /api/run-pipeline` con el `pipelineKey`.
3. El backend resuelve el ID con `src/lib/fabric-pipelines.ts` y lanza el job en Fabric.
4. El historial (`/history`) usa el mismo mapeo.

### Dónde añadir botones nuevos

1. Documentar en `MAPEO-PIPELINES.md`
2. Agregar variable en `.env` / `.env.local.example`
3. Agregar entrada en `PIPELINE_DEFINITIONS` (`src/lib/fabric-pipelines.ts`) con `company: "suministro"` o `"generacion"`

### Guía para ingeniería (notebooks y resumen en portal)

- Markdown: [fabric/GUIA-SALIDA-NOTEBOOK-PORTAL.md](fabric/GUIA-SALIDA-NOTEBOOK-PORTAL.md)
- PDF: [fabric/GUIA-SALIDA-NOTEBOOK-PORTAL.pdf](fabric/GUIA-SALIDA-NOTEBOOK-PORTAL.pdf)

