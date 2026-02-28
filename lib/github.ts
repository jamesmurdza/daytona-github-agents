import { Octokit } from "octokit";

interface CreatePROptions {
  token: string;
  owner: string;
  repo: string;
  title: string;
  description?: string;
  head: string;
  base: string;
}

interface ParseRepoUrlResult {
  owner: string;
  repo: string;
}

/**
 * Parse GitHub repository URL to extract owner and repo
 * Supports both HTTPS and SSH formats
 */
export function parseRepositoryUrl(repoUrl: string): ParseRepoUrlResult {
  // Handle HTTPS format: https://github.com/owner/repo.git
  const httpsMatch = repoUrl.match(
    /https:\/\/github\.com\/([^/]+)\/([^/]+?)(\.git)?$/
  );
  if (httpsMatch) {
    return {
      owner: httpsMatch[1],
      repo: httpsMatch[2],
    };
  }

  // Handle SSH format: git@github.com:owner/repo.git
  const sshMatch = repoUrl.match(/git@github\.com:([^/]+)\/([^/]+?)(\.git)?$/);
  if (sshMatch) {
    return {
      owner: sshMatch[1],
      repo: sshMatch[2],
    };
  }

  throw new Error(`Invalid repository URL format: ${repoUrl}`);
}

/**
 * Create a pull request on GitHub
 */
export async function createPullRequest(
  options: CreatePROptions
): Promise<{ url: string; number: number }> {
  const { token, owner, repo, title, description, head, base } = options;

  const octokit = new Octokit({ auth: token });

  const response = await octokit.rest.pulls.create({
    owner,
    repo,
    title,
    body: description || "",
    head,
    base,
  });

  return {
    url: response.data.html_url,
    number: response.data.number,
  };
}

/**
 * Delete a remote branch if it exists
 */
export async function deleteRemoteBranch(token: string, owner: string, repo: string, branch: string): Promise<boolean> {
  const octokit = new Octokit({ auth: token });
  try {
    await octokit.rest.git.deleteRef({
      owner,
      repo,
      ref: `heads/${branch}`,
    });
    return true;
  } catch {
    // Branch doesn't exist, that's fine
    return false;
  }
}

/**
 * Get authenticated user's name and email from GitHub token
 */
export async function getGitHubUser(token: string): Promise<{ username: string; name: string; email: string }> {
  const octokit = new Octokit({ auth: token });
  const { data } = await octokit.rest.users.getAuthenticated();
  return {
    username: data.login,
    name: data.name || data.login,
    email: data.email || `${data.login}@users.noreply.github.com`,
  };
}
