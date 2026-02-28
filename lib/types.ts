import { z } from "zod";

// Request schema
export const AIChangeRequestSchema = z.object({
  repositoryUrl: z.string().url("Invalid repository URL"),
  githubToken: z.string().min(1, "GitHub token is required"),
  prompt: z.string().min(10, "Prompt must be at least 10 characters"),
  baseBranch: z.string().default("main"),
  branchName: z.string().min(1, "Branch name is required"),
  agent: z.enum(["claude", "codex", "opencode"]).default("opencode"),
  anthropicApiKey: z.string().optional(),
  openaiApiKey: z.string().optional(),
  prConfig: z.object({
    title: z.string().min(1, "PR title is required"),
    description: z.string().optional(),
  }),
});

export type AIChangeRequest = z.infer<typeof AIChangeRequestSchema>;

// Response types
export interface AIChangeResponse {
  success: boolean;
  message: string;
  prUrl?: string;
  branchName?: string;
  error?: string;
}

export interface SandboxConfig {
  image: string;
  autoStopInterval: number;
}

export interface AgentCommand {
  [key: string]: string;
}
