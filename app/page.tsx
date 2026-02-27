"use client";

import { FormEvent, useState, useEffect } from "react";

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [storedToken, setStoredToken] = useState<string>("");

  // Load token from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem("github_token") || "";
    setStoredToken(saved);
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setResponse("");
    setError("");

    const formData = new FormData(e.currentTarget);
    const token = formData.get("githubToken") as string;

    // Save token to localStorage if provided
    if (token) {
      localStorage.setItem("github_token", token);
    }

    const payload = {
      repositoryUrl: formData.get("repositoryUrl"),
      githubToken: token,
      prompt: formData.get("prompt"),
      baseBranch: formData.get("baseBranch") || "main",
      branchName: formData.get("branchName"),
      agent: formData.get("agent") || "opencode",
      prConfig: {
        title: formData.get("prTitle"),
        description: formData.get("prDescription"),
      },
    };

    try {
      const res = await fetch("/api/ai-changes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (data.success) {
        setResponse(`✅ Success! PR created: ${data.prUrl}`);
      } else {
        setError(`❌ Error: ${data.error || data.message}`);
      }
    } catch (err) {
      setError(`Request failed: ${err}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ maxWidth: "600px", margin: "50px auto", padding: "20px" }}>
      <h1>🤖 AI Code Changes via Daytona</h1>
      <p>Generate pull requests with AI-powered code changes</p>

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
        <div>
          <label htmlFor="repositoryUrl">Repository URL:</label>
          <input
            id="repositoryUrl"
            name="repositoryUrl"
            type="text"
            placeholder="https://github.com/user/repo.git"
            defaultValue="https://github.com/jamesmurdza/system-six.git"
            required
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
              defaultValue="ai-add-comments"
              required
              style={{ width: "100%", padding: "8px", marginTop: "5px" }}
            />
          </div>
        </div>

        <div>
          <label htmlFor="agent">Agent:</label>
          <select
            id="agent"
            name="agent"
            defaultValue="opencode"
            style={{ width: "100%", padding: "8px", marginTop: "5px" }}
          >
            <option value="claude">Claude</option>
            <option value="codex">Codex</option>
            <option value="opencode">OpenCode</option>
          </select>
        </div>

        <div>
          <label htmlFor="prTitle">PR Title:</label>
          <input
            id="prTitle"
            name="prTitle"
            type="text"
            placeholder="AI: Add new feature"
            defaultValue="AI: Add helpful code comments"
            required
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
            style={{ width: "100%", padding: "8px", marginTop: "5px" }}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          style={{
            padding: "10px 20px",
            backgroundColor: "#0070f3",
            color: "white",
            border: "none",
            borderRadius: "5px",
            cursor: loading ? "not-allowed" : "pointer",
            opacity: loading ? 0.5 : 1,
          }}
        >
          {loading ? "Processing..." : "Generate Changes"}
        </button>
      </form>

      {response && (
        <div
          style={{
            marginTop: "20px",
            padding: "10px",
            backgroundColor: "#d4edda",
            color: "#155724",
            borderRadius: "5px",
          }}
        >
          {response}
        </div>
      )}

      {error && (
        <div
          style={{
            marginTop: "20px",
            padding: "10px",
            backgroundColor: "#f8d7da",
            color: "#721c24",
            borderRadius: "5px",
          }}
        >
          {error}
        </div>
      )}
    </main>
  );
}
