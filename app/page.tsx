"use client";

import { FormEvent, useState, useEffect, useCallback, useRef } from "react";

// ─── Random branch name generator ────────────────────────────────────────────
const words = [
  "swift","bright","calm","bold","cool","keen","warm","wild","fair","glad",
  "river","cloud","leaf","stone","wave","flame","frost","bloom","drift","spark",
  "amber","coral","maple","cedar","iron","sage","dusk","dawn","pine","jade",
];
function randomBranchName(): string {
  const pick = () => words[Math.floor(Math.random() * words.length)];
  return `${pick()}-${pick()}-${pick()}`;
}

// ─── Types ───────────────────────────────────────────────────────────────────
interface JobSummary {
  id: string;
  status: "pending" | "running" | "completed" | "failed";
  progress: number;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  repositoryUrl: string;
  branchName: string;
  baseBranch: string;
  agent: string;
  title: string;
  result?: {
    success: boolean;
    prUrl?: string;
    branchName?: string;
    error?: string;
  };
}

// ─── Icon components (pure CSS, no deps) ─────────────────────────────────────
function Spinner({ size = 16 }: { size?: number }) {
  return (
    <span
      style={{
        display: "inline-block",
        width: size,
        height: size,
        border: `2px solid #e0e0e0`,
        borderTopColor: "#3b82f6",
        borderRadius: "50%",
        animation: "spin 0.6s linear infinite",
      }}
    />
  );
}

function CheckIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="8" fill="#22c55e" />
      <path d="M4.5 8.5L7 11L11.5 5.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function XIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="8" fill="#ef4444" />
      <path d="M5.5 5.5L10.5 10.5M10.5 5.5L5.5 10.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function PendingIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="7" stroke="#94a3b8" strokeWidth="2" fill="none" />
      <circle cx="8" cy="8" r="2" fill="#94a3b8" />
    </svg>
  );
}

function GearIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: "block" }}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09a1.65 1.65 0 00-1.08-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09a1.65 1.65 0 001.51-1.08 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33h.08a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82v.08a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
    </svg>
  );
}

function StatusIcon({ status }: { status: string }) {
  switch (status) {
    case "running":
      return <Spinner size={16} />;
    case "completed":
      return <CheckIcon size={16} />;
    case "failed":
      return <XIcon size={16} />;
    default:
      return <PendingIcon size={16} />;
  }
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = {
  page: {
    display: "flex",
    flexDirection: "column" as const,
    height: "100vh",
    backgroundColor: "#f8f9fb",
    color: "#1a1a2e",
    overflow: "hidden",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "12px 24px",
    borderBottom: "1px solid #e2e8f0",
    backgroundColor: "#fff",
    flexShrink: 0,
  },
  logo: {
    fontSize: "15px",
    fontWeight: 700,
    letterSpacing: "-0.3px",
    color: "#0f172a",
  },
  headerRight: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },
  settingsBtn: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    padding: "6px 12px",
    border: "1px solid #e2e8f0",
    borderRadius: "6px",
    background: "none",
    cursor: "pointer",
    fontSize: "13px",
    color: "#475569",
  },
  // Quick add bar
  addBar: {
    display: "flex",
    gap: "10px",
    padding: "16px 24px",
    borderBottom: "1px solid #e2e8f0",
    backgroundColor: "#fff",
    alignItems: "flex-end",
    flexShrink: 0,
    flexWrap: "wrap" as const,
    minWidth: 0,
  },
  fieldGroup: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "4px",
  },
  fieldLabel: {
    fontSize: "11px",
    fontWeight: 600,
    color: "#64748b",
    textTransform: "uppercase" as const,
    letterSpacing: "0.5px",
  },
  input: {
    padding: "8px 12px",
    border: "1px solid #e2e8f0",
    borderRadius: "6px",
    fontSize: "13px",
    outline: "none",
    backgroundColor: "#f8f9fb",
    transition: "border-color 0.15s",
    color: "#0f172a",
  },
  submitBtn: {
    padding: "8px 20px",
    backgroundColor: "#3b82f6",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    fontSize: "13px",
    fontWeight: 600,
    cursor: "pointer",
    whiteSpace: "nowrap" as const,
    height: "36px",
    flexShrink: 0,
  },
  submitBtnDisabled: {
    opacity: 0.5,
    cursor: "not-allowed" as const,
  },
  // Main content
  mainContent: {
    display: "flex",
    flex: 1,
    overflow: "hidden",
  },
  // Table area
  tableArea: {
    flex: 1,
    overflow: "auto",
    padding: "0",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse" as const,
    fontSize: "13px",
  },
  th: {
    textAlign: "left" as const,
    padding: "10px 16px",
    borderBottom: "2px solid #e2e8f0",
    fontSize: "11px",
    fontWeight: 600,
    color: "#64748b",
    textTransform: "uppercase" as const,
    letterSpacing: "0.5px",
    backgroundColor: "#f8f9fb",
    position: "sticky" as const,
    top: 0,
    zIndex: 1,
  },
  td: {
    padding: "10px 16px",
    borderBottom: "1px solid #f1f5f9",
    verticalAlign: "middle" as const,
  },
  tr: {
    cursor: "pointer",
    transition: "background-color 0.1s",
  },
  trSelected: {
    backgroundColor: "#eff6ff",
  },
  trHover: {
    backgroundColor: "#f8fafc",
  },
  // Side panel
  sidePanel: {
    width: "420px",
    borderLeft: "1px solid #e2e8f0",
    backgroundColor: "#fff",
    display: "flex",
    flexDirection: "column" as const,
    flexShrink: 0,
    overflow: "hidden",
  },
  sidePanelHeader: {
    padding: "14px 16px",
    borderBottom: "1px solid #e2e8f0",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexShrink: 0,
  },
  sidePanelTitle: {
    fontSize: "13px",
    fontWeight: 600,
    color: "#0f172a",
  },
  closeBtn: {
    background: "none",
    border: "none",
    fontSize: "18px",
    cursor: "pointer",
    color: "#94a3b8",
    padding: "2px 6px",
    borderRadius: "4px",
    lineHeight: 1,
  },
  logContainer: {
    flex: 1,
    overflow: "auto",
    padding: "12px 16px",
    backgroundColor: "#0f172a",
    fontFamily: "'SF Mono', 'Fira Code', 'Consolas', monospace",
    fontSize: "11px",
    lineHeight: "1.6",
    color: "#cbd5e1",
  },
  // Settings modal
  overlay: {
    position: "fixed" as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.3)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
  },
  modal: {
    backgroundColor: "#fff",
    borderRadius: "12px",
    padding: "28px",
    width: "460px",
    maxWidth: "90vw",
    boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
  },
  modalTitle: {
    fontSize: "16px",
    fontWeight: 700,
    marginBottom: "20px",
    color: "#0f172a",
  },
  modalField: {
    marginBottom: "16px",
  },
  modalLabel: {
    display: "block",
    fontSize: "12px",
    fontWeight: 600,
    color: "#475569",
    marginBottom: "6px",
  },
  modalInput: {
    width: "100%",
    padding: "8px 12px",
    border: "1px solid #e2e8f0",
    borderRadius: "6px",
    fontSize: "13px",
    outline: "none",
    backgroundColor: "#f8f9fb",
    boxSizing: "border-box" as const,
    color: "#0f172a",
  },
  modalBtnRow: {
    display: "flex",
    justifyContent: "flex-end",
    gap: "8px",
    marginTop: "20px",
  },
  modalBtnCancel: {
    padding: "8px 16px",
    border: "1px solid #e2e8f0",
    borderRadius: "6px",
    background: "none",
    fontSize: "13px",
    cursor: "pointer",
    color: "#475569",
  },
  modalBtnSave: {
    padding: "8px 16px",
    border: "none",
    borderRadius: "6px",
    backgroundColor: "#3b82f6",
    color: "#fff",
    fontSize: "13px",
    fontWeight: 600,
    cursor: "pointer",
  },
  // Misc
  badge: (color: string, bg: string) => ({
    display: "inline-block",
    padding: "2px 8px",
    borderRadius: "10px",
    fontSize: "11px",
    fontWeight: 600,
    color,
    backgroundColor: bg,
  }),
  repoText: {
    fontFamily: "'SF Mono', 'Fira Code', 'Consolas', monospace",
    fontSize: "12px",
    color: "#3b82f6",
  },
  branchText: {
    fontFamily: "'SF Mono', 'Fira Code', 'Consolas', monospace",
    fontSize: "12px",
    color: "#7c3aed",
  },
  emptyState: {
    textAlign: "center" as const,
    padding: "80px 20px",
    color: "#94a3b8",
  },
  prLink: {
    display: "inline-block",
    marginTop: "8px",
    padding: "4px 10px",
    backgroundColor: "#ecfdf5",
    color: "#059669",
    borderRadius: "4px",
    fontSize: "12px",
    fontWeight: 500,
    textDecoration: "none",
  },
  errorText: {
    color: "#ef4444",
    fontSize: "12px",
    marginTop: "4px",
  },
  progressBar: {
    width: "60px",
    height: "4px",
    backgroundColor: "#e2e8f0",
    borderRadius: "2px",
    overflow: "hidden" as const,
    display: "inline-block",
    verticalAlign: "middle",
    marginLeft: "6px",
  },
  progressFill: (pct: number) => ({
    height: "100%",
    width: `${pct}%`,
    backgroundColor: "#3b82f6",
    borderRadius: "2px",
    transition: "width 0.3s ease",
  }),
} as const;

// ─── Settings Modal ──────────────────────────────────────────────────────────
function SettingsModal({
  open,
  onClose,
  settings,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  settings: {
    githubToken: string;
    anthropicApiKey: string;
    openaiApiKey: string;
    defaultAgent: string;
    defaultRepo: string;
  };
  onSave: (s: typeof settings) => void;
}) {
  const [local, setLocal] = useState(settings);

  useEffect(() => {
    setLocal(settings);
  }, [settings, open]);

  if (!open) return null;

  return (
    <div style={styles.overlay} onClick={onClose}>
      <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalTitle}>Settings</div>

        <div style={styles.modalField}>
          <label style={styles.modalLabel}>GitHub Token</label>
          <input
            type="password"
            placeholder="ghp_..."
            value={local.githubToken}
            onChange={(e) => setLocal({ ...local, githubToken: e.target.value })}
            style={styles.modalInput}
          />
        </div>

        <div style={styles.modalField}>
          <label style={styles.modalLabel}>Anthropic API Key</label>
          <input
            type="password"
            placeholder="sk-ant-..."
            value={local.anthropicApiKey}
            onChange={(e) => setLocal({ ...local, anthropicApiKey: e.target.value })}
            style={styles.modalInput}
          />
        </div>

        <div style={styles.modalField}>
          <label style={styles.modalLabel}>OpenAI API Key</label>
          <input
            type="password"
            placeholder="sk-..."
            value={local.openaiApiKey}
            onChange={(e) => setLocal({ ...local, openaiApiKey: e.target.value })}
            style={styles.modalInput}
          />
        </div>

        <div style={styles.modalField}>
          <label style={styles.modalLabel}>Default Agent</label>
          <select
            value={local.defaultAgent}
            onChange={(e) => setLocal({ ...local, defaultAgent: e.target.value })}
            style={styles.modalInput}
          >
            <option value="claude">Claude</option>
            <option value="codex">Codex</option>
            <option value="opencode">OpenCode</option>
          </select>
        </div>

        <div style={styles.modalField}>
          <label style={styles.modalLabel}>Default Repository URL</label>
          <input
            type="text"
            placeholder="https://github.com/user/repo"
            value={local.defaultRepo}
            onChange={(e) => setLocal({ ...local, defaultRepo: e.target.value })}
            style={styles.modalInput}
          />
        </div>

        <div style={styles.modalBtnRow}>
          <button style={styles.modalBtnCancel} onClick={onClose}>
            Cancel
          </button>
          <button
            style={styles.modalBtnSave}
            onClick={() => {
              onSave(local);
              onClose();
            }}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── localStorage helpers for job ID tracking ───────────────────────────────
function getMyJobIds(): string[] {
  try {
    const raw = localStorage.getItem("my_job_ids");
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function addMyJobId(id: string): void {
  const ids = getMyJobIds();
  if (!ids.includes(id)) {
    ids.unshift(id); // newest first
    localStorage.setItem("my_job_ids", JSON.stringify(ids));
  }
}

// ─── Main Dashboard ──────────────────────────────────────────────────────────
export default function Dashboard() {
  // Settings state
  const [settings, setSettings] = useState({
    githubToken: "",
    anthropicApiKey: "",
    openaiApiKey: "",
    defaultAgent: "claude",
    defaultRepo: "",
  });
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Jobs state
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [selectedJobLogs, setSelectedJobLogs] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Quick add form refs
  const [quickRepo, setQuickRepo] = useState("");
  const [quickTitle, setQuickTitle] = useState("");
  const logEndRef = useRef<HTMLDivElement>(null);

  // Load settings from localStorage
  useEffect(() => {
    setSettings({
      githubToken: localStorage.getItem("github_token") || "",
      anthropicApiKey: localStorage.getItem("anthropic_api_key") || "",
      openaiApiKey: localStorage.getItem("openai_api_key") || "",
      defaultAgent: localStorage.getItem("default_agent") || "claude",
      defaultRepo: localStorage.getItem("default_repo") || "",
    });
  }, []);

  // Set initial quick repo from default
  useEffect(() => {
    if (settings.defaultRepo && !quickRepo) {
      setQuickRepo(settings.defaultRepo);
    }
  }, [settings.defaultRepo]); // eslint-disable-line react-hooks/exhaustive-deps

  // Save settings
  const handleSaveSettings = useCallback(
    (s: typeof settings) => {
      setSettings(s);
      localStorage.setItem("github_token", s.githubToken);
      localStorage.setItem("anthropic_api_key", s.anthropicApiKey);
      localStorage.setItem("openai_api_key", s.openaiApiKey);
      localStorage.setItem("default_agent", s.defaultAgent);
      localStorage.setItem("default_repo", s.defaultRepo);
    },
    []
  );

  // Poll only this browser's jobs
  const fetchJobs = useCallback(async () => {
    try {
      const myIds = getMyJobIds();
      if (myIds.length === 0) {
        setJobs([]);
        return;
      }

      const res = await fetch("/api/jobs");
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        // Filter to only jobs belonging to this browser
        const myJobs = (data.jobs as JobSummary[]).filter((j) =>
          myIds.includes(j.id)
        );
        setJobs(myJobs);
      }
    } catch {
      // silent
    }
  }, []);

  // Fetch logs for selected job
  const fetchLogs = useCallback(async (jobId: string) => {
    try {
      const res = await fetch(`/api/jobs/${jobId}/logs`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        setSelectedJobLogs(data.logs);
      }
    } catch {
      // silent
    }
  }, []);

  // Auto-scroll logs
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [selectedJobLogs]);

  // Polling interval
  useEffect(() => {
    fetchJobs();
    const interval = setInterval(() => {
      fetchJobs();
      if (selectedJobId) {
        fetchLogs(selectedJobId);
      }
    }, 1500);
    return () => clearInterval(interval);
  }, [fetchJobs, fetchLogs, selectedJobId]);

  // Fetch logs immediately on selection change
  useEffect(() => {
    if (selectedJobId) {
      fetchLogs(selectedJobId);
    } else {
      setSelectedJobLogs([]);
    }
  }, [selectedJobId, fetchLogs]);

  // Check if settings are configured
  const hasRequiredSettings = settings.githubToken.length > 0;

  // Submit a new task
  async function handleQuickAdd(e: FormEvent) {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    setAddError(null);

    if (!hasRequiredSettings) {
      setSettingsOpen(true);
      return;
    }

    setSubmitting(true);
    try {
      const branchName = randomBranchName();
      const repoUrl = quickRepo.trim() || settings.defaultRepo;

      if (!repoUrl) {
        setAddError("Enter a repository URL or set a default in Settings");
        setSubmitting(false);
        return;
      }

      const payload = {
        repositoryUrl: repoUrl,
        githubToken: settings.githubToken,
        baseBranch: "main",
        branchName,
        agent: settings.defaultAgent,
        anthropicApiKey: settings.anthropicApiKey || undefined,
        openaiApiKey: settings.openaiApiKey || undefined,
        prConfig: {
          title: quickTitle.trim(),
        },
      };

      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Server error (${res.status})`);
      }

      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || "Failed to start task");
      }

      // Track this job in localStorage for this browser
      if (data.jobId) {
        addMyJobId(data.jobId);
      }

      // Clear the title field, refresh job list
      setQuickTitle("");
      await fetchJobs();

      // Auto-select the new job
      if (data.jobId) {
        setSelectedJobId(data.jobId);
      }
    } catch (err) {
      setAddError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  // Helpers
  const selectedJob = jobs.find((j) => j.id === selectedJobId) || null;

  function statusBadge(status: string) {
    switch (status) {
      case "running":
        return styles.badge("#1d4ed8", "#dbeafe");
      case "completed":
        return styles.badge("#166534", "#dcfce7");
      case "failed":
        return styles.badge("#991b1b", "#fee2e2");
      default:
        return styles.badge("#475569", "#f1f5f9");
    }
  }

  function formatTime(iso?: string) {
    if (!iso) return "—";
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }

  function extractOwnerRepo(url: string) {
    const m = url.match(/github\.com\/([^/]+\/[^/.]+)/);
    return m ? m[1] : url;
  }

  return (
    <div style={styles.page}>
      {/* Spinner keyframes */}
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        input:focus, textarea:focus, select:focus {
          border-color: #3b82f6 !important;
          box-shadow: 0 0 0 2px rgba(59,130,246,0.15);
        }
        tr:hover { background-color: #f8fafc; }
        ::selection { background: #bfdbfe; }
      `}</style>

      {/* ─── Header ─────────────────────────────────────────────────── */}
      <header style={styles.header}>
        <div style={styles.logo}>AI Coding Agent Dashboard</div>
        <div style={styles.headerRight}>
          {!hasRequiredSettings && (
            <span style={{ fontSize: "12px", color: "#ef4444" }}>
              Configure API keys to get started
            </span>
          )}
          <button
            style={styles.settingsBtn}
            onClick={() => setSettingsOpen(true)}
            title="Settings"
          >
            <GearIcon size={15} />
            Settings
          </button>
        </div>
      </header>

      {/* ─── Quick Add Bar ──────────────────────────────────────────── */}
      <form onSubmit={handleQuickAdd} style={styles.addBar}>
        <div style={{ ...styles.fieldGroup, flex: "1 1 240px", minWidth: 0 }}>
          <span style={styles.fieldLabel}>Repository</span>
          <input
            type="text"
            placeholder={settings.defaultRepo || "https://github.com/user/repo"}
            value={quickRepo}
            onChange={(e) => setQuickRepo(e.target.value)}
            style={{ ...styles.input, width: "100%", boxSizing: "border-box" as const }}
          />
        </div>
        <div style={{ ...styles.fieldGroup, flex: "2 1 280px", minWidth: 0 }}>
          <span style={styles.fieldLabel}>Task Title / PR Title</span>
          <input
            type="text"
            placeholder="Add unit tests for auth module..."
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            style={{ ...styles.input, width: "100%", boxSizing: "border-box" as const }}
            autoFocus
          />
        </div>
        <button
          type="submit"
          disabled={submitting || !quickTitle.trim()}
          style={{
            ...styles.submitBtn,
            ...(submitting || !quickTitle.trim() ? styles.submitBtnDisabled : {}),
          }}
        >
          {submitting ? "Starting..." : "Run Task"}
        </button>
      </form>
      {addError && (
        <div style={{ padding: "6px 24px", backgroundColor: "#fef2f2" }}>
          <span style={{ fontSize: "12px", color: "#dc2626" }}>{addError}</span>
        </div>
      )}

      {/* ─── Main Area: Table + Side Panel ──────────────────────────── */}
      <div style={styles.mainContent}>
        {/* Table */}
        <div style={styles.tableArea}>
          {jobs.length === 0 ? (
            <div style={styles.emptyState}>
              <div style={{ fontSize: "32px", marginBottom: "12px", opacity: 0.4 }}>
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.5">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M3 9h18M9 21V9" />
                </svg>
              </div>
              <div style={{ fontSize: "14px", fontWeight: 500, marginBottom: "4px" }}>
                No tasks yet
              </div>
              <div style={{ fontSize: "13px" }}>
                Enter a repo URL and task title above to start your first task
              </div>
            </div>
          ) : (
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={{ ...styles.th, width: "36px" }}></th>
                  <th style={styles.th}>Title</th>
                  <th style={styles.th}>Repository</th>
                  <th style={styles.th}>Branch</th>
                  <th style={styles.th}>Agent</th>
                  <th style={styles.th}>Progress</th>
                  <th style={styles.th}>Started</th>
                  <th style={{ ...styles.th, width: "80px" }}>Result</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr
                    key={job.id}
                    style={{
                      ...styles.tr,
                      ...(selectedJobId === job.id ? styles.trSelected : {}),
                    }}
                    onClick={() =>
                      setSelectedJobId(selectedJobId === job.id ? null : job.id)
                    }
                  >
                    <td style={{ ...styles.td, textAlign: "center", width: "36px" }}>
                      <StatusIcon status={job.status} />
                    </td>
                    <td style={{ ...styles.td, fontWeight: 500, maxWidth: "280px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {job.title}
                    </td>
                    <td style={styles.td}>
                      <span style={styles.repoText}>{extractOwnerRepo(job.repositoryUrl)}</span>
                    </td>
                    <td style={styles.td}>
                      <span style={styles.branchText}>{job.branchName}</span>
                    </td>
                    <td style={styles.td}>
                      <span style={statusBadge(job.status)}>{job.agent}</span>
                    </td>
                    <td style={styles.td}>
                      {job.status === "running" ? (
                        <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                          <span style={{ fontSize: "12px", color: "#64748b", width: "28px" }}>
                            {job.progress}%
                          </span>
                          <span style={styles.progressBar}>
                            <span style={styles.progressFill(job.progress)} />
                          </span>
                        </span>
                      ) : job.status === "completed" ? (
                        <span style={{ fontSize: "12px", color: "#16a34a" }}>Done</span>
                      ) : job.status === "failed" ? (
                        <span style={{ fontSize: "12px", color: "#dc2626" }}>Failed</span>
                      ) : (
                        <span style={{ fontSize: "12px", color: "#94a3b8" }}>Queued</span>
                      )}
                    </td>
                    <td style={{ ...styles.td, fontSize: "12px", color: "#64748b" }}>
                      {formatTime(job.startedAt || job.createdAt)}
                    </td>
                    <td style={{ ...styles.td, width: "80px" }}>
                      {job.result?.prUrl ? (
                        <a
                          href={job.result.prUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          style={styles.prLink}
                        >
                          View PR
                        </a>
                      ) : job.result?.error ? (
                        <span
                          title={job.result.error}
                          style={{ fontSize: "12px", color: "#dc2626", cursor: "help" }}
                        >
                          Error
                        </span>
                      ) : (
                        <span style={{ color: "#cbd5e1" }}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* ─── Side Panel (Logs) ──────────────────────────────────── */}
        {selectedJob && (
          <div style={styles.sidePanel}>
            <div style={styles.sidePanelHeader}>
              <div>
                <div style={styles.sidePanelTitle}>{selectedJob.title}</div>
                <div style={{ fontSize: "11px", color: "#94a3b8", marginTop: "2px" }}>
                  {extractOwnerRepo(selectedJob.repositoryUrl)} / {selectedJob.branchName}
                </div>
              </div>
              <button
                style={styles.closeBtn}
                onClick={() => setSelectedJobId(null)}
                title="Close"
              >
                ×
              </button>
            </div>

            {/* Status bar */}
            <div
              style={{
                padding: "10px 16px",
                borderBottom: "1px solid #e2e8f0",
                display: "flex",
                alignItems: "center",
                gap: "12px",
                fontSize: "12px",
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <StatusIcon status={selectedJob.status} />
                <span style={{ fontWeight: 600, textTransform: "capitalize" }}>
                  {selectedJob.status}
                </span>
              </span>
              {selectedJob.status === "running" && (
                <span style={{ color: "#64748b" }}>{selectedJob.progress}%</span>
              )}
              {selectedJob.result?.prUrl && (
                <a
                  href={selectedJob.result.prUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ ...styles.prLink, marginTop: 0 }}
                >
                  View PR
                </a>
              )}
              {selectedJob.result?.error && (
                <span style={{ color: "#dc2626", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {selectedJob.result.error}
                </span>
              )}
            </div>

            {/* Logs */}
            <div style={styles.logContainer}>
              {selectedJobLogs.length === 0 ? (
                <div style={{ color: "#475569", fontStyle: "italic" }}>
                  {selectedJob.status === "pending" ? "Waiting to start..." : "No logs yet..."}
                </div>
              ) : (
                selectedJobLogs.map((line, i) => (
                  <div key={i} style={{ wordBreak: "break-all" }}>
                    {line}
                  </div>
                ))
              )}
              <div ref={logEndRef} />
            </div>
          </div>
        )}
      </div>

      {/* ─── Settings Modal ─────────────────────────────────────────── */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSave={handleSaveSettings}
      />
    </div>
  );
}
