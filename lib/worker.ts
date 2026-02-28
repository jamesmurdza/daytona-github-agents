import {
  getJob,
  updateJobStatus,
  addLog,
  updateProgress,
  setJobResult,
} from "./job-queue";
import { createSandbox, getAgentCommand } from "./daytona";
import { parseRepositoryUrl, createPullRequest, getGitHubUser, checkBranchExists } from "./github";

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

    // Parse repository URL and get user info
    addLog(jobId, `Parsing repository URL: ${payload.repositoryUrl}`);
    const { owner, repo } = parseRepositoryUrl(payload.repositoryUrl);
    const gitUser = await getGitHubUser(payload.githubToken);
    addLog(jobId, `Authenticated as: ${gitUser.name} <${gitUser.email}>`);

    // Check if branch already exists
    const branchExists = await checkBranchExists(payload.githubToken, owner, repo, payload.branchName);
    if (branchExists) {
      throw new Error(`Branch '${payload.branchName}' already exists on remote. Please choose a different branch name.`);
    }

    updateProgress(jobId, 10);

    // Step 1: Create ephemeral sandbox
    addLog(jobId, "Creating ephemeral sandbox...");
    sandbox = await createSandbox();
    addLog(jobId, `Sandbox created: ${sandbox.id}`);
    updateProgress(jobId, 20);

    const repoPath = `/home/daytona/repo`;

    console.log(`DEBUG: repoPath=${repoPath}`);
    console.log(`DEBUG: baseBranch=${payload.baseBranch}`);
    console.log(`DEBUG: repositoryUrl=${payload.repositoryUrl}`);
    addLog(jobId, `DEBUG: repoPath=${repoPath}`);
    addLog(jobId, `DEBUG: baseBranch=${payload.baseBranch}`);
    addLog(jobId, `DEBUG: repositoryUrl=${payload.repositoryUrl}`);

    // Step 2: Clone repository (SDK v0.148 signature: url, path, branch?, commitId?, username?, password?)
    addLog(jobId, `Cloning repository: ${payload.repositoryUrl}`);
    try {
      await sandbox.git.clone(
        payload.repositoryUrl,
        repoPath,
        payload.baseBranch,
        undefined, // commitId
        gitUser.username, // GitHub username for token auth
        payload.githubToken // password (token)
      );
    } catch (cloneErr: any) {
      console.log(`DEBUG: clone error: ${cloneErr.message}`);
      console.log(`DEBUG: clone statusCode: ${cloneErr.statusCode}`);
      console.log(`DEBUG: clone headers: ${JSON.stringify(cloneErr.headers)}`);
      addLog(jobId, `DEBUG: clone error: ${cloneErr.message}`);
      addLog(jobId, `DEBUG: clone statusCode: ${cloneErr.statusCode}`);
      addLog(jobId, `DEBUG: clone headers: ${JSON.stringify(cloneErr.headers)}`);
      throw cloneErr;
    }
    addLog(jobId, "Repository cloned successfully");
    updateProgress(jobId, 30);

    // Step 3: Create branch (SDK signature: path, name)
    addLog(jobId, `Creating branch: ${payload.branchName}`);
    await sandbox.git.createBranch(repoPath, payload.branchName);
    addLog(jobId, "Branch created successfully");
    updateProgress(jobId, 40);

    // Step 4: Run agent CLI (SDK signature: command, cwd?, env?, timeout?)
    addLog(jobId, `Running ${payload.agent} agent...`);
    const agentCommand = getAgentCommand(payload.agent);

    const agentResult = await sandbox.process.executeCommand(
      agentCommand,
      repoPath,
      { PROMPT: payload.prompt }
    );

    addLog(jobId, "Agent execution completed");
    if (agentResult && agentResult.result) {
      addLog(jobId, `Agent output:\n${agentResult.result}`);
    }
    updateProgress(jobId, 60);

    // Step 5: Stage changes (SDK signature: path, files[])
    addLog(jobId, "Staging changes...");
    await sandbox.git.add(repoPath, ["."]);
    addLog(jobId, "Changes staged");
    updateProgress(jobId, 70);

    // Check git status before committing
    const status = await sandbox.git.status(repoPath);
    console.log(`DEBUG: git status:`, JSON.stringify(status));
    addLog(jobId, `DEBUG: git status: ${JSON.stringify(status)}`);

    // Step 6: Commit changes (SDK signature: path, message, author, email, allowEmpty?)
    addLog(jobId, "Committing changes...");
    try {
      await sandbox.git.commit(
        repoPath,
        `AI changes: ${payload.prompt}`,
        gitUser.name,
        gitUser.email,
        true
      );
    } catch (commitErr: any) {
      console.log(`DEBUG: commit error: ${commitErr.message}`);
      console.log(`DEBUG: commit statusCode: ${commitErr.statusCode}`);
      addLog(jobId, `DEBUG: commit error: ${commitErr.message}`);
      addLog(jobId, `DEBUG: commit statusCode: ${commitErr.statusCode}`);
      throw commitErr;
    }
    addLog(jobId, "Changes committed");
    updateProgress(jobId, 80);

    // Step 7: Push branch (SDK signature: path, username?, password?)
    addLog(jobId, "Pushing branch to remote...");
    console.log(`DEBUG: push username=${gitUser.username}`);
    addLog(jobId, `DEBUG: push username=${gitUser.username}`);
    await sandbox.git.push(
      repoPath,
      gitUser.username,
      payload.githubToken
    );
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
  } finally {
    // Cleanup sandbox if it was created
    if (sandbox) {
      try {
        await sandbox.delete();
        addLog(jobId, "Sandbox cleaned up");
      } catch (cleanupError) {
        console.error("Cleanup failed:", cleanupError);
      }
    }
  }
}
