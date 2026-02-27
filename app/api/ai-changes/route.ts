import { NextRequest, NextResponse } from "next/server";
import { AIChangeRequestSchema } from "@/lib/types";
import { createSandbox, getAgentCommand } from "@/lib/daytona";
import { parseRepositoryUrl, createPullRequest } from "@/lib/github";

/**
 * POST /api/ai-changes
 *
 * Main endpoint for AI-powered code changes (synchronous version)
 * Handles the complete workflow:
 * 1. Create sandbox
 * 2. Clone repo
 * 3. Create branch
 * 4. Run agent
 * 5. Commit changes
 * 6. Push branch
 * 7. Create PR
 * 8. Delete sandbox
 */
export async function POST(request: NextRequest) {
  let sandbox: any = null;

  try {
    // Parse and validate request body
    const body = await request.json();
    const payload = AIChangeRequestSchema.parse(body);

    console.log(`[${new Date().toISOString()}] Starting AI changes workflow...`);
    console.log(`Repository: ${payload.repositoryUrl}`);
    console.log(`Branch: ${payload.branchName}`);
    console.log(`Agent: ${payload.agent}`);

    // Parse repository URL to get owner and repo
    const { owner, repo } = parseRepositoryUrl(payload.repositoryUrl);

    // Step 1: Create ephemeral sandbox
    console.log("Creating sandbox...");
    sandbox = await createSandbox();
    console.log(`Sandbox created: ${sandbox.id}`);

    // Get working directory
    const workDir = (await sandbox.getWorkDir()) || "/home/daytona";
    const repoPath = `${workDir}/${repo}`;

    // Step 2: Clone repository (SDK signature: url, path, branch?, commitId?, username?, password?)
    console.log(`Cloning repository: ${payload.repositoryUrl}`);
    await sandbox.git.clone(
      payload.repositoryUrl,
      repoPath,
      payload.baseBranch,
      undefined, // commitId
      "x-access-token", // username for token auth
      payload.githubToken // password (token)
    );
    console.log("Repository cloned successfully");

    // Step 3: Create new branch (SDK signature: path, name)
    console.log(`Creating branch: ${payload.branchName}`);
    await sandbox.git.createBranch(repoPath, payload.branchName);
    console.log("Branch created successfully");

    // Step 4: Run agent CLI (SDK signature: command, cwd?, env?, timeout?)
    console.log(`Running ${payload.agent} agent...`);
    const agentCommand = getAgentCommand(payload.agent);

    const agentResult = await sandbox.process.executeCommand(
      agentCommand,
      repoPath,
      { PROMPT: payload.prompt }
    );

    console.log("Agent execution completed");
    if (agentResult && agentResult.result) {
      console.log(`Agent output:\n${agentResult.result}`);
    }

    // Step 5: Stage all changes (SDK signature: path, files[])
    console.log("Staging changes...");
    await sandbox.git.add(repoPath, ["."]);
    console.log("Changes staged");

    // Step 6: Commit changes (SDK signature: path, message, author, email, allowEmpty?)
    console.log("Committing changes...");
    await sandbox.git.commit(
      repoPath,
      `AI changes: ${payload.prompt}`,
      "AI Agent",
      "ai-agent@daytona.io"
    );
    console.log("Changes committed");

    // Step 7: Push branch (SDK signature: path, username?, password?)
    console.log("Pushing branch...");
    await sandbox.git.push(
      repoPath,
      "x-access-token",
      payload.githubToken
    );
    console.log("Branch pushed successfully");

    // Step 8: Create PR using GitHub API
    console.log("Creating pull request...");
    const prResult = await createPullRequest({
      token: payload.githubToken,
      owner,
      repo,
      title: payload.prConfig.title,
      description: payload.prConfig.description,
      head: payload.branchName,
      base: payload.baseBranch,
    });

    console.log(`Pull request created: ${prResult.url}`);

    // Step 9: Delete sandbox
    console.log(`Deleting sandbox: ${sandbox.id}`);
    await sandbox.delete();
    sandbox = null;
    console.log("Sandbox deleted");

    return NextResponse.json(
      {
        success: true,
        message: "AI changes completed successfully",
        prUrl: prResult.url,
        branchName: payload.branchName,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error in AI changes workflow:", error);

    // Clean up sandbox if it was created
    if (sandbox) {
      try {
        await sandbox.delete();
        console.log(`Cleanup: Sandbox ${sandbox.id} deleted`);
      } catch (cleanupError) {
        console.error("Failed to clean up sandbox:", cleanupError);
      }
    }

    // Determine error message
    let errorMessage = "An unexpected error occurred";
    if (error instanceof Error) {
      errorMessage = error.message;
    }

    return NextResponse.json(
      {
        success: false,
        message: "AI changes workflow failed",
        error: errorMessage,
      },
      { status: 500 }
    );
  }
}
