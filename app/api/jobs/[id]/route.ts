import { NextRequest, NextResponse } from "next/server";
import { getJob } from "@/lib/job-queue";

/**
 * GET /api/jobs/:id
 * Get job status and details
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: jobId } = await params;
    const job = getJob(jobId);

    if (!job) {
      return NextResponse.json(
        {
          success: false,
          error: "Job not found",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        job: {
          id: job.id,
          status: job.status,
          progress: job.progress,
          createdAt: job.createdAt,
          startedAt: job.startedAt,
          completedAt: job.completedAt,
          result: job.result,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error fetching job:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch job",
      },
      { status: 500 }
    );
  }
}
