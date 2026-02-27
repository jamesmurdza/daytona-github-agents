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

  const sandbox = await daytona.create({
    image: "node:18",
  });

  return sandbox;
}

/**
 * Get agent command for the given agent type
 */
export function getAgentCommand(agent: "claude" | "codex" | "opencode"): string {
  switch (agent) {
    case "claude":
      return `claude --dangerously-skip-permissions -p "$PROMPT"`;
    case "codex":
      return `codex "$PROMPT"`;
    case "opencode":
      return `opencode run --prompt "$PROMPT"`;
    default:
      throw new Error(`Unknown agent: ${agent}`);
  }
}
