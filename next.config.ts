import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Evita que Turbopack empaquete un Prisma Client desactualizado
  serverExternalPackages: ["@prisma/client", "prisma", "mssql", "tedious"],
};

export default nextConfig;
