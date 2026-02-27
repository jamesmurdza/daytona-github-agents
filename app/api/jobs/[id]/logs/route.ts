import { NextRequest, NextResponse } from "next/server";
import { getJob } from "@/lib/job-queue";

/**
 * GET /api/jobs/:id/logs
 * Get job logs (can be polled)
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
        jobId: job.id,
        status: job.status,
        logs: job.logs,
        progress: job.progress,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error fetching logs:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch logs",
      },
      { status: 500 }
    );
  }
}
