# =============================================================================
# NOTEBOOK "pruebas" — copiar en Microsoft Fabric
# =============================================================================
#
# PARÁMETROS DEL PORTAL / PIPELINE (celda marcada como "Parameters"):
#   processDate, fileName  → vienen del formulario o Base parameters del pipeline
#
# CORREO (valores FIJOS abajo, NO usa la interfaz del portal):
#   Edita NOTIFY_EMAIL, EMAIL_MESSAGE, etc. en la celda "CORREO — CONFIG"
#
# Environment del notebook (una sola vez):
#   GRAPH_TENANT_ID, GRAPH_CLIENT_ID, GRAPH_CLIENT_SECRET, SENDER_EMAIL
#
# =============================================================================

# --- CELDA 1: PARAMETERS (marcar como parámetros en Fabric) ---

processDate = "SIN_PORTAL"
fileName = "SIN_PORTAL.csv"

# =============================================================================
# --- CELDA 2: DIAGNÓSTICO (import os si usas variables de entorno aquí) ---

import os

print("=== PARAMETROS RECIBIDOS EN ESTA EJECUCION ===")
print("processDate =", processDate)
print("fileName    =", fileName)
print("============================================")

# =============================================================================
# --- CELDA 3: CORREO — CONFIG (valores fijos; edita aquí) ---

NOTIFY_EMAIL = "lucia.balli@danuanalitica.com"
EMAIL_MESSAGE = "CORREO DE FABRIC"
EMAIL_PROCESS_DATE = "2024-01-01"
EMAIL_FILE_NAME = "archivo_por_defecto.csv"

# =============================================================================
# --- CELDA 4: Función de correo (credenciales en Environment) ---

import json
import os
import urllib.parse
import urllib.request

GRAPH_TENANT_ID = os.environ.get("GRAPH_TENANT_ID", "")
GRAPH_CLIENT_ID = os.environ.get("GRAPH_CLIENT_ID", "")
GRAPH_CLIENT_SECRET = os.environ.get("GRAPH_CLIENT_SECRET", "")
SENDER_EMAIL = os.environ.get("SENDER_EMAIL", "")


def get_graph_token() -> str:
    if not all([GRAPH_TENANT_ID, GRAPH_CLIENT_ID, GRAPH_CLIENT_SECRET]):
        raise ValueError("Faltan GRAPH_TENANT_ID, GRAPH_CLIENT_ID o GRAPH_CLIENT_SECRET en Environment.")
    url = f"https://login.microsoftonline.com/{GRAPH_TENANT_ID}/oauth2/v2.0/token"
    body = urllib.parse.urlencode({
        "client_id": GRAPH_CLIENT_ID,
        "client_secret": GRAPH_CLIENT_SECRET,
        "scope": "https://graph.microsoft.com/.default",
        "grant_type": "client_credentials",
    }).encode()
    req = urllib.request.Request(url, data=body, method="POST",
        headers={"Content-Type": "application/x-www-form-urlencoded"})
    with urllib.request.urlopen(req) as resp:
        data = json.loads(resp.read().decode())
    if "access_token" not in data:
        raise RuntimeError(f"Token error: {data}")
    return data["access_token"]


def send_pipeline_notification_fabric(
    processDate: str,
    fileName: str,
    emailMessage: str,
    notifyEmail: str,
) -> str:
    if not SENDER_EMAIL:
        raise ValueError("Falta SENDER_EMAIL en Environment.")

    token = get_graph_token()
    subject = f"[Fabric] Pipeline – {processDate}"
    body_text = f"""Hola,

{emailMessage}

Detalle:
- Fecha: {processDate}
- Archivo: {fileName}

— Notebook pruebas (Saturnia)
"""
    payload = {
        "message": {
            "subject": subject,
            "body": {"contentType": "Text", "content": body_text},
            "toRecipients": [{"emailAddress": {"address": notifyEmail}}],
        },
        "saveToSentItems": True,
    }
    url = f"https://graph.microsoft.com/v1.0/users/{urllib.parse.quote(SENDER_EMAIL)}/sendMail"
    req = urllib.request.Request(
        url, data=json.dumps(payload).encode(), method="POST",
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req) as resp:
        status = resp.status
    return f"Correo aceptado por Graph para {notifyEmail} desde {SENDER_EMAIL}. Status={status}"


# =============================================================================
# --- CELDA 5: Enviar correo (literales fijos de la celda CONFIG, no del portal) ---

resultado = send_pipeline_notification_fabric(
    processDate=EMAIL_PROCESS_DATE,
    fileName=EMAIL_FILE_NAME,
    emailMessage=EMAIL_MESSAGE,
    notifyEmail=NOTIFY_EMAIL,
)
print(resultado)

# --- Resto del notebook (consultas, exit con JSON, etc.) ---
