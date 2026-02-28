import { NextRequest, NextResponse } from "next/server";
import { AIChangeRequestSchema } from "@/lib/types";
import { createJob } from "@/lib/job-queue";
import { runAIChangeJob } from "@/lib/worker";

/**
 * POST /api/jobs
 * Start a new async job for AI changes
 */
export async function POST(request: NextRequest) {
  try {
    // Parse and validate request body
    const body = await request.json();
    const validated = AIChangeRequestSchema.parse(body);

    // Create job with validated payload
    const job = createJob({
      repositoryUrl: validated.repositoryUrl,
      githubToken: validated.githubToken,
      prompt: validated.prompt,
      baseBranch: validated.baseBranch,
      branchName: validated.branchName,
      agent: validated.agent,
      anthropicApiKey: validated.anthropicApiKey,
      openaiApiKey: validated.openaiApiKey,
      prConfig: validated.prConfig,
    });

    console.log(`[${new Date().toISOString()}] Job created: ${job.id}`);

    // Start job in background (fire and forget)
    runAIChangeJob(job.id).catch((err) => {
      console.error(`Job ${job.id} failed:`, err);
    });

    return NextResponse.json(
      {
        success: true,
        jobId: job.id,
        message: "Job started",
      },
      { status: 202 } // 202 Accepted
    );
  } catch (error) {
    console.error("Error creating job:", error);

    let errorMessage = "Failed to create job";
    if (error instanceof Error) {
      errorMessage = error.message;
    }

    return NextResponse.json(
      {
        success: false,
        error: errorMessage,
      },
      { status: 400 }
    );
  }
}
