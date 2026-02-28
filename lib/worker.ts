import {
  getJob,
  updateJobStatus,
  addLog,
  updateProgress,
  setJobResult,
} from "./job-queue";
import { createSandbox, getAgentCommand } from "./daytona";
import { parseRepositoryUrl, createPullRequest, getGitHubUser, checkBranchExists } from "./github";

const PROMPT_FILE = "/tmp/prompt.txt";
const AGENT_SESSION = "agent-session";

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

    // Step 2: Clone repository
    addLog(jobId, `Cloning repository: ${payload.repositoryUrl}`);
    await sandbox.git.clone(
      payload.repositoryUrl,
      repoPath,
      payload.baseBranch,
      undefined,
      gitUser.username,
      payload.githubToken
    );
    addLog(jobId, "Repository cloned successfully");
    updateProgress(jobId, 30);

    // Step 3: Create branch
    addLog(jobId, `Creating branch: ${payload.branchName}`);
    await sandbox.git.createBranch(repoPath, payload.branchName);
    addLog(jobId, "Branch created successfully");
    updateProgress(jobId, 40);

    // Step 4: Write prompt to file and run agent via session
    addLog(jobId, `Running ${payload.agent} agent...`);

    await sandbox.fs.uploadFile(
      Buffer.from(payload.prompt),
      PROMPT_FILE
    );

    const agentCommand = getAgentCommand(
      payload.agent,
      PROMPT_FILE,
      payload.anthropicApiKey,
      payload.openaiApiKey
    );

    addLog(jobId, `Agent command: ${agentCommand}`);

    // Run agent via PTY so it gets a proper terminal
    const ptyHandle = await sandbox.process.createPty({
      id: AGENT_SESSION,
      cols: 200,
      rows: 50,
      onData: (data: Uint8Array) => {
        const text = new TextDecoder().decode(data);
        if (text.trim()) {
          addLog(jobId, `[agent] ${text}`);
        }
      },
    });

    await ptyHandle.sendInput(`cd ${repoPath} && ${agentCommand}\n`);

    // Wait for the PTY process to exit
    addLog(jobId, "Streaming agent output...");
    const ptyResult = await ptyHandle.wait();
    await ptyHandle.disconnect();

    if (ptyResult.exitCode !== 0) {
      addLog(jobId, `Agent exited with code ${ptyResult.exitCode}`);
      if (ptyResult.error) {
        addLog(jobId, `Agent error: ${ptyResult.error}`);
      }
    }

    addLog(jobId, "Agent execution completed");
    updateProgress(jobId, 60);

    // Step 5: Stage changes
    addLog(jobId, "Staging changes...");
    await sandbox.git.add(repoPath, ["."]);
    addLog(jobId, "Changes staged");
    updateProgress(jobId, 70);

    // Step 6: Commit changes
    addLog(jobId, "Committing changes...");
    await sandbox.git.commit(
      repoPath,
      `AI changes: ${payload.prompt}`,
      gitUser.name,
      gitUser.email,
      true
    );
    addLog(jobId, "Changes committed");
    updateProgress(jobId, 80);

    // Step 7: Push branch
    addLog(jobId, "Pushing branch to remote...");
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
