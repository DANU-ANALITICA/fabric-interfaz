import { complementoRouteHandlers } from "@/lib/complemento-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const handlers = complementoRouteHandlers("produccion");

export const POST = handlers.POST;
export const GET = handlers.GET;
