# Fabric Pipeline UI

Portal web para ejecutar Data Pipelines de Microsoft Fabric desde el navegador y consultar el historial de corridas.

## Cómo correr el proyecto

```bash
npm install
npm run dev
```

Abre http://localhost:3000 (historial: http://localhost:3000/history).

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

En la página principal (`/`) hay **tres tarjetas**. Cada una tiene su propio botón **Ejecutar**. El botón dispara un pipeline distinto según la tarjeta:

| Orden en pantalla | Título en la UI | Botón | ID del pipeline en Fabric | Variable en `.env` | Clave interna |
|---|---|---|---|---|---|
| 1ª tarjeta | **Actualizar Info Prefactura** | Ejecutar | `a55406d5-17d1-4470-b89f-628ac11a018c` | `FABRIC_PIPELINE_ID_3` | `prefactura` |
| 2ª tarjeta | **Facturacion Pruebas** | Ejecutar | `91049edc-df09-48cb-afda-51eaaa8fab4f` | `FABRIC_PIPELINE_ID` | `primary` |
| 3ª tarjeta | **Timbrar facturas de Prueba** | Ejecutar | `5e38696e-6fd4-40fe-8715-96aee9071da5` | `FABRIC_PIPELINE_ID_2` | `secondary` |

> Los IDs anteriores son los configurados actualmente en `.env`. Si cambias esas variables, actualiza también esta tabla.

### Qué hace cada uno (según la interfaz)

| Tarjeta | Descripción mostrada en pantalla |
|---|---|
| **Actualizar Info Prefactura** | Ejecuta el pipeline para actualizar la información de prefactura. |
| **Facturacion Pruebas** | Ejecuta el pipeline para generar facturas de pruebas. |
| **Timbrar facturas de Prueba** | Ejecuta el pipeline de prueba de la interfaz en Fabric. |

### Cómo saber cuál es cuál en Fabric

Los nombres visibles en la UI son etiquetas del portal. El pipeline real que se lanza lo define el **ID de Fabric** en tu `.env`:

- `FABRIC_PIPELINE_ID_3` (`a55406d5-17d1-4470-b89f-628ac11a018c`) → **Actualizar Info Prefactura**
- `FABRIC_PIPELINE_ID` (`91049edc-df09-48cb-afda-51eaaa8fab4f`) → **Facturacion Pruebas**
- `FABRIC_PIPELINE_ID_2` (`5e38696e-6fd4-40fe-8715-96aee9071da5`) → **Timbrar facturas de Prueba**

Para ver el nombre del pipeline en Microsoft Fabric: entra al workspace (`FABRIC_WORKSPACE_ID`) y busca el item con ese GUID.

### Flujo técnico (por si te pierdes)

1. Pulsas **Ejecutar** en una tarjeta.
2. El frontend llama a `POST /api/run-pipeline` con `{ "pipelineKey": "primary" }`, `"secondary"` o `"prefactura"`.
3. El backend resuelve el ID con `src/lib/fabric-pipelines.ts` y lanza el job en Fabric.
4. El historial (`/history`) muestra la columna **Pipeline** usando el mismo mapeo.

### Dónde cambiar títulos o añadir botones

Edita el array `PIPELINE_DEFINITIONS` en `src/lib/fabric-pipelines.ts`. Ahí están los títulos, descripciones y qué variable de entorno usa cada botón.

### Guía para ingeniería (notebooks y resumen en portal)

- Markdown: [`fabric/GUIA-SALIDA-NOTEBOOK-PORTAL.md`](fabric/GUIA-SALIDA-NOTEBOOK-PORTAL.md)
- PDF para compartir: [`fabric/GUIA-SALIDA-NOTEBOOK-PORTAL.pdf`](fabric/GUIA-SALIDA-NOTEBOOK-PORTAL.pdf)
