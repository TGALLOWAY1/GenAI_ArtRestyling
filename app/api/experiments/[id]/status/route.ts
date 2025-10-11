import { NextRequest, NextResponse } from "next/server";
import { findExperiment } from "@/lib/manifest";
import { getVariationsForOriginal } from "@/lib/manifest";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const experimentId = params.id;
    
    // Find experiment
    const experiment = await findExperiment(experimentId);
    if (!experiment) {
      return NextResponse.json(
        { error: "Experiment not found" },
        { status: 404 }
      );
    }
    
    // Get variations created by this experiment
    const variations = await getVariationsForOriginal(experiment.sourceId);
    const experimentVariations = variations.filter(v => v.experimentId === experimentId);
    
    return NextResponse.json({
      experiment,
      variations: experimentVariations,
      progress: {
        completed: experiment.totalCompleted,
        total: experiment.totalPlanned,
        percentage: Math.round((experiment.totalCompleted / experiment.totalPlanned) * 100),
        status: experiment.status
      }
    });
    
  } catch (error) {
    console.error("Failed to get experiment status:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
