import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { findExperiment, updateExperimentStatus } from "@/lib/manifest";

const UpdateExperimentSchema = z.object({
  status: z.enum(["paused", "resumed", "stopped"]).optional(),
  name: z.string().optional()
});

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const experimentId = params.id;
    
    const experiment = await findExperiment(experimentId);
    if (!experiment) {
      return NextResponse.json(
        { error: "Experiment not found" },
        { status: 404 }
      );
    }
    
    return NextResponse.json({ experiment });
    
  } catch (error) {
    console.error("Failed to get experiment:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const experimentId = params.id;
    const body = await request.json();
    const validated = UpdateExperimentSchema.parse(body);
    
    const experiment = await findExperiment(experimentId);
    if (!experiment) {
      return NextResponse.json(
        { error: "Experiment not found" },
        { status: 404 }
      );
    }
    
    // Handle status changes
    if (validated.status) {
      let newStatus: "queued"|"running"|"paused"|"stopped"|"done"|"error";
      
      switch (validated.status) {
        case "paused":
          newStatus = "paused";
          break;
        case "resumed":
          newStatus = experiment.status === "paused" ? "running" : experiment.status;
          break;
        case "stopped":
          newStatus = "stopped";
          break;
        default:
          return NextResponse.json(
            { error: "Invalid status" },
            { status: 400 }
          );
      }
      
      await updateExperimentStatus(experimentId, newStatus);
    }
    
    // Handle name updates
    if (validated.name) {
      // Update name in manifest
      const { readManifest, writeManifest } = await import("@/lib/manifest");
      const manifest = await readManifest();
      const experimentIndex = manifest.experiments.findIndex(e => e.id === experimentId);
      
      if (experimentIndex >= 0) {
        manifest.experiments[experimentIndex].name = validated.name;
        await writeManifest(manifest);
      }
    }
    
    // Return updated experiment
    const updatedExperiment = await findExperiment(experimentId);
    return NextResponse.json({ experiment: updatedExperiment });
    
  } catch (error) {
    console.error("Failed to update experiment:", error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request data", details: error.errors },
        { status: 400 }
      );
    }
    
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
