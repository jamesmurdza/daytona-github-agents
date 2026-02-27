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
 * Verify GitHub token validity
 */
export async function verifyGitHubToken(token: string): Promise<boolean> {
  try {
    const octokit = new Octokit({ auth: token });
    await octokit.rest.users.getAuthenticated();
    return true;
  } catch {
    return false;
  }
}
