import { randomUUID } from "crypto";

export type JobStatus = "pending" | "running" | "completed" | "failed";

export interface Job {
  id: string;
  status: JobStatus;
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  progress: number;
  logs: string[];
  result?: {
    success: boolean;
    prUrl?: string;
    branchName?: string;
    error?: string;
  };
  payload: {
    repositoryUrl: string;
    githubToken: string;
    prompt: string;
    baseBranch: string;
    branchName: string;
    agent: "claude" | "codex" | "opencode";
    anthropicApiKey?: string;
    openaiApiKey?: string;
    prConfig: {
      title: string;
      description?: string;
    };
  };
}

// In-memory job store (replace with Redis for production)
const jobs = new Map<string, Job>();

/**
 * Create a new job
 */
export function createJob(payload: Job["payload"]): Job {
  const job: Job = {
    id: randomUUID(),
    status: "pending",
    createdAt: new Date(),
    progress: 0,
    logs: [],
    payload,
  };

  jobs.set(job.id, job);
  return job;
}

/**
 * Get job by ID
 */
export function getJob(id: string): Job | null {
  return jobs.get(id) || null;
}

/**
 * Update job status
 */
export function updateJobStatus(id: string, status: JobStatus): Job | null {
  const job = jobs.get(id);
  if (!job) return null;

  job.status = status;
  if (status === "running" && !job.startedAt) {
    job.startedAt = new Date();
  }
  if ((status === "completed" || status === "failed") && !job.completedAt) {
    job.completedAt = new Date();
  }

  return job;
}

/**
 * Add log to job
 */
export function addLog(id: string, message: string): Job | null {
  const job = jobs.get(id);
  if (!job) return null;

  job.logs.push(`[${new Date().toISOString()}] ${message}`);
  return job;
}

/**
 * Update job progress
 */
export function updateProgress(id: string, progress: number): Job | null {
  const job = jobs.get(id);
  if (!job) return null;

  job.progress = Math.min(100, Math.max(0, progress));
  return job;
}

/**
 * Set job result
 */
export function setJobResult(
  id: string,
  result: Job["result"]
): Job | null {
  const job = jobs.get(id);
  if (!job) return null;

  job.result = result;
  return job;
}

/**
 * Get all jobs
 */
export function getAllJobs(): Job[] {
  return Array.from(jobs.values());
}

/**
 * Delete old jobs (cleanup)
 */
export function cleanupOldJobs(olderThanMs: number = 3600000): void {
  const now = Date.now();
  for (const [id, job] of jobs.entries()) {
    if (
      job.status !== "running" &&
      now - job.createdAt.getTime() > olderThanMs
    ) {
      jobs.delete(id);
    }
  }
}
