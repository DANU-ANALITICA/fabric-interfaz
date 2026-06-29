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
        <h2 style={{ 
          margin: 0, 
          fontSize: "1.25rem", 
          fontWeight: 800,
          color: "var(--color-primary-green)",
          display: "flex",
          alignItems: "center",
          gap: "8px"
        }}>
          <span style={{ 
            backgroundColor: "var(--color-primary-green)", 
            color: "#ffffff", 
            padding: "4px 10px", 
            borderRadius: "6px",
            fontSize: "1rem",
            fontWeight: 900
          }}>S</span>
          Saturnia <span style={{ fontWeight: 400, color: "var(--color-text-secondary)", fontSize: "1.1rem" }}>| Fabric Pipeline</span>
        </h2>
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
        </div>
      </div>
    </nav>
  );
}
