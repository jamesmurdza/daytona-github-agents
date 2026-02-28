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
    snapshot: "daytona-medium",
  });

  return sandbox;
}

/**
 * Get agent command with the prompt passed inline
 */
export function getAgentCommand(
  agent: "claude" | "codex" | "opencode",
  prompt: string,
  anthropicApiKey?: string,
  openaiApiKey?: string
): string {
  const envVars: string[] = [];

  if (anthropicApiKey) {
    envVars.push(`ANTHROPIC_API_KEY=${anthropicApiKey}`);
  }
  if (openaiApiKey) {
    envVars.push(`OPENAI_API_KEY=${openaiApiKey}`);
  }

  const envPrefix = envVars.length > 0 ? envVars.join(" ") + " " : "";

  // Escape single quotes for safe shell embedding
  const escaped = prompt.replace(/'/g, "'\\''");

  switch (agent) {
    case "claude":
      return `${envPrefix}claude --dangerously-skip-permissions -p '${escaped}'`;
    case "codex":
      return `${envPrefix}codex '${escaped}'`;
    case "opencode":
      return `${envPrefix}opencode --model anthropic/claude-sonnet-4-6 run '${escaped}'`;
    default:
      throw new Error(`Unknown agent: ${agent}`);
  }
}
