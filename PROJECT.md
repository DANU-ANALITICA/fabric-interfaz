# Portal de Microsoft Fabric (fabric-pipeline-ui)

Este documento resume el estado actual del proyecto, la arquitectura, las funcionalidades implementadas y los posibles siguientes pasos a realizar.

## 📝 Descripción del Proyecto
El **Portal de Microsoft Fabric** es una aplicación web construida con Next.js diseñada para que los usuarios (en el contexto de Saturnia) puedan desencadenar la ejecución de Notebooks o pipelines de datos alojados en Microsoft Fabric. 

La aplicación permite a los usuarios:
1. Iniciar procesamientos indicando parámetros específicos (fecha y nombre de archivo).
2. Monitorear en tiempo real el progreso de los trabajos en Fabric (mediante encuestas de estado/polling).
3. Ver un historial de ejecuciones guardadas en una base de datos local (SQLite).

## 🏗 Arquitectura y Tecnologías
- **Framework:** Next.js 15 (App Router).
- **Base de Datos:** SQLite (`dev.db`).
- **ORM:** Prisma (manejo de base de datos y migraciones).
- **Autenticación:** NextAuth.js (v5 Beta) con `PrismaAdapter`.
- **Estilos:** CSS Modules / Variables globales y Tailwind CSS (parcialmente configurado).
- **Iconos:** Lucide React.

## ✅ Lo que se ha hecho (Implementado)

1. **Estructura Base:**
   - Proyecto inicializado con Next.js y TypeScript.
   - Configuración de variables de entorno y conexión a la base de datos SQLite.

2. **Base de Datos (Prisma):**
   - Modelos de Autenticación (`User`, `Account`, `Session`, `VerificationToken`).
   - Modelo principal de la aplicación (`PipelineRun`) para registrar las ejecuciones, guardando usuario, job ID de Fabric, parámetros (fecha, archivo), estado y marcas de tiempo.

3. **Interfaz de Usuario (Frontend):**
   - **Página Principal (`/`):** Contiene el componente interactivo `PipelineRunner` que permite rellenar los parámetros del pipeline e iniciarlo.
   - **Componente `PipelineRunner`:** 
     - Formulario con validaciones para capturar `paramDate` y `paramFile`.
     - Sistema de *polling* que consulta continuamente a la API interna por el estado del trabajo en Fabric (En cola, En progreso, Completado, Fallido).
     - Visualización de estado en tiempo real (spinners y mensajes).
   - **Página de Historial (`/history`):** Protegida por autenticación, consulta a la base de datos todas las ejecuciones realizadas y las muestra en una tabla formateada y estilizada.

4. **Integración Backend (API Routes):**
   - Endpoint para iniciar la ejecución (`/api/run-notebook`).
   - Endpoint para consultar el estado de la ejecución (`/api/job-status`).

## ⏳ Qué está pendiente (Siguientes Pasos)

1. **Integración Real con Fabric:**
   - Verificar y asegurar que los endpoints `/api/run-notebook` y `/api/job-status` tengan implementadas las llamadas REST reales hacia la API de Microsoft Fabric, usando el Client ID, Client Secret, y Tenant ID de Azure/Fabric.
   
2. **Autenticación en Producción:**
   - Configurar proveedores de login reales (ej. Azure Active Directory / Entra ID, Google o Credentials) en `auth.ts`, ya que actualmente parece estar preparado pero quizás usando una sesión de prueba.

3. **Despliegue (Deploy):**
   - Migrar la base de datos de SQLite a PostgreSQL o MySQL para entornos de producción.
   - Desplegar la aplicación (por ejemplo en Vercel, AWS o un servidor interno de la empresa).

4. **Mejoras UI/UX:**
   - Añadir una barra de navegación (Header/Navbar) para moverse fácilmente entre "Lanzador de Pipeline", "Historial" y "Cerrar Sesión".
   - Paginación en la tabla del historial (si crece mucho la cantidad de ejecuciones).
