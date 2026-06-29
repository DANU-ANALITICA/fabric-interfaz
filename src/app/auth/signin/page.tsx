"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { Loader2 } from "lucide-react";

export default function SignInPage() {
  const [username, setUsername] = useState("invitado@saturnia.com");
  const [isAzureLoading, setIsAzureLoading] = useState(false);
  const [isLocalLoading, setIsLocalLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAzureSignIn = async () => {
    setIsAzureLoading(true);
    setError(null);
    try {
      // OAuth redirect works perfectly when we let NextAuth handle it directly
      await signIn("azure-ad", { callbackUrl: "/" });
    } catch (err: any) {
      // Only catch if it's not a Next.js redirect error
      if (err.message && !err.message.includes("NEXT_REDIRECT")) {
        console.error("Error signing in with Azure:", err);
        setError("Error al conectar con Azure Active Directory.");
        setIsAzureLoading(false);
      }
    }
  };

  const handleLocalSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username) return;
    setIsLocalLoading(true);
    setError(null);
    
    try {
      // By using redirect: false, we prevent NextAuth from throwing the internal redirect error,
      // allowing us to handle the redirection manually and bulletproofly.
      const result = await signIn("credentials", {
        username: username,
        redirect: false,
        callbackUrl: "/",
      });

      if (result?.error) {
        console.error("Credentials error:", result.error);
        setError("Error al iniciar sesión local. Inténtalo de nuevo.");
        setIsLocalLoading(false);
      } else {
        // Redirección manual segura
        window.location.href = "/";
      }
    } catch (err: any) {
      if (err.message && err.message.includes("NEXT_REDIRECT")) {
        window.location.href = "/";
        return;
      }
      console.error("Unexpected login error:", err);
      setError("Ocurrió un error inesperado al iniciar sesión.");
      setIsLocalLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: "80vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "24px 0"
    }} className="animate-fade-in">
      <div style={{
        width: "100%",
        maxWidth: "440px",
        backgroundColor: "var(--color-bg-surface)",
        border: "1px solid var(--color-border)",
        borderTop: "6px solid var(--color-primary-green)",
        borderRadius: "var(--radius-lg)",
        padding: "40px 32px",
        boxShadow: "var(--shadow-md)",
        display: "flex",
        flexDirection: "column",
        gap: "24px"
      }}>
        {/* Brand Header */}
        <div style={{ textAlign: "center", marginBottom: "8px" }}>
          <div style={{ 
            display: "inline-flex", 
            backgroundColor: "var(--color-primary-green)", 
            color: "#ffffff", 
            padding: "8px 16px", 
            borderRadius: "8px",
            fontSize: "1.5rem",
            fontWeight: 900,
            marginBottom: "16px",
            boxShadow: "0 4px 12px rgba(14, 110, 56, 0.15)"
          }}>
            S
          </div>
          <h2 style={{ 
            fontSize: "1.5rem", 
            fontWeight: 800, 
            color: "var(--color-primary-green)",
            margin: "0 0 6px 0"
          }}>
            Saturnia Portal
          </h2>
          <p style={{ 
            color: "var(--color-text-secondary)", 
            fontSize: "0.9rem",
            margin: 0
          }}>
            Ingresa para ejecutar pipelines de datos en Fabric
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div style={{
            padding: "12px 16px",
            borderRadius: "var(--radius-md)",
            backgroundColor: "rgba(239, 68, 68, 0.1)",
            border: "1px solid rgba(239, 68, 68, 0.2)",
            color: "var(--color-error)",
            fontSize: "0.85rem",
            fontWeight: 500
          }}>
            {error}
          </div>
        )}

        {/* Microsoft Azure Sign In */}
        <button
          onClick={handleAzureSignIn}
          disabled={isAzureLoading || isLocalLoading}
          style={{
            width: "100%",
            backgroundColor: "#ffffff",
            border: "1px solid #cbd5e1",
            borderRadius: "var(--radius-md)",
            padding: "12px 16px",
            color: "#334155",
            fontWeight: 600,
            fontSize: "0.95rem",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "10px",
            boxShadow: "0 1px 2px rgba(0, 0, 0, 0.05)",
            transition: "all 0.2s ease"
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.backgroundColor = "#f8fafc";
            e.currentTarget.style.borderColor = "#94a3b8";
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.backgroundColor = "#ffffff";
            e.currentTarget.style.borderColor = "#cbd5e1";
          }}
        >
          {isAzureLoading ? (
            <Loader2 className="animate-spin" size={18} color="#475569" />
          ) : (
            <svg width="18" height="18" viewBox="0 0 21 21">
              <rect x="1" y="1" width="9" height="9" fill="#f25022" />
              <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
              <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
              <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
            </svg>
          )}
          Iniciar sesión con Azure AD
        </button>

        {/* Divider */}
        <div style={{
          display: "flex",
          alignItems: "center",
          color: "var(--color-text-secondary)",
          fontSize: "0.85rem",
          fontWeight: 500,
          margin: "8px 0"
        }}>
          <div style={{ flex: 1, height: "1px", backgroundColor: "var(--color-border)" }}></div>
          <span style={{ padding: "0 12px", textTransform: "uppercase", letterSpacing: "0.05em" }}>o</span>
          <div style={{ flex: 1, height: "1px", backgroundColor: "var(--color-border)" }}></div>
        </div>

        {/* Local Test Sign In Form */}
        <form onSubmit={handleLocalSignIn} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div className="input-group" style={{ marginBottom: 0 }}>
            <label htmlFor="local-email" style={{ fontSize: "0.8rem", fontWeight: 700 }}>
              Modo de Prueba Local
            </label>
            <input
              type="text"
              id="local-email"
              placeholder="correo@ejemplo.com"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              disabled={isAzureLoading || isLocalLoading}
              style={{
                width: "100%",
                padding: "12px 16px",
                fontSize: "0.95rem"
              }}
            />
          </div>

          <button
            type="submit"
            className="btn-primary"
            disabled={!username || isAzureLoading || isLocalLoading}
            style={{ 
              width: "100%", 
              padding: "12px",
              fontSize: "0.95rem",
              backgroundColor: "var(--color-primary-green)"
            }}
          >
            {isLocalLoading ? (
              <>
                <Loader2 className="animate-spin" size={18} />
                Ingresando...
              </>
            ) : (
              "Ingresar como Invitado"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
