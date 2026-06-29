import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export function pipelineDbFields(parameters: Record<string, string | undefined>) {
  return {
    paramDate: parameters.processDate || null,
    paramFile: parameters.fileName || null,
  };
}

export async function savePipelineRun(data: Prisma.PipelineRunCreateInput) {
  return prisma.pipelineRun.create({ data });
}
