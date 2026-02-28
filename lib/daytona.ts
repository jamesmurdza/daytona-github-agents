import { Daytona } from "@daytonaio/sdk";

let daytonaClient: Daytona | null = null;

/**
 * Get or initialize Daytona client
 */
export function getDaytonaClient(): Daytona {
  if (!daytonaClient) {
    const apiKey = process.env.DAYTONA_API_KEY;
    if (!apiKey) {
      throw new Error("DAYTONA_API_KEY environment variable is not set");
    }
    daytonaClient = new Daytona({ apiKey });
  }
  return daytonaClient;
}

/**
 * Create an ephemeral sandbox
 */
export async function createSandbox() {
  const daytona = getDaytonaClient();

  const sandbox = await daytona.create();

  return sandbox;
}

/**
 * Get agent command for the given agent type
 */
/**
 * Get agent command that reads the prompt from a file
 */
export function getAgentCommand(agent: "claude" | "codex" | "opencode", promptFile: string): string {
  const readPrompt = `$(cat ${promptFile})`;
  switch (agent) {
    case "claude":
      return `claude --dangerously-skip-permissions -p "${readPrompt}"`;
    case "codex":
      return `codex "${readPrompt}"`;
    case "opencode":
      return `opencode --model opencode/big-pickle run "${readPrompt}"`;
    default:
      throw new Error(`Unknown agent: ${agent}`);
  }
}
