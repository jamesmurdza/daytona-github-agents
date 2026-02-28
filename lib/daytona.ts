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

export const PROMPT_FILE = "/tmp/prompt.txt";

/**
 * Get agent command that reads the prompt from a file
 */
export function getAgentCommand(
  agent: "claude" | "codex" | "opencode",
  promptFile: string,
  anthropicApiKey?: string,
  openaiApiKey?: string
): { command: string; display: string } {
  const envVars: string[] = [];

  if (anthropicApiKey) {
    envVars.push(`ANTHROPIC_API_KEY=${anthropicApiKey}`);
  }
  if (openaiApiKey) {
    envVars.push(`OPENAI_API_KEY=${openaiApiKey}`);
  }

  const envPrefix = envVars.length > 0 ? envVars.join(" ") + " " : "";

  let baseCommand: string;
  switch (agent) {
    case "claude":
      baseCommand = `claude --dangerously-skip-permissions -p "$(cat ${promptFile})"`;
      break;
    case "codex":
      baseCommand = `codex "$(cat ${promptFile})"`;
      break;
    case "opencode":
      baseCommand = `opencode --model anthropic/claude-sonnet-4-6 run "$(cat ${promptFile})"`;
      break;
    default:
      throw new Error(`Unknown agent: ${agent}`);
  }

  return {
    command: `${envPrefix}${baseCommand}`,
    display: baseCommand,
  };
}
