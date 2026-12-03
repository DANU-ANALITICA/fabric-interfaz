import FabricViewExplorer from "@/components/FabricViewExplorer";

export default function VistasPage() {
  return (
    <div
      style={{
        maxWidth: "1500px",
        margin: "0 auto",
        width: "100%",
        padding: "24px 0 60px 0",
      }}
      className="animate-fade-in"
    >
      <div style={{ marginBottom: "28px" }}>
        <h1
          style={{
            fontSize: "2.25rem",
            fontWeight: 800,
            color: "var(--color-primary-green)",
            marginBottom: "8px",
          }}
        >
          Complementos de pago
        </h1>
        <p style={{ color: "var(--color-text-secondary)", fontSize: "1rem", maxWidth: "760px" }}>
          Elige Suministro o Generación, filtra por fecha de timbrado, marca las filas
          y arma el JSON con la misma estructura del pipeline.
        </p>
      </div>
      <FabricViewExplorer />
    </div>
  );
}
