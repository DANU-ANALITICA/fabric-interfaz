import Link from "next/link";

export default function Navbar() {
  return (
    <nav style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      padding: "18px 32px",
      borderBottom: "1px solid var(--color-border)",
      backgroundColor: "var(--color-bg-surface)",
      boxShadow: "0 2px 4px rgba(15, 23, 42, 0.02)",
      marginBottom: "24px"
    }}>
      <div style={{ display: "flex", gap: "32px", alignItems: "center" }}>
        <Link href="/" aria-label="Saturnia" style={{ display: "flex", alignItems: "center", gap: "14px", textDecoration: "none" }}>
          <img
            src="/saturnia-logo.png"
            alt="Saturnia"
            style={{ height: "42px", width: "auto", display: "block" }}
          />
          <span style={{ fontWeight: 500, color: "var(--color-text-secondary)", fontSize: "1.05rem" }}>
            Fabric Pipeline
          </span>
        </Link>
        <div style={{ display: "flex", gap: "20px" }}>
          <Link href="/" style={{ 
            color: "var(--color-text-primary)", 
            textDecoration: "none", 
            fontWeight: 600,
            fontSize: "0.95rem"
          }}>
            Dashboard
          </Link>
          <Link href="/history" style={{ 
            color: "var(--color-text-secondary)", 
            textDecoration: "none", 
            fontWeight: 500,
            fontSize: "0.95rem"
          }}>
            Historial
          </Link>
          <Link href="/vistas" style={{ 
            color: "var(--color-text-secondary)", 
            textDecoration: "none", 
            fontWeight: 500,
            fontSize: "0.95rem"
          }}>
            Vistas
          </Link>
        </div>
      </div>
    </nav>
  );
}
