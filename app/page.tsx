"use client";

import { FormEvent, useState, useEffect, useMemo } from "react";

const words = [
  "swift", "bright", "calm", "bold", "cool", "keen", "warm", "wild", "fair", "glad",
  "river", "cloud", "leaf", "stone", "wave", "flame", "frost", "bloom", "drift", "spark",
  "amber", "coral", "maple", "cedar", "iron", "sage", "dusk", "dawn", "pine", "jade",
];

function randomBranchName(): string {
  const pick = () => words[Math.floor(Math.random() * words.length)];
  return `${pick()}-${pick()}-${pick()}`;
}

interface JobStatus {
  id: string;
  status: "pending" | "running" | "completed" | "failed";
  progress: number;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  result?: {
    success: boolean;
    prUrl?: string;
    branchName?: string;
    error?: string;
  };
}

interface LogData {
  success: boolean;
  jobId: string;
  status: string;
  logs: string[];
  progress: number;
}

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [storedToken, setStoredToken] = useState<string>("");
  const [storedAnthropicKey, setStoredAnthropicKey] = useState<string>("");
  const [storedOpenAIKey, setStoredOpenAIKey] = useState<string>("");
  const [selectedAgent, setSelectedAgent] = useState<string>("opencode");
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [pollInterval, setPollInterval] = useState<NodeJS.Timeout | null>(null);

  const defaultBranch = useMemo(() => randomBranchName(), []);

  // Load token from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem("github_token") || "";
    const savedAnthropic = localStorage.getItem("anthropic_api_key") || "";
    const savedOpenAI = localStorage.getItem("openai_api_key") || "";
    setStoredToken(saved);
    setStoredAnthropicKey(savedAnthropic);
    setStoredOpenAIKey(savedOpenAI);
  }, []);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollInterval) clearInterval(pollInterval);
    };
  }, [pollInterval]);

  async function startJob(payload: any): Promise<string | null> {
    const res = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      let errorMsg = `Server error (${res.status})`;
      try {
        const data = await res.json();
        if (data.error) errorMsg = data.error;
      } catch {}
      throw new Error(errorMsg);
    }

    const data = await res.json();

    if (data.success && data.jobId) {
      return data.jobId;
    } else {
      throw new Error(data.error || "Failed to start job");
    }
  }

  async function pollJobStatus(id: string): Promise<void> {
    try {
      const res = await fetch(`/api/jobs/${id}`);
      if (!res.ok) {
        // If job not found (404), stop polling — job was lost (e.g. server restart)
        if (res.status === 404) {
          if (pollInterval) clearInterval(pollInterval);
          setPollInterval(null);
          setJobStatus((prev) =>
            prev
              ? { ...prev, status: "failed", result: { success: false, error: "Job not found — server may have restarted" } }
              : prev
          );
        }
        return;
      }
      const data = await res.json();

      if (data.success) {
        setJobStatus(data.job);

        // Stop polling if job is done
        if (data.job.status === "completed" || data.job.status === "failed") {
          if (pollInterval) clearInterval(pollInterval);
          setPollInterval(null);
        }
      }
    } catch (err) {
      console.error("Failed to poll job status:", err);
    }
  }

  async function fetchLogs(id: string): Promise<void> {
    try {
      const res = await fetch(`/api/jobs/${id}/logs`);
      if (!res.ok) return; // skip this poll cycle on server error
      const data: LogData = await res.json();

      if (data.success) {
        setLogs(data.logs);
      }
    } catch (err) {
      console.error("Failed to fetch logs:", err);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setJobStatus(null);
    setLogs([]);

    const formData = new FormData(e.currentTarget);
    const token = formData.get("githubToken") as string;
    const anthropicKey = (formData.get("anthropicApiKey") as string) || "";
    const openaiKey = (formData.get("openaiApiKey") as string) || "";

    if (token) {
      localStorage.setItem("github_token", token);
    }
    if (anthropicKey) {
      localStorage.setItem("anthropic_api_key", anthropicKey);
    }
    if (openaiKey) {
      localStorage.setItem("openai_api_key", openaiKey);
    }

    const payload = {
      repositoryUrl: formData.get("repositoryUrl"),
      githubToken: token,
      prompt: formData.get("prompt"),
      baseBranch: formData.get("baseBranch") || "main",
      branchName: formData.get("branchName"),
      agent: formData.get("agent") || "opencode",
      anthropicApiKey: anthropicKey,
      openaiApiKey: openaiKey,
      prConfig: {
        title: formData.get("prTitle"),
        description: formData.get("prDescription"),
      },
    };

    try {
      // Start the job
      const newJobId = await startJob(payload);

      if (!newJobId) {
        throw new Error("No job ID returned");
      }

      setJobStatus({
        id: newJobId,
        status: "pending",
        progress: 0,
        createdAt: new Date().toISOString(),
      });

      // Start polling
      const interval = setInterval(() => {
        pollJobStatus(newJobId);
        fetchLogs(newJobId);
      }, 1000); // Poll every 1 second

      setPollInterval(interval);

      // Initial fetch
      await pollJobStatus(newJobId);
      await fetchLogs(newJobId);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setJobStatus({
        id: "error",
        status: "failed",
        progress: 0,
        createdAt: new Date().toISOString(),
        result: {
          success: false,
          error: errorMessage,
        },
      });
    } finally {
      setLoading(false);
    }
  }

  const isJobRunning = jobStatus?.status === "running";

  return (
    <main style={{ maxWidth: "800px", margin: "50px auto", padding: "20px" }}>
      <h1>🤖 AI Code Changes via Daytona</h1>
      <p>Generate pull requests with AI-powered code changes</p>

      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", flexDirection: "column", gap: "15px" }}
      >
        <div>
          <label htmlFor="repositoryUrl">Repository URL:</label>
          <input
            id="repositoryUrl"
            name="repositoryUrl"
            type="text"
            placeholder="https://github.com/user/repo.git"
            defaultValue="https://github.com/jamesmurdza/slopslopslop"
            required
            disabled={isJobRunning}
            style={{ width: "100%", padding: "8px", marginTop: "5px" }}
          />
        </div>

        <div>
          <label htmlFor="githubToken">GitHub Token:</label>
          <input
            id="githubToken"
            name="githubToken"
            type="password"
            placeholder="ghp_..."
            defaultValue={storedToken}
            required
            disabled={isJobRunning}
            style={{ width: "100%", padding: "8px", marginTop: "5px" }}
          />
          {storedToken && (
            <small style={{ display: "block", marginTop: "5px", color: "#666" }}>
              ✓ Token stored in browser
            </small>
          )}
        </div>

        <div>
          <label htmlFor="prompt">Prompt:</label>
          <textarea
            id="prompt"
            name="prompt"
            placeholder="Describe the changes you want..."
            defaultValue="Add helpful code comments throughout the project to explain complex logic and improve code readability"
            required
            disabled={isJobRunning}
            rows={4}
            style={{ width: "100%", padding: "8px", marginTop: "5px" }}
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
          <div>
            <label htmlFor="baseBranch">Base Branch:</label>
            <input
              id="baseBranch"
              name="baseBranch"
              type="text"
              defaultValue="main"
              disabled={isJobRunning}
              style={{ width: "100%", padding: "8px", marginTop: "5px" }}
            />
          </div>

          <div>
            <label htmlFor="branchName">Branch Name:</label>
            <input
              id="branchName"
              name="branchName"
              type="text"
              placeholder="ai-changes"
              defaultValue={defaultBranch}
              required
              disabled={isJobRunning}
              style={{ width: "100%", padding: "8px", marginTop: "5px" }}
            />
          </div>
        </div>

        <div>
          <label htmlFor="agent">Agent:</label>
          <select
            id="agent"
            name="agent"
            value={selectedAgent}
            onChange={(e) => setSelectedAgent(e.target.value)}
            disabled={isJobRunning}
            style={{ width: "100%", padding: "8px", marginTop: "5px" }}
          >
            <option value="claude">Claude</option>
            <option value="codex">Codex</option>
            <option value="opencode">OpenCode</option>
          </select>
        </div>

        {(selectedAgent === "claude" || selectedAgent === "opencode") && (
          <div>
            <label htmlFor="anthropicApiKey">Anthropic API Key:</label>
            <input
              id="anthropicApiKey"
              name="anthropicApiKey"
              type="password"
              placeholder="sk-ant-..."
              defaultValue={storedAnthropicKey}
              disabled={isJobRunning}
              style={{ width: "100%", padding: "8px", marginTop: "5px" }}
            />
            {storedAnthropicKey && (
              <small style={{ display: "block", marginTop: "5px", color: "#666" }}>
                ✓ API key stored in browser
              </small>
            )}
          </div>
        )}

        {selectedAgent === "codex" && (
          <div>
            <label htmlFor="openaiApiKey">OpenAI API Key:</label>
            <input
              id="openaiApiKey"
              name="openaiApiKey"
              type="password"
              placeholder="sk-..."
              defaultValue={storedOpenAIKey}
              disabled={isJobRunning}
              style={{ width: "100%", padding: "8px", marginTop: "5px" }}
            />
            {storedOpenAIKey && (
              <small style={{ display: "block", marginTop: "5px", color: "#666" }}>
                ✓ API key stored in browser
              </small>
            )}
          </div>
        )}

        <div>
          <label htmlFor="prTitle">PR Title:</label>
          <input
            id="prTitle"
            name="prTitle"
            type="text"
            placeholder="AI: Add new feature"
            defaultValue="AI: Add helpful code comments"
            required
            disabled={isJobRunning}
            style={{ width: "100%", padding: "8px", marginTop: "5px" }}
          />
        </div>

        <div>
          <label htmlFor="prDescription">PR Description (optional):</label>
          <textarea
            id="prDescription"
            name="prDescription"
            placeholder="Additional details..."
            rows={3}
            disabled={isJobRunning}
            style={{ width: "100%", padding: "8px", marginTop: "5px" }}
          />
        </div>

        <button
          type="submit"
          disabled={loading || isJobRunning}
          style={{
            padding: "10px 20px",
            backgroundColor: "#0070f3",
            color: "white",
            border: "none",
            borderRadius: "5px",
            cursor:
              loading || isJobRunning ? "not-allowed" : "pointer",
            opacity: loading || isJobRunning ? 0.5 : 1,
          }}
        >
          {loading ? "Starting..." : isJobRunning ? "Job Running..." : "Generate Changes"}
        </button>
      </form>

      {/* Job Status */}
      {jobStatus && (
        <div
          style={{
            marginTop: "20px",
            padding: "15px",
            backgroundColor: "#f5f5f5",
            borderRadius: "5px",
            border: "1px solid #ddd",
          }}
        >
          <div style={{ marginBottom: "10px" }}>
            <strong>Job ID:</strong> {jobStatus.id}
          </div>
          <div style={{ marginBottom: "10px" }}>
            <strong>Status:</strong> {jobStatus.status.toUpperCase()}
          </div>

          {/* Progress Bar */}
          <div style={{ marginBottom: "10px" }}>
            <strong>Progress:</strong> {jobStatus.progress}%
            <div
              style={{
                width: "100%",
                height: "20px",
                backgroundColor: "#ddd",
                borderRadius: "3px",
                marginTop: "5px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  backgroundColor: "#0070f3",
                  width: `${jobStatus.progress}%`,
                  transition: "width 0.3s ease",
                }}
              />
            </div>
          </div>

          {/* Result */}
          {jobStatus.result && (
            <div style={{ marginTop: "15px", marginBottom: "10px" }}>
              {jobStatus.result.success ? (
                <div
                  style={{
                    padding: "10px",
                    backgroundColor: "#d4edda",
                    color: "#155724",
                    borderRadius: "5px",
                  }}
                >
                  ✅ <strong>Success!</strong> PR created:{" "}
                  <a href={jobStatus.result.prUrl} target="_blank" rel="noopener noreferrer">
                    {jobStatus.result.prUrl}
                  </a>
                </div>
              ) : (
                <div
                  style={{
                    padding: "10px",
                    backgroundColor: "#f8d7da",
                    color: "#721c24",
                    borderRadius: "5px",
                  }}
                >
                  ❌ <strong>Failed:</strong> {jobStatus.result.error}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Logs */}
      {logs.length > 0 && (
        <div
          style={{
            marginTop: "20px",
            padding: "15px",
            backgroundColor: "#1e1e1e",
            color: "#d4d4d4",
            borderRadius: "5px",
            fontFamily: "monospace",
            fontSize: "12px",
            maxHeight: "400px",
            overflowY: "auto",
          }}
        >
          <div style={{ marginBottom: "10px", fontWeight: "bold" }}>Logs:</div>
          {logs.map((log, i) => (
            <div key={i}>{log}</div>
          ))}
        </div>
      )}
    </main>
  );
}
