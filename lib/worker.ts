import {
  getJob,
  updateJobStatus,
  addLog,
  updateProgress,
  setJobResult,
} from "./job-queue";
import { createSandbox, getAgentCommand } from "./daytona";
import { parseRepositoryUrl, createPullRequest } from "./github";

/**
 * Run job to create AI-powered code changes
 */
export async function runAIChangeJob(jobId: string): Promise<void> {
  let job;
  try {
    job = getJob(jobId);
  } catch (e) {
    console.error(`Failed to get job ${jobId}:`, e);
    return;
  }
  if (!job) {
    console.error(`Job ${jobId} not found`);
    return;
  }

  const { payload } = job;
  let sandbox: any = null;

  try {
    // Mark job as running
    updateJobStatus(jobId, "running");
    addLog(jobId, "Job started");
    updateProgress(jobId, 5);

    // Parse repository URL
    addLog(jobId, `Parsing repository URL: ${payload.repositoryUrl}`);
    const { owner, repo } = parseRepositoryUrl(payload.repositoryUrl);
    updateProgress(jobId, 10);

    // Step 1: Create ephemeral sandbox
    addLog(jobId, "Creating ephemeral sandbox...");
    sandbox = await createSandbox();
    addLog(jobId, `Sandbox created: ${sandbox.id}`);
    updateProgress(jobId, 20);

    // Step 2: Clone repository
    addLog(jobId, `Cloning repository: ${payload.repositoryUrl}`);
    const repoWithAuth = payload.repositoryUrl.replace(
      "https://github.com/",
      `https://${payload.githubToken}@github.com/`
    );

    await sandbox.git.clone({
      repositoryUrl: repoWithAuth,
      branch: payload.baseBranch,
    });
    addLog(jobId, "Repository cloned successfully");
    updateProgress(jobId, 30);

    // Step 3: Create branch
    addLog(jobId, `Creating branch: ${payload.branchName}`);
    await sandbox.git.createBranch({
      name: payload.branchName,
    });
    addLog(jobId, "Branch created successfully");
    updateProgress(jobId, 40);

    // Step 4: Run agent CLI
    addLog(jobId, `Running ${payload.agent} agent...`);
    const agentCommand = getAgentCommand(payload.agent);

    const agentResult = await sandbox.process.executeCommand(agentCommand, {
      env: { PROMPT: payload.prompt },
    });

    addLog(jobId, "Agent execution completed");
    if (agentResult) {
      addLog(jobId, `Agent output:\n${agentResult}`);
    }
    updateProgress(jobId, 60);

    // Step 5: Stage changes
    addLog(jobId, "Staging changes...");
    await sandbox.git.add({
      files: ["."],
    });
    addLog(jobId, "Changes staged");
    updateProgress(jobId, 70);

    // Step 6: Commit changes
    addLog(jobId, "Committing changes...");
    await sandbox.git.commit({
      message: `AI changes: ${payload.prompt}`,
    });
    addLog(jobId, "Changes committed");
    updateProgress(jobId, 80);

    // Step 7: Push branch
    addLog(jobId, "Pushing branch to remote...");
    await sandbox.git.push({
      remote: "origin",
      branch: payload.branchName,
    });
    addLog(jobId, "Branch pushed successfully");
    updateProgress(jobId, 90);

    // Step 8: Create PR
    addLog(jobId, "Creating pull request...");
    const prResult = await createPullRequest({
      token: payload.githubToken,
      owner,
      repo,
      title: payload.prConfig.title,
      description: payload.prConfig.description,
      head: payload.branchName,
      base: payload.baseBranch,
    });

    addLog(jobId, `Pull request created: ${prResult.url}`);
    updateProgress(jobId, 100);

    // Mark job as completed with result
    setJobResult(jobId, {
      success: true,
      prUrl: prResult.url,
      branchName: payload.branchName,
    });
    updateJobStatus(jobId, "completed");
    addLog(jobId, "Job completed successfully");
  } catch (error) {
    console.error(`Job ${jobId} failed:`, error);

    const errorMessage = error instanceof Error ? error.message : String(error);
    addLog(jobId, `Error: ${errorMessage}`);

    setJobResult(jobId, {
      success: false,
      error: errorMessage,
    });
    updateJobStatus(jobId, "failed");

    // Cleanup sandbox if it was created
    if (sandbox) {
      try {
        await sandbox.delete();
        addLog(jobId, "Sandbox cleaned up after error");
      } catch (cleanupError) {
        console.error("Cleanup failed:", cleanupError);
        addLog(jobId, `Cleanup error: ${cleanupError}`);
      }
    }
  } finally {
    // Final cleanup
    if (sandbox && job.status === "completed") {
      try {
        await sandbox.delete();
        addLog(jobId, "Sandbox deleted");
      } catch (err) {
        console.error("Final cleanup failed:", err);
      }
    }
  }
}
