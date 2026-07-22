# Guía de instalación — Fabric Interfaz

Instrucciones simples para instalar y abrir el portal en una PC Windows.

---

## Qué necesitas antes

1. **Node.js** (versión LTS) — https://nodejs.org/
2. **Git** — https://git-scm.com/download/win

Después de instalarlos, **cierra PowerShell y ábrelo de nuevo**.

Comprueba que funcionen:

```powershell
node --version
```

```powershell
npm --version
```

```powershell
git --version
```

Si alguno dice que no se reconoce, reinstálalo o reinicia la PC.

---

## Instalación (solo la primera vez)

Abre PowerShell y ejecuta **un comando a la vez**.

### 1. Descargar el proyecto

```powershell
cd C:\Users\Alejandro
```

```powershell
git clone https://github.com/DANU-ANALITICA/fabric-interfaz.git
```

```powershell
cd fabric-interfaz
```

### 2. Crear el archivo de configuración

```powershell
copy .env.local.example .env
```

```powershell
notepad .env
```

En el Bloc de notas, completa las credenciales de Azure y Fabric.

**Obligatorio:** al inicio del archivo debe estar esta línea:

```env
DATABASE_URL="file:./dev.db"
```

También necesitas (valores reales de Saturnia):

- `AZURE_TENANT_ID`
- `AZURE_CLIENT_ID`
- `AZURE_CLIENT_SECRET`
- `FABRIC_WORKSPACE_ID`
- `FABRIC_PIPELINE_ID_1`
- `FABRIC_PIPELINE_ID_2`
- `FABRIC_PIPELINE_ID_3`

Guarda y cierra el Bloc de notas.

> Si el archivo se guarda como `.env.txt`, renómbralo a `.env` (sin `.txt`).

### 3. Instalar y preparar

```powershell
cd C:\Users\Alejandro\fabric-interfaz
```

```powershell
npm install
```

```powershell
npx prisma db push
```

```powershell
npm run build
```

Si algo sale en rojo, detente y revisa el mensaje de error.

---

## Cómo abrir la aplicación (cada vez que la uses)

1. Abre PowerShell.
2. Entra a la carpeta:

```powershell
cd C:\Users\Alejandro\fabric-interfaz
```

3. Arranca la app:

```powershell
npm start
```

4. Abre el navegador en:

**http://localhost:3000**

5. Para usarla desde otra PC de la misma red, usa la IP de esta computadora, por ejemplo:

**http://192.168.100.20:3000**

(Cambia la IP por la de tu PC servidor.)

### Para cerrar la aplicación

En la ventana de PowerShell, pulsa `Ctrl + C`.

---

## Problemas frecuentes

| Problema | Qué hacer |
|---|---|
| `git` / `node` / `npm` no se reconoce | Cerrar PowerShell, abrir uno nuevo, o reinstalar |
| Error `DATABASE_URL` | Agregar `DATABASE_URL="file:./dev.db"` al `.env` |
| El `.env` está en Descargas | Copiarlo a `C:\Users\Alejandro\fabric-interfaz\.env` |
| El archivo se llama `.env.txt` | Renombrarlo a `.env` |
| No abre en el navegador | Verificar que `npm start` siga corriendo en PowerShell |

---

## Resumen rápido

**Primera vez:** clonar → crear `.env` → `npm install` → `npx prisma db push` → `npm run build`

**Usar después:** `cd C:\Users\Alejandro\fabric-interfaz` → `npm start` → abrir http://localhost:3000
