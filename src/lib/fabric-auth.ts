export async function getFabricToken() {
  const tenantId = process.env.AZURE_TENANT_ID;
  const clientId = process.env.AZURE_CLIENT_ID;
  const clientSecret = process.env.AZURE_CLIENT_SECRET;

  if (!tenantId || !clientId || !clientSecret) {
    throw new Error("Missing Azure credentials in environment variables");
  }

  const url = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    scope: "https://api.fabric.microsoft.com/.default",
    grant_type: "client_credentials",
  });

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!response.ok) {
    const errorData = await response.json();
    console.error("Failed to get token:", errorData);
    const detail = errorData.error_description || errorData.error;
    throw new Error(
      detail?.includes("client secret")
        ? "Secret incorrecto: en .env debes usar el Value del secret, no el Secret ID."
        : `Error al obtener el token de Azure: ${detail || "revisa credenciales"}`
    );
  }

  const data = await response.json();
  return data.access_token as string;
}

export function parseFabricJobId(response: Response): string {
  const locationHeader = response.headers.get("Location");
  if (locationHeader) {
    const parts = locationHeader.split("/");
    return parts[parts.length - 1];
  }
  return "unknown";
}
