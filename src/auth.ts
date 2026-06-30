import NextAuth from "next-auth"
import AzureADProvider from "next-auth/providers/azure-ad"
import CredentialsProvider from "next-auth/providers/credentials"
import type { Provider } from "next-auth/providers"
import { PrismaAdapter } from "@auth/prisma-adapter"
import { prisma } from "./lib/prisma"

const tenantId = process.env.AZURE_TENANT_ID || "common";

const providers: Provider[] = [
  AzureADProvider({
    clientId: process.env.AZURE_CLIENT_ID || "dummy-client-id",
    clientSecret: process.env.AZURE_CLIENT_SECRET || "dummy-client-secret",
    issuer: `https://login.microsoftonline.com/${tenantId}/v2.0`,
  }),
];

// Solo habilitar el modo de prueba local si no estamos en producción
if (process.env.NODE_ENV !== "production") {
  providers.push(
    CredentialsProvider({
      name: "Modo de Prueba Local",
      credentials: {
        username: { label: "Cualquier Usuario", type: "text", placeholder: "test@example.com" },
      },
      async authorize(credentials) {
        // Usuario de prueba para desarrollo local
        return { id: "test-user-id", name: "Usuario de Prueba", email: credentials?.username as string || "test@example.com" }
      }
    })
  );
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers,
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/auth/signin",
  },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider === "azure-ad") {
        const requiredTenantId = process.env.AZURE_TENANT_ID;
        
        // Validar que el usuario pertenezca al Tenant de la organización (profile.tid en Azure)
        if (requiredTenantId && requiredTenantId !== "dummy-tenant-id" && profile?.tid && profile.tid !== requiredTenantId) {
          console.warn(`Intento de login denegado. Tenant recibido: ${profile.tid}. Tenant esperado: ${requiredTenantId}`);
          return false; // Bloquea el acceso a usuarios de otros tenants
        }

        // NOTA: Si deseas ser aún más estricto, puedes descomentar y usar esta validación por dominio:
        // const allowedDomain = "tu-organizacion.com";
        // if (profile?.preferred_username && typeof profile.preferred_username === 'string' && !profile.preferred_username.endsWith(`@${allowedDomain}`)) {
        //   console.warn("Intento de login denegado para un dominio no autorizado:", profile.preferred_username);
        //   return false;
        // }
      }
      return true; // Permite el inicio de sesión
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
  },
})
