# Daytona AI Changes - Next.js API

A Next.js API for generating AI-powered code changes via Daytona and GitHub.

## Features

- ✅ Ephemeral sandboxes per request
- ✅ Git operations via Daytona Git toolbox
- ✅ Multiple agent support (Claude, Codex, OpenCode)
- ✅ Automatic PR creation
- ✅ Full error handling & cleanup
- ✅ Request validation with Zod

## Architecture

```
Next.js API → Daytona Sandbox → Git Toolbox → GitHub API
```

### Workflow (per request)

1. Create ephemeral sandbox
2. Clone repository (Git toolbox)
3. Create feature branch (Git toolbox)
4. Run agent CLI
5. Commit changes (Git toolbox)
6. Push branch (Git toolbox)
7. Create PR (GitHub API)
8. Delete sandbox

## Setup

### Prerequisites

- Node.js 18+
- Daytona API key
- GitHub personal access token (passed per request)

### Environment Variables

Create `.env.local`:

```env
DAYTONA_API_KEY=your_daytona_api_key
```

### Installation

```bash
npm install
```

## Running

```bash
npm run dev
```

Server starts at `http://localhost:3000`

## API Endpoint

### POST /api/ai-changes

**Request Body:**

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
    "description": "Automated changes"
  }
}
```

**Response:**

```json
{
  "success": true,
  "message": "AI changes completed successfully",
  "prUrl": "https://github.com/user/repo/pull/123",
  "branchName": "ai-dark-mode"
}
```

## File Structure

```
.
├── app/
│   ├── api/
│   │   └── ai-changes/
│   │       └── route.ts          # Main API endpoint
│   ├── page.tsx                  # Landing page
│   └── layout.tsx                # Root layout
├── lib/
│   ├── daytona.ts               # Daytona client & sandbox
│   ├── github.ts                # GitHub API utilities
│   └── types.ts                 # TypeScript types & validation
├── .env.local                   # Environment variables
├── package.json
├── tsconfig.json
└── README.md
```

## Development

### Type Checking

```bash
npx tsc --noEmit
```

### Linting

```bash
npm run lint
```

## Notes

- All GitHub credentials are passed per request, not stored
- Sandboxes auto-delete after 5 minutes of inactivity
- Failed requests trigger sandbox cleanup
- Full logging available in console

## License

MIT
