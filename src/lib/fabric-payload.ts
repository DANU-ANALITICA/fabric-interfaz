/** Build request body for Fabric RunNotebook API (see Microsoft Learn). */
export function buildRunNotebookPayload(
  params: Record<string, string | undefined>
): Record<string, unknown> {
  const entries = Object.entries(params).filter(
    ([, value]) => value != null && String(value).trim() !== ""
  );

  if (entries.length === 0) {
    return { executionData: { compute: "Spark" } };
  }

  const parametersArray = entries.map(([name, value]) => ({
    name,
    value: String(value),
    type: "Text",
  }));

  // Formato anidado: Fabric inyecta una celda bajo "Parameters" con estos valores
  const parametersObject: Record<string, { value: string; type: string }> = {};
  for (const [name, value] of entries) {
    parametersObject[name] = { value: String(value), type: "string" };
  }

  return {
    parameters: parametersArray,
    executionData: {
      compute: "Spark",
      parameters: parametersObject,
    },
  };
}
