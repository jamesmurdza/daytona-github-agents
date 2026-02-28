import { NextRequest, NextResponse } from "next/server";
import { AIChangeRequestSchema } from "@/lib/types";
import { createJob, getAllJobs } from "@/lib/job-queue";
import { runAIChangeJob } from "@/lib/worker";

/**
 * GET /api/jobs
 * List all jobs (most recent first)
 */
export async function GET() {
  try {
    const jobs = getAllJobs()
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((job) => ({
        id: job.id,
        status: job.status,
        progress: job.progress,
        createdAt: job.createdAt,
        startedAt: job.startedAt,
        completedAt: job.completedAt,
        result: job.result,
        repositoryUrl: job.payload.repositoryUrl,
        branchName: job.payload.branchName,
        baseBranch: job.payload.baseBranch,
        agent: job.payload.agent,
        title: job.payload.prConfig.title,
      }));

    return NextResponse.json({ success: true, jobs }, { status: 200 });
  } catch (error) {
    console.error("Error listing jobs:", error);
    return NextResponse.json(
      { success: false, error: "Failed to list jobs" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/jobs
 * Start a new async job for AI changes
 */
export async function POST(request: NextRequest) {
  try {
    // Parse and validate request body
    const body = await request.json();
    const validated = AIChangeRequestSchema.parse(body);

    // Derive prompt: if both prompt and title, concat; if no prompt, use title
    const title = validated.prConfig.title;
    let effectivePrompt = title;
    if (validated.prompt && validated.prompt.trim()) {
      effectivePrompt = `${title}\n\n${validated.prompt}`;
    }

    // Create job with validated payload
    const job = createJob({
      repositoryUrl: validated.repositoryUrl,
      githubToken: validated.githubToken,
      prompt: effectivePrompt,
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
