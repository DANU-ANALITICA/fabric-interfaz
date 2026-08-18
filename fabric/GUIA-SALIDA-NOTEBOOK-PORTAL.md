# Guía para ingeniería: salida de pipelines hacia el portal Fabric

**Proyecto:** fabric-pipeline-ui (Portal Saturnia)  
**Audiencia:** Ingeniería de datos / Fabric  
**Objetivo:** Que al terminar un pipeline el portal web muestre un resumen (tabla de clientes, totales, etc.)

---

## 1. Contexto

El portal web lanza pipelines de Microsoft Fabric y, cuando terminan en estado **Completed**, intenta leer un **resumen estructurado** para mostrarlo en pantalla.

El portal **no lee** los `print()` del notebook ni los logs del pipeline.  
Lo que necesita es el campo **`exitValue`** del notebook, generado con:

```python
mssparkutils.notebook.exit(...)
```

| Situación | Qué ve el usuario en el portal |
|---|---|
| Pipeline OK + `exitValue` con JSON válido | Tabla **Clientes procesados** con detalle |
| Pipeline OK pero **sin** `exitValue` | Mensaje: *"El pipeline terminó, pero el portal no pudo leer el exitValue del notebook..."* |
| Pipeline fallido | Mensaje de error con Job ID |

---

## 2. Pipelines que **sí** usan notebook

Al final del notebook (última celda), después de toda la lógica de negocio:

```python
import json

resumen = imprimir_clientes_resumen()  # debe devolver una lista de diccionarios

mssparkutils.notebook.exit(json.dumps({
    "total": len(resumen),
    "clientes": resumen,
}, ensure_ascii=False, default=str))
```

### Reglas importantes

- Solo debe haber **un** `mssparkutils.notebook.exit()` al final del notebook.
- El contenido debe ser **JSON válido** (texto).
- Usar `ensure_ascii=False` si hay acentos o caracteres especiales.
- Usar `default=str` si hay fechas, decimales u otros tipos no serializables.

### Función de ejemplo: `imprimir_clientes_resumen()`

Debe devolver una **lista de objetos** (uno por fila/cliente):

```python
def imprimir_clientes_resumen():
    return [
        {
            "cliente": "Cliente A",
            "rfc": "AAA010101AAA",
            "rpu": "111",
            "subtotal": 1000.0,
        },
        {
            "cliente": "Cliente B",
            "rfc": "BBB020202BBB",
            "rpu": "222",
            "subtotal": 2500.0,
        },
    ]
```

Si el resultado viene de un DataFrame de Spark:

```python
def imprimir_clientes_resumen():
    df = spark.sql("SELECT cliente, rfc, rpu, subtotal FROM mi_tabla_resumen")
    return [row.asDict() for row in df.collect()]
```

---

## 3. Formato JSON esperado por el portal

### Campos

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `total` | número | recomendado | Cantidad total de registros procesados |
| `clientes` | lista | sí* | Lista de objetos con el detalle por cliente |

\* El portal necesita al menos `clientes` con datos o un `total` mayor a cero.

### Campos por cliente (cada elemento de `clientes`)

El portal acepta nombres en **minúsculas** (preferido) o en **mayúsculas**:

| Campo portal | Alternativas aceptadas |
|---|---|
| `cliente` | `Cliente`, `CLIENTE` |
| `rfc` | `RFC`, `Rfc` |
| `rpu` | `RPU`, `Rpu` |
| `subtotal` | `Subtotal`, `SubTotal`, `SUBTOTAL` |

### Ejemplo de JSON final (exitValue)

```json
{
  "total": 2,
  "clientes": [
    {
      "cliente": "Cliente A",
      "rfc": "AAA010101AAA",
      "rpu": "111",
      "subtotal": 1000.0
    },
    {
      "cliente": "Cliente B",
      "rfc": "BBB020202BBB",
      "rpu": "222",
      "subtotal": 2500.0
    }
  ]
}
```

---

## 4. Pipelines que **no** usan notebook

Hoy el portal **solo** puede mostrar el resumen tabular si existe un notebook que devuelva `exitValue` con el JSON descrito arriba.

Si el pipeline es únicamente:

- Copy Data  
- Stored Procedure  
- Script SQL  
- Otras actividades sin notebook  

… el portal mostrará **Completado** y el **Job ID**, pero **no** la tabla de clientes.

### Solución recomendada: notebook al final del pipeline

No es necesario reescribir todo el pipeline. Basta agregar una actividad **Notebook** al final que lea el resultado que ya dejaron los pasos anteriores y empaquete el JSON.

```
[Copy Data] → [Transformación / SP] → [Notebook "Resumen portal"]
```

Ejemplo del notebook **Resumen portal**:

```python
import json

df = spark.sql("""
    SELECT cliente, rfc, rpu, subtotal
    FROM prefactura.resumen_ejecucion
""")

resumen = [row.asDict() for row in df.collect()]

mssparkutils.notebook.exit(json.dumps({
    "total": len(resumen),
    "clientes": resumen,
}, ensure_ascii=False, default=str))
```

La tabla `prefactura.resumen_ejecucion` (o la que corresponda) la deben poblar los pasos previos del pipeline.

---

## 5. Cómo probar que quedó bien

### En Microsoft Fabric

1. Ejecutar el pipeline (desde Fabric o desde el portal).
2. Ir a **Monitoring hub** → seleccionar la corrida → actividad **Notebook**.
3. Revisar **Output** / **exitValue**.
4. Confirmar que aparece el JSON con `total` y `clientes`.

### Desde el portal

1. Ir al dashboard (`/`).
2. Pulsar **Ejecutar** en la tarjeta del pipeline correspondiente.
3. Esperar estado **Completado**.
4. Verificar que aparece la sección **Clientes procesados** con la tabla.

---

## 6. Pipelines configurados en el portal (referencia)

Lista maestra actualizada: **[MAPEO-PIPELINES.md](../MAPEO-PIPELINES.md)**

| Botón | Empresa | Grupo | Tarjeta | Pipeline ID en Fabric |
|---|---|---|---|---|
| 1 | Suministro | General | Actualizar Info Prefactura | `a55406d5-17d1-4470-b89f-628ac11a018c` |
| 2 | Suministro | General | Facturacion Pruebas | `91049edc-df09-48cb-afda-51eaaa8fab4f` |
| 3 | Suministro | General | Timbrar Facturas | `d61ccfa5-77a0-49af-8eba-2a1b8cf821bc` |
| 4 | Suministro | Complementos de pago | Complementos de Pago Suministro Prueba | `ba72213c-1b5c-483a-a1eb-cc4eab2d8b1a` |
| 5 | Suministro | Complementos de pago | Complementos de Pago Suministro Produccion | `81a29006-0e8b-4293-b2e5-a8d2ef8c4d17` |
| 6 | Suministro | Complementos de pago | Complementos de Pago Suministro Terceros Prueba | `9dbdd198-1107-420b-a8d3-4e4849814550` |
| 7 | Suministro | Complementos de pago | Complementos de Pago Suministro Terceros Produccion | `ff43ee7b-ae79-4543-a8c9-dd7a7ab18844` |
| 8 | Generación | Complementos de pago | Complementos de Pago Generacion Prueba | `94649124-70d8-4aa7-977e-8f076dc13717` |
| 9 | Generación | Complementos de pago | Complementos de Pago Generacion Produccion | `573ef5bd-d873-4d8b-bc32-f6aaae130c74` |
| 10 | Generación | Complementos de pago | Complementos de Pago Generacion Terceros Prueba | `15aa2ee1-ded5-43ac-9d2e-5f6f98ddfd34` |
| 11 | Generación | Complementos de pago | Complementos de Pago Generacion Terceros Produccion | `a9a1a29b-81e2-411a-9d6f-a8778ad86add` |
| 12 | Generación | Facturas | Facturación Prueba | `826c3f55-840d-4ba6-8cad-c49319458d82` |
| 13 | Generación | Facturas | Facturación Producción | `2e7c61e2-5bb7-471d-855a-f0d73cad382f` |
| 14 | Suministro | Facturación única suministro | Prueba | `1259c446-22b3-49e0-9217-1bded4cd31c3` |
| 15 | Suministro | Facturación única suministro | Producción | `e3d98b82-7522-4431-bea2-d4bda4d071f6` |

Cada pipeline que deba mostrar resumen en el portal necesita cumplir esta guía en su notebook (propio o el de cierre al final).

---

## 7. Referencia técnica en el repositorio

| Archivo | Qué contiene |
|---|---|
| `fabric/notebook-pruebas.py` | Ejemplo de notebook en Fabric |
| `src/lib/fabric-pipeline-output.ts` | Lógica que lee y parsea el `exitValue` |
| `src/components/PipelineRunner.tsx` | UI que muestra la tabla de clientes |

---

## 8. Resumen ejecutivo

> Para que el portal muestre el resumen al terminar un pipeline, alguna actividad del pipeline debe ser un **notebook** que finalice con `mssparkutils.notebook.exit(JSON)`, donde el JSON incluya **`total`** y **`clientes`** (lista de dicts con cliente, rfc, rpu, subtotal).  
> Si el pipeline hoy no tiene notebook, agregar uno al final que lea el resultado de los pasos anteriores y devuelva ese JSON.

---

*Documento generado para el equipo de ingeniería — Portal Fabric Pipeline UI.*
