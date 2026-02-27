import { NextRequest, NextResponse } from "next/server";
import { AIChangeRequestSchema } from "@/lib/types";
import { createSandbox, getAgentCommand } from "@/lib/daytona";
import { parseRepositoryUrl, createPullRequest } from "@/lib/github";

/**
 * POST /api/ai-changes
 *
 * Main endpoint for AI-powered code changes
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

    // Step 2: Clone repository using Git toolbox
    console.log(`Cloning repository: ${payload.repositoryUrl}`);
    const repoWithAuth = payload.repositoryUrl.replace(
      "https://github.com/",
      `https://${payload.githubToken}@github.com/`
    );

    await sandbox.git.clone({
      repositoryUrl: repoWithAuth,
      branch: payload.baseBranch,
    });
    console.log("Repository cloned successfully");

    // Step 3: Create new branch using Git toolbox
    console.log(`Creating branch: ${payload.branchName}`);
    await sandbox.git.createBranch({
      name: payload.branchName,
    });
    console.log("Branch created successfully");

    // Step 4: Run agent CLI
    console.log(`Running ${payload.agent} agent...`);
    const agentCommand = getAgentCommand(payload.agent);

    const agentResult = await sandbox.process.executeCommand(agentCommand, {
      env: { PROMPT: payload.prompt },
    });

    console.log("Agent execution completed");
    console.log(`Agent output:\n${agentResult}`);

    // Step 5: Stage all changes using Git toolbox
    console.log("Staging changes...");
    await sandbox.git.add({
      files: ["."],
    });
    console.log("Changes staged");

    // Step 6: Commit changes using Git toolbox
    console.log("Committing changes...");
    await sandbox.git.commit({
      message: `AI changes: ${payload.prompt}`,
    });
    console.log("Changes committed");

    // Step 7: Push branch using Git toolbox
    console.log("Pushing branch...");
    await sandbox.git.push({
      remote: "origin",
      branch: payload.branchName,
    });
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
