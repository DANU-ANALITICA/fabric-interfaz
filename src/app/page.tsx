import PipelineRunner from "@/components/PipelineRunner";
import { Database } from "lucide-react";

export default function Home() {
  return (
    <main className="container">
      <div className="header">
        <div style={{ display: "flex", justifyContent: "center", marginBottom: "16px" }}>
          <div style={{ 
            backgroundColor: "var(--color-bg-elevated)", 
            padding: "16px", 
            borderRadius: "50%",
            boxShadow: "var(--shadow-glow)"
          }}>
            <Database size={48} color="var(--color-primary-green)" />
          </div>
        </div>
        <h1>Portal de Facturación</h1>
        <p>Corre tus pipelines de Fabric desde aquí.</p>
      </div>
      
      <PipelineRunner />
    </main>
  );
}
