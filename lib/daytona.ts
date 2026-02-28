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
export function getAgentCommand(
  agent: "claude" | "codex" | "opencode",
  promptFile: string,
  anthropicApiKey?: string,
  openaiApiKey?: string
): string {
  const envSetup: string[] = [];

  if (anthropicApiKey) {
    envSetup.push(`export ANTHROPIC_API_KEY='${anthropicApiKey}'`);
  }
  if (openaiApiKey) {
    envSetup.push(`export OPENAI_API_KEY='${openaiApiKey}'`);
  }

  const envPrefix = envSetup.length > 0 ? envSetup.join(" && ") + " && " : "";

  switch (agent) {
    case "claude":
      return `${envPrefix}claude --dangerously-skip-permissions -p "$(cat ${promptFile})"`;
    case "codex":
      return `${envPrefix}codex "$(cat ${promptFile})"`;
    case "opencode":
      return `${envPrefix}opencode --model anthropic/claude-sonnet-4-6 run "$(cat ${promptFile})"`;
    default:
      throw new Error(`Unknown agent: ${agent}`);
  }
}
