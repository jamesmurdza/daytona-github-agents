# Architecture Overview

## System Flow

```
Next.js API Endpoint
    ↓
Request Validation (Zod)
    ↓
Create Ephemeral Sandbox (Daytona)
    ↓
Git Clone (Git Toolbox)
    ↓
Create Branch (Git Toolbox)
    ↓
Run Agent CLI (Claude/Codex/OpenCode)
    ↓
Commit Changes (Git Toolbox)
    ↓
Push Branch (Git Toolbox)
    ↓
Create Pull Request (GitHub API)
    ↓
Delete Sandbox (Cleanup)
    ↓
Return Response
```

## Key Components

### 1. **API Endpoint** (`app/api/ai-changes/route.ts`)
- POST endpoint that orchestrates the entire workflow
- Handles request validation using Zod schemas
- Implements full error handling and sandbox cleanup
- Logs each step for debugging

### 2. **Daytona Integration** (`lib/daytona.ts`)
- Initializes Daytona client with API key
- Creates ephemeral sandboxes with Node.js 18
- Maps agent names to CLI commands

### 3. **GitHub Integration** (`lib/github.ts`)
- Parses repository URLs (HTTPS & SSH formats)
- Creates pull requests via Octokit
- Verifies GitHub token validity

### 4. **Type Safety** (`lib/types.ts`)
- Zod schemas for request/response validation
- TypeScript interfaces for all data structures
- Runtime validation prevents invalid requests

### 5. **Frontend** (`app/page.tsx`)
- Form-based UI for submitting AI change requests
- Displays PR links on success
- Shows errors on failure

## Request Payload

```json
{
  "repositoryUrl": "https://github.com/user/repo.git",
  "githubToken": "ghp_...",
  "prompt": "Add dark mode toggle",
  "baseBranch": "main",
  "branchName": "ai-dark-mode",
  "agent": "opencode",
  "prConfig": {
    "title": "AI: Add dark mode toggle",
    "description": "Automated changes by AI"
  }
}
```

## Response Format

**Success:**
```json
{
  "success": true,
  "message": "AI changes completed successfully",
  "prUrl": "https://github.com/user/repo/pull/123",
  "branchName": "ai-dark-mode"
}
```

**Error:**
```json
{
  "success": false,
  "message": "AI changes workflow failed",
  "error": "Error message details"
}
```

## Error Handling

1. **Request Validation**: Zod validates all inputs before processing
2. **Sandbox Cleanup**: Failed requests automatically clean up the sandbox
3. **Detailed Logging**: Each step logs to console for debugging
4. **Graceful Fallbacks**: Missing descriptions/defaults used where appropriate

## Security Notes

- GitHub tokens are passed per-request, never stored
- Sandboxes auto-delete after 5 minutes of inactivity
- Failed operations trigger immediate sandbox deletion
- No credentials stored in environment except Daytona API key

## Deployment Considerations

- Requires `DAYTONA_API_KEY` environment variable
- GitHub tokens passed dynamically (not required in env)
- Each request spawns a new sandbox (stateless)
- Suitable for serverless/containerized deployments
