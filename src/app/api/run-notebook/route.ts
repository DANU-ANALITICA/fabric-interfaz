import { NextResponse } from 'next/server';
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { buildRunNotebookPayload } from "@/lib/fabric-payload";
import { getFabricToken, parseFabricJobId } from "@/lib/fabric-auth";
import { pipelineDbFields, savePipelineRun } from "@/lib/pipeline-run-db";

export async function POST(request: Request) {
  let userId = "";
  let parameters: any = {};

  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    userId = session.user.id;

    // Ensure the User record exists in the database to prevent foreign key errors
    const userEmail = session.user.email || "invitado@saturnia.com";
    const userName = session.user.name || "Usuario de Prueba";
    await prisma.user.upsert({
      where: { id: userId },
      update: { name: userName, email: userEmail },
      create: { id: userId, name: userName, email: userEmail }
    });

    const body = await request.json();
    parameters = body.parameters || {};

    const workspaceId = process.env.FABRIC_WORKSPACE_ID;
    const notebookId = process.env.FABRIC_NOTEBOOK_ID;

    // 1. Mock Mode (Local testing or missing variables)
    if (!workspaceId || !notebookId) {
      const mockJobId = `mock-job-${Date.now()}`;
      console.warn("Missing Fabric IDs in environment. Running in Mock Mode.");

      // Save the mock run to the database as InProgress
      await savePipelineRun({
        user: { connect: { id: userId } },
        jobId: mockJobId,
        status: "InProgress",
        ...pipelineDbFields(parameters),
      });

      return NextResponse.json({ jobId: mockJobId });
    }

    // 2. Real Microsoft Fabric Execution Mode
    let token;
    try {
      token = await getFabricToken();
    } catch (tokenErr: any) {
      // Record the execution failure immediately in the database
      await savePipelineRun({
        user: { connect: { id: userId } },
        status: "Failed",
        ...pipelineDbFields(parameters),
        errorMsg: tokenErr.message || "Failed to obtain Azure AD access token",
      });
      throw tokenErr;
    }

    const url = `https://api.fabric.microsoft.com/v1/workspaces/${workspaceId}/items/${notebookId}/jobs/instances?jobType=RunNotebook`;
    
    const payload = buildRunNotebookPayload(parameters);
    console.log("Fabric RunNotebook payload:", JSON.stringify(payload, null, 2));

    let response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
    } catch (fetchErr: any) {
      // Record connection failure in the database
      await savePipelineRun({
        user: { connect: { id: userId } },
        status: "Failed",
        ...pipelineDbFields(parameters),
        errorMsg: fetchErr.message || "Failed to reach Microsoft Fabric API endpoint",
      });
      throw fetchErr;
    }

    if (!response.ok) {
      const errData = await response.text();
      console.error("Fabric API error:", errData);
      
      let cleanErrorMessage = `Fabric API Error: ${response.statusText}`;
      try {
        const parsed = JSON.parse(errData);
        cleanErrorMessage = parsed.message || cleanErrorMessage;
      } catch (_) {}

      // Record API authorization or workspace permission failure in the database
      await savePipelineRun({
        user: { connect: { id: userId } },
        status: "Failed",
        ...pipelineDbFields(parameters),
        errorMsg: cleanErrorMessage,
      });

      throw new Error(cleanErrorMessage);
    }

    let jobId = parseFabricJobId(response);
    if (jobId === "unknown") {
      try {
        const data = await response.json();
        jobId = data.id || data.jobInstanceId || "unknown";
      } catch {
        console.warn("Could not parse Job ID from Fabric response");
      }
    }

    // Save successful start of real execution in database
    await savePipelineRun({
      user: { connect: { id: userId } },
      jobId: jobId,
      status: "InProgress",
      ...pipelineDbFields(parameters),
    });

    return NextResponse.json({ jobId });
  } catch (error: any) {
    console.error("Error running notebook:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
