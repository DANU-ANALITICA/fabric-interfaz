/** Body for Fabric Data Pipeline on-demand run (jobType=Pipeline). */
export function buildRunDataPipelinePayload(ownerUpn?: string | null) {
  if (!ownerUpn) {
    return {};
  }
  return {
    executionData: {
      OwnerUserPrincipalName: ownerUpn,
    },
  };
}
