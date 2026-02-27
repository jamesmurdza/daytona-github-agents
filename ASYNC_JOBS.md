# Async Job Queue System

## Overview

The app now has a **fully asynchronous job queue system** that allows AI change requests to run in the background with real-time progress updates and log streaming.

## Architecture

### 1. Job Queue (`lib/job-queue.ts`)
- **In-memory job storage** (replace with Redis for production)
- Job states: `pending` → `running` → `completed` or `failed`
- Tracks progress (0-100%), logs, and results
- Auto-cleanup of old completed jobs

### 2. Background Worker (`lib/worker.ts`)
- Handles the actual AI change workflow asynchronously
- Runs in background: **fire-and-forget**
- Updates progress at each step (5% increments)
- Streams logs in real-time to job store
- Handles errors and cleans up sandboxes

### 3. API Endpoints

#### **POST /api/jobs** - Start a Job
```json
{
  "repositoryUrl": "https://github.com/user/repo.git",
  "githubToken": "ghp_...",
  "prompt": "Add comments to code",
  "baseBranch": "main",
  "branchName": "ai-changes",
  "agent": "opencode",
  "prConfig": {
    "title": "AI: Add comments",
    "description": "..."
  }
}
```

**Response (202 Accepted):**
```json
{
  "success": true,
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "message": "Job started"
}
```

#### **GET /api/jobs/:id** - Check Job Status
Returns job status, progress, and result:
```json
{
  "success": true,
  "job": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "status": "running",
    "progress": 45,
    "createdAt": "2026-02-27T22:33:00.000Z",
    "startedAt": "2026-02-27T22:33:05.000Z",
    "result": null
  }
}
```

#### **GET /api/jobs/:id/logs** - Get Job Logs
Streams logs from the running job (can be polled):
```json
{
  "success": true,
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "running",
  "progress": 45,
  "logs": [
    "[2026-02-27T22:33:05.000Z] Job started",
    "[2026-02-27T22:33:06.000Z] Creating ephemeral sandbox...",
    "[2026-02-27T22:33:10.000Z] Sandbox created: abc123..."
  ]
}
```

## Frontend Polling

The form now:

1. **Submits request** to `POST /api/jobs`
2. **Receives job ID** immediately (202 Accepted)
3. **Starts polling** every 1 second:
   - `GET /api/jobs/:id` for status
   - `GET /api/jobs/:id/logs` for logs
4. **Updates UI** in real-time:
   - Progress bar
   - Live logs display
   - Job status indicator
5. **Stops polling** when job completes/fails

## LocalStorage Token

- GitHub token is stored in browser localStorage
- Auto-loaded on page refresh
- Indicator shows "✓ Token stored in browser"
- Only sends to GitHub API, never stored on server

## Progress Tracking

Each step updates progress:
```
5%   - Job started
10%  - Repository parsed
20%  - Sandbox created
30%  - Repository cloned
40%  - Branch created
60%  - Agent execution done
70%  - Changes staged
80%  - Changes committed
90%  - Branch pushed
100% - PR created
```

## Error Handling

- Job failures are caught and logged
- Sandbox always cleaned up (even on error)
- Full error messages in job result
- Frontend shows error details

## Production Considerations

**For scaling to production:**

1. **Replace in-memory store** with Redis:
   ```typescript
   // Use a Redis client instead of Map
   import { Redis } from "ioredis";
   const redis = new Redis();
   ```

2. **Use a real job queue** (Bull, RabbitMQ, etc.):
   ```typescript
   import Queue from "bull";
   const queue = new Queue("ai-changes");
   ```

3. **Add authentication** to job APIs:
   ```typescript
   // Verify ownership of job
   if (job.userId !== authenticatedUser) {
     return 401 Unauthorized;
   }
   ```

4. **Set retention policy** for old jobs:
   ```typescript
   // Keep completed jobs for 24 hours
   const MAX_AGE = 86400000;
   ```

5. **Add monitoring/metrics**:
   - Job success rate
   - Average completion time
   - Queue length
   - Error types

## Example Usage Flow

```
User submits form
    ↓
POST /api/jobs (202 Accepted)
    ↓ Returns jobId
Frontend polls GET /api/jobs/:id every 1s
    ↓ status: "pending"
Background: Create sandbox
    ↓ progress: 20%
Frontend updates progress bar & logs
    ↓
Background: Clone repo, run agent, commit, push
    ↓ progress: 0 → 100%
Frontend updates in real-time
    ↓
Background: Create PR
    ↓ status: "completed"
Frontend stops polling, shows PR link
```

## Files

- `lib/job-queue.ts` - Job storage & management
- `lib/worker.ts` - Background job execution
- `app/api/jobs/route.ts` - POST /api/jobs endpoint
- `app/api/jobs/[id]/route.ts` - GET /api/jobs/:id endpoint
- `app/api/jobs/[id]/logs/route.ts` - GET /api/jobs/:id/logs endpoint
- `app/page.tsx` - Frontend with polling logic
