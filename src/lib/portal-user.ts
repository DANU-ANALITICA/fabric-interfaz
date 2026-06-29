import { prisma } from "@/lib/prisma";

export const PORTAL_USER_ID = "portal-system-user";

export async function ensurePortalUser() {
  return prisma.user.upsert({
    where: { id: PORTAL_USER_ID },
    update: { name: "Portal Fabric", email: "portal@saturnia.local" },
    create: {
      id: PORTAL_USER_ID,
      name: "Portal Fabric",
      email: "portal@saturnia.local",
    },
  });
}
