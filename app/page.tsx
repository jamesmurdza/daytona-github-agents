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

// ─── Agent definitions ───────────────────────────────────────────────────────
type AgentId = "claude" | "codex" | "opencode";

interface AgentDef {
  id: AgentId;
  label: string;
  requiredKeys: ("anthropicApiKey" | "openaiApiKey")[];
  /** If true, only one of requiredKeys is needed (OR). If false/undefined, all are needed (AND). */
  anyKey?: boolean;
}

const AGENTS: AgentDef[] = [
  { id: "claude",   label: "Claude",   requiredKeys: ["anthropicApiKey"] },
  { id: "codex",    label: "Codex",    requiredKeys: ["openaiApiKey"] },
  { id: "opencode", label: "OpenCode", requiredKeys: ["anthropicApiKey", "openaiApiKey"], anyKey: true },
];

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

interface Settings {
  githubToken: string;
  anthropicApiKey: string;
  openaiApiKey: string;
  defaultRepo: string;
}

// ─── Icon components ─────────────────────────────────────────────────────────
function Spinner({ size = 16 }: { size?: number }) {
  return (
    <span
      style={{
        display: "inline-block",
        width: size,
        height: size,
        border: "2px solid #e0e0e0",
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
    case "running":  return <Spinner size={16} />;
    case "completed": return <CheckIcon size={16} />;
    case "failed":   return <XIcon size={16} />;
    default:         return <PendingIcon size={16} />;
  }
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const s = {
  page: {
    display: "flex", flexDirection: "column" as const, height: "100vh",
    backgroundColor: "#f8f9fb", color: "#1a1a2e", overflow: "hidden",
  },
  header: {
    display: "flex", alignItems: "center", justifyContent: "space-between",
    padding: "12px 24px", borderBottom: "1px solid #e2e8f0",
    backgroundColor: "#fff", flexShrink: 0,
  },
  logo: { fontSize: "15px", fontWeight: 700, letterSpacing: "-0.3px", color: "#0f172a" },
  headerRight: { display: "flex", alignItems: "center", gap: "12px" },
  settingsBtn: {
    display: "flex", alignItems: "center", gap: "6px", padding: "6px 12px",
    border: "1px solid #e2e8f0", borderRadius: "6px", background: "none",
    cursor: "pointer", fontSize: "13px", color: "#475569",
  },
  addBar: {
    display: "flex", gap: "10px", padding: "16px 24px",
    borderBottom: "1px solid #e2e8f0", backgroundColor: "#fff",
    alignItems: "flex-end", flexShrink: 0, flexWrap: "wrap" as const, minWidth: 0,
  },
  fieldGroup: { display: "flex", flexDirection: "column" as const, gap: "4px" },
  fieldLabel: {
    fontSize: "11px", fontWeight: 600, color: "#64748b",
    textTransform: "uppercase" as const, letterSpacing: "0.5px",
  },
  input: {
    padding: "8px 12px", border: "1px solid #e2e8f0", borderRadius: "6px",
    fontSize: "13px", outline: "none", backgroundColor: "#f8f9fb",
    transition: "border-color 0.15s", color: "#0f172a",
    boxSizing: "border-box" as const,
  },
  submitBtn: {
    padding: "8px 20px", backgroundColor: "#3b82f6", color: "#fff",
    border: "none", borderRadius: "6px", fontSize: "13px", fontWeight: 600,
    cursor: "pointer", whiteSpace: "nowrap" as const, height: "36px", flexShrink: 0,
  },
  submitBtnDisabled: { opacity: 0.5, cursor: "not-allowed" as const },
  mainContent: { display: "flex", flex: 1, overflow: "hidden" },
  tableArea: { flex: 1, overflow: "auto", padding: "0" },
  table: { width: "100%", borderCollapse: "collapse" as const, fontSize: "13px" },
  th: {
    textAlign: "left" as const, padding: "10px 16px",
    borderBottom: "2px solid #e2e8f0", fontSize: "11px", fontWeight: 600,
    color: "#64748b", textTransform: "uppercase" as const, letterSpacing: "0.5px",
    backgroundColor: "#f8f9fb", position: "sticky" as const, top: 0, zIndex: 1,
  },
  td: { padding: "10px 16px", borderBottom: "1px solid #f1f5f9", verticalAlign: "middle" as const },
  tr: { cursor: "pointer", transition: "background-color 0.1s" },
  trSelected: { backgroundColor: "#eff6ff" },
  sidePanel: {
    width: "420px", borderLeft: "1px solid #e2e8f0", backgroundColor: "#fff",
    display: "flex", flexDirection: "column" as const, flexShrink: 0, overflow: "hidden",
  },
  sidePanelHeader: {
    padding: "14px 16px", borderBottom: "1px solid #e2e8f0",
    display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0,
  },
  sidePanelTitle: { fontSize: "13px", fontWeight: 600, color: "#0f172a" },
  closeBtn: {
    background: "none", border: "none", fontSize: "18px", cursor: "pointer",
    color: "#94a3b8", padding: "2px 6px", borderRadius: "4px", lineHeight: 1,
  },
  logContainer: {
    flex: 1, overflow: "auto", padding: "12px 16px", backgroundColor: "#0f172a",
    fontFamily: "'SF Mono', 'Fira Code', 'Consolas', monospace",
    fontSize: "11px", lineHeight: "1.6", color: "#cbd5e1",
  },
  overlay: {
    position: "fixed" as const, top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: "rgba(0,0,0,0.3)", display: "flex", alignItems: "center",
    justifyContent: "center", zIndex: 100,
  },
  modal: {
    backgroundColor: "#fff", borderRadius: "12px", padding: "28px",
    width: "460px", maxWidth: "90vw", boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
  },
  modalTitle: { fontSize: "16px", fontWeight: 700, marginBottom: "20px", color: "#0f172a" },
  modalField: { marginBottom: "16px" },
  modalLabel: { display: "block", fontSize: "12px", fontWeight: 600, color: "#475569", marginBottom: "6px" },
  modalInput: {
    width: "100%", padding: "8px 12px", border: "1px solid #e2e8f0",
    borderRadius: "6px", fontSize: "13px", outline: "none", backgroundColor: "#f8f9fb",
    boxSizing: "border-box" as const, color: "#0f172a",
  },
  modalBtnRow: { display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "20px" },
  modalBtnCancel: {
    padding: "8px 16px", border: "1px solid #e2e8f0", borderRadius: "6px",
    background: "none", fontSize: "13px", cursor: "pointer", color: "#475569",
  },
  modalBtnSave: {
    padding: "8px 16px", border: "none", borderRadius: "6px",
    backgroundColor: "#3b82f6", color: "#fff", fontSize: "13px", fontWeight: 600, cursor: "pointer",
  },
  badge: (color: string, bg: string) => ({
    display: "inline-block", padding: "2px 8px", borderRadius: "10px",
    fontSize: "11px", fontWeight: 600, color, backgroundColor: bg,
  }),
  repoText: { fontFamily: "'SF Mono','Fira Code','Consolas',monospace", fontSize: "12px", color: "#3b82f6" },
  branchText: { fontFamily: "'SF Mono','Fira Code','Consolas',monospace", fontSize: "12px", color: "#7c3aed" },
  emptyState: { textAlign: "center" as const, padding: "80px 20px", color: "#94a3b8" },
  prLink: {
    display: "inline-block", marginTop: "8px", padding: "4px 10px",
    backgroundColor: "#ecfdf5", color: "#059669", borderRadius: "4px",
    fontSize: "12px", fontWeight: 500, textDecoration: "none",
  },
  progressBar: {
    width: "60px", height: "4px", backgroundColor: "#e2e8f0", borderRadius: "2px",
    overflow: "hidden" as const, display: "inline-block", verticalAlign: "middle", marginLeft: "6px",
  },
  progressFill: (pct: number) => ({
    height: "100%", width: `${pct}%`, backgroundColor: "#3b82f6",
    borderRadius: "2px", transition: "width 0.3s ease",
  }),
} as const;



// ─── Agent Multi-Select Dropdown ─────────────────────────────────────────────
function AgentDropdown({
  selected,
  onToggle,
}: {
  selected: Set<AgentId>;
  onToggle: (id: AgentId) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const label =
    selected.size === 0
      ? "Select agents"
      : selected.size === AGENTS.length
        ? "All agents"
        : AGENTS.filter((a) => selected.has(a.id)).map((a) => a.label).join(", ");

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        style={{
          ...s.input,
          width: "160px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "6px",
          cursor: "pointer",
          padding: "7px 10px",
          height: "36px",
        }}
      >
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "13px" }}>
          {label}
        </span>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" style={{ flexShrink: 0, transform: open ? "rotate(180deg)" : "none", transition: "transform 0.15s" }}>
          <path d="M3 4.5L6 7.5L9 4.5" stroke="#64748b" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div style={{
          position: "absolute", top: "calc(100% + 4px)", left: 0, width: "180px",
          backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px",
          boxShadow: "0 4px 16px rgba(0,0,0,0.1)", zIndex: 50, overflow: "hidden",
        }}>
          {AGENTS.map((agent) => {
            const checked = selected.has(agent.id);
            return (
              <label
                key={agent.id}
                style={{
                  display: "flex", alignItems: "center", gap: "8px",
                  padding: "8px 12px", cursor: "pointer", fontSize: "13px",
                  backgroundColor: checked ? "#f0f7ff" : "transparent",
                  transition: "background-color 0.1s",
                }}
                onMouseEnter={(e) => { if (!checked) (e.currentTarget.style.backgroundColor = "#f8fafc"); }}
                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = checked ? "#f0f7ff" : "transparent"; }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggle(agent.id)}
                  style={{ accentColor: "#3b82f6", cursor: "pointer" }}
                />
                {agent.label}
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Settings Modal ──────────────────────────────────────────────────────────
function SettingsModal({
  open,
  onClose,
  settings,
  onSave,
  focusField,
}: {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  onSave: (s: Settings) => void;
  focusField?: "githubToken" | "anthropicApiKey" | "openaiApiKey" | null;
}) {
  const [local, setLocal] = useState(settings);
  const anthropicRef = useRef<HTMLInputElement>(null);
  const openaiRef = useRef<HTMLInputElement>(null);
  const githubRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLocal(settings);
  }, [settings, open]);

  // Auto-focus the missing field
  useEffect(() => {
    if (!open || !focusField) return;
    const timer = setTimeout(() => {
      if (focusField === "anthropicApiKey") anthropicRef.current?.focus();
      else if (focusField === "openaiApiKey") openaiRef.current?.focus();
      else if (focusField === "githubToken") githubRef.current?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [open, focusField]);

  if (!open) return null;

  const highlight = (field: string) =>
    focusField === field ? { borderColor: "#f59e0b", boxShadow: "0 0 0 2px rgba(245,158,11,0.25)" } : {};

  return (
    <div style={s.overlay} onClick={onClose}>
      <div style={s.modal} onClick={(e) => e.stopPropagation()}>
        <div style={s.modalTitle}>Settings</div>

        {focusField && (
          <div style={{
            padding: "8px 12px", marginBottom: "16px", backgroundColor: "#fffbeb",
            border: "1px solid #fde68a", borderRadius: "6px", fontSize: "12px", color: "#92400e",
          }}>
            Please fill in the highlighted field to use the selected agent.
          </div>
        )}

        <div style={s.modalField}>
          <label style={s.modalLabel}>GitHub Token</label>
          <input
            ref={githubRef}
            type="password" placeholder="ghp_..."
            value={local.githubToken}
            onChange={(e) => setLocal({ ...local, githubToken: e.target.value })}
            style={{ ...s.modalInput, ...highlight("githubToken") }}
          />
        </div>

        <div style={s.modalField}>
          <label style={s.modalLabel}>Anthropic API Key</label>
          <input
            ref={anthropicRef}
            type="password" placeholder="sk-ant-..."
            value={local.anthropicApiKey}
            onChange={(e) => setLocal({ ...local, anthropicApiKey: e.target.value })}
            style={{ ...s.modalInput, ...highlight("anthropicApiKey") }}
          />
          <div style={{ fontSize: "11px", color: "#94a3b8", marginTop: "4px" }}>
            Used by Claude and OpenCode agents
          </div>
        </div>

        <div style={s.modalField}>
          <label style={s.modalLabel}>OpenAI API Key</label>
          <input
            ref={openaiRef}
            type="password" placeholder="sk-..."
            value={local.openaiApiKey}
            onChange={(e) => setLocal({ ...local, openaiApiKey: e.target.value })}
            style={{ ...s.modalInput, ...highlight("openaiApiKey") }}
          />
          <div style={{ fontSize: "11px", color: "#94a3b8", marginTop: "4px" }}>
            Used by Codex agent
          </div>
        </div>

        <div style={s.modalField}>
          <label style={s.modalLabel}>Default Repository URL</label>
          <input
            type="text" placeholder="https://github.com/user/repo"
            value={local.defaultRepo}
            onChange={(e) => setLocal({ ...local, defaultRepo: e.target.value })}
            style={s.modalInput}
          />
        </div>

        <div style={s.modalBtnRow}>
          <button style={s.modalBtnCancel} onClick={onClose}>Cancel</button>
          <button style={s.modalBtnSave} onClick={() => { onSave(local); onClose(); }}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── localStorage helpers ────────────────────────────────────────────────────
function getMyJobIds(): string[] {
  try {
    const raw = localStorage.getItem("my_job_ids");
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function addMyJobId(id: string): void {
  const ids = getMyJobIds();
  if (!ids.includes(id)) {
    ids.unshift(id);
    localStorage.setItem("my_job_ids", JSON.stringify(ids));
  }
}

function removeMyJobIds(idsToRemove: string[]): void {
  const ids = getMyJobIds().filter((id) => !idsToRemove.includes(id));
  localStorage.setItem("my_job_ids", JSON.stringify(ids));
}

// ─── Main Dashboard ──────────────────────────────────────────────────────────
export default function Dashboard() {
  const [settings, setSettings] = useState<Settings>({
    githubToken: "", anthropicApiKey: "", openaiApiKey: "", defaultRepo: "",
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsFocusField, setSettingsFocusField] = useState<"githubToken" | "anthropicApiKey" | "openaiApiKey" | null>(null);

  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [selectedJobLogs, setSelectedJobLogs] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Multi-select (clear) state
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());

  // Quick add form
  const [quickRepo, setQuickRepo] = useState("");
  const [quickTitle, setQuickTitle] = useState("");
  const [selectedAgents, setSelectedAgents] = useState<Set<AgentId>>(new Set());

  const logEndRef = useRef<HTMLDivElement>(null);

  // Load settings
  useEffect(() => {
    setSettings({
      githubToken: localStorage.getItem("github_token") || "",
      anthropicApiKey: localStorage.getItem("anthropic_api_key") || "",
      openaiApiKey: localStorage.getItem("openai_api_key") || "",
      defaultRepo: localStorage.getItem("default_repo") || "",
    });
  }, []);

  // Auto-select an agent when settings load and none selected
  useEffect(() => {
    if (selectedAgents.size > 0) return; // already have selection
    const keys = settings;
    // Priority: Claude > Codex > OpenCode (if any key available)
    if (keys.anthropicApiKey) {
      setSelectedAgents(new Set(["claude"]));
    } else if (keys.openaiApiKey) {
      setSelectedAgents(new Set(["codex"]));
    }
  }, [settings.anthropicApiKey, settings.openaiApiKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (settings.defaultRepo && !quickRepo) setQuickRepo(settings.defaultRepo);
  }, [settings.defaultRepo]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSaveSettings = useCallback((next: Settings) => {
    setSettings(next);
    localStorage.setItem("github_token", next.githubToken);
    localStorage.setItem("anthropic_api_key", next.anthropicApiKey);
    localStorage.setItem("openai_api_key", next.openaiApiKey);
    localStorage.setItem("default_repo", next.defaultRepo);
  }, []);

  // Open settings with a specific field focused
  function openSettingsFor(field: "githubToken" | "anthropicApiKey" | "openaiApiKey") {
    setSettingsFocusField(field);
    setSettingsOpen(true);
  }

  // ─── Job fetching ──────────────────────────────────────────────────────────
  const fetchJobs = useCallback(async () => {
    try {
      const myIds = getMyJobIds();
      if (myIds.length === 0) { setJobs([]); return; }
      const res = await fetch("/api/jobs");
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        const myJobs = (data.jobs as JobSummary[]).filter((j) => myIds.includes(j.id));
        setJobs(myJobs);
      }
    } catch { /* silent */ }
  }, []);

  const fetchLogs = useCallback(async (jobId: string) => {
    try {
      const res = await fetch(`/api/jobs/${jobId}/logs`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) setSelectedJobLogs(data.logs);
    } catch { /* silent */ }
  }, []);

  useEffect(() => { logEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [selectedJobLogs]);

  useEffect(() => {
    fetchJobs();
    const interval = setInterval(() => {
      fetchJobs();
      if (selectedJobId) fetchLogs(selectedJobId);
    }, 1500);
    return () => clearInterval(interval);
  }, [fetchJobs, fetchLogs, selectedJobId]);

  useEffect(() => {
    if (selectedJobId) fetchLogs(selectedJobId);
    else setSelectedJobLogs([]);
  }, [selectedJobId, fetchLogs]);

  // ─── Agent toggle ──────────────────────────────────────────────────────────
  function toggleAgent(id: AgentId) {
    setSelectedAgents((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        // Adding an agent — check if required API key exists
        const agentDef = AGENTS.find((a) => a.id === id)!;
        const hasKey = agentDef.anyKey
          ? agentDef.requiredKeys.some((k) => !!settings[k])
          : agentDef.requiredKeys.every((k) => !!settings[k]);

        if (!hasKey) {
          // Open settings focused on the first missing key
          const missingKey = agentDef.requiredKeys.find((k) => !settings[k])!;
          openSettingsFor(missingKey);
          setAddError(`${agentDef.label} requires an API key — please add it in Settings`);
          return prev; // don't toggle yet
        }
        next.add(id);
      }
      return next;
    });
  }

  // ─── Submit ────────────────────────────────────────────────────────────────
  const hasRequiredSettings = settings.githubToken.length > 0;

  async function handleQuickAdd(e: FormEvent) {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    setAddError(null);

    if (!hasRequiredSettings) { openSettingsFor("githubToken"); return; }

    const agents = Array.from(selectedAgents);
    if (agents.length === 0) {
      setAddError("Select at least one agent");
      return;
    }

    // Check API keys for each selected agent
    for (const agentId of agents) {
      const agentDef = AGENTS.find((a) => a.id === agentId)!;
      const hasKey = agentDef.anyKey
        ? agentDef.requiredKeys.some((k) => !!settings[k])
        : agentDef.requiredKeys.every((k) => !!settings[k]);
      if (!hasKey) {
        const missingKey = agentDef.requiredKeys.find((k) => !settings[k])!;
        openSettingsFor(missingKey);
        setAddError(`Missing API key for ${agentDef.label} — please add it in Settings`);
        return;
      }
    }

    const repoUrl = quickRepo.trim() || settings.defaultRepo;
    if (!repoUrl) {
      setAddError("Enter a repository URL or set a default in Settings");
      return;
    }

    setSubmitting(true);
    let lastJobId: string | null = null;

    try {
      // Fire one job per selected agent (each gets its own branch)
      const results = await Promise.allSettled(
        agents.map(async (agentId) => {
          const branchName = randomBranchName();
          const payload = {
            repositoryUrl: repoUrl,
            githubToken: settings.githubToken,
            baseBranch: "main",
            branchName,
            agent: agentId,
            anthropicApiKey: settings.anthropicApiKey || undefined,
            openaiApiKey: settings.openaiApiKey || undefined,
            prConfig: { title: quickTitle.trim() },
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
          if (!data.success) throw new Error(data.error || "Failed to start task");

          addMyJobId(data.jobId);
          return data.jobId as string;
        })
      );

      // Collect errors
      const errors = results
        .filter((r): r is PromiseRejectedResult => r.status === "rejected")
        .map((r) => r.reason?.message || String(r.reason));

      // Get last successful job id
      const succeeded = results
        .filter((r): r is PromiseFulfilledResult<string> => r.status === "fulfilled");
      if (succeeded.length > 0) lastJobId = succeeded[succeeded.length - 1].value;

      if (errors.length > 0) {
        setAddError(`${succeeded.length}/${agents.length} started. Errors: ${errors.join("; ")}`);
      }

      setQuickTitle("");
      await fetchJobs();
      if (lastJobId) setSelectedJobId(lastJobId);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  // ─── Bulk clear helpers ────────────────────────────────────────────────────
  const finishedJobs = jobs.filter((j) => j.status === "completed" || j.status === "failed");
  const allFinishedChecked = finishedJobs.length > 0 && finishedJobs.every((j) => checkedIds.has(j.id));
  const someChecked = checkedIds.size > 0;

  function toggleCheck(id: string) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function toggleAllFinished() {
    if (allFinishedChecked) {
      setCheckedIds((prev) => { const next = new Set(prev); for (const j of finishedJobs) next.delete(j.id); return next; });
    } else {
      setCheckedIds((prev) => { const next = new Set(prev); for (const j of finishedJobs) next.add(j.id); return next; });
    }
  }

  function clearChecked() {
    const ids = Array.from(checkedIds);
    removeMyJobIds(ids);
    if (selectedJobId && checkedIds.has(selectedJobId)) setSelectedJobId(null);
    setCheckedIds(new Set());
    setJobs((prev) => prev.filter((j) => !ids.includes(j.id)));
  }

  // ─── Display helpers ──────────────────────────────────────────────────────
  const selectedJob = jobs.find((j) => j.id === selectedJobId) || null;

  function statusBadge(status: string) {
    switch (status) {
      case "running":   return s.badge("#1d4ed8", "#dbeafe");
      case "completed": return s.badge("#166534", "#dcfce7");
      case "failed":    return s.badge("#991b1b", "#fee2e2");
      default:          return s.badge("#475569", "#f1f5f9");
    }
  }

  function formatTime(iso?: string) {
    if (!iso) return "\u2014";
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }

  function extractOwnerRepo(url: string) {
    const m = url.match(/github\.com\/([^/]+\/[^/.]+)/);
    return m ? m[1] : url;
  }

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div style={s.page}>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        input:focus, textarea:focus, select:focus {
          border-color: #3b82f6 !important;
          box-shadow: 0 0 0 2px rgba(59,130,246,0.15);
        }
        tr:hover { background-color: #f8fafc; }
        ::selection { background: #bfdbfe; }
      `}</style>

      {/* Header */}
      <header style={s.header}>
        <div style={s.logo}>Daytona Tasks</div>
        <div style={s.headerRight}>
          {!hasRequiredSettings && (
            <span style={{ fontSize: "12px", color: "#ef4444" }}>
              Configure API keys to get started
            </span>
          )}
          <button style={s.settingsBtn} onClick={() => { setSettingsFocusField(null); setSettingsOpen(true); }} title="Settings">
            <GearIcon size={15} />
            Settings
          </button>
        </div>
      </header>

      {/* Quick Add Bar */}
      <form onSubmit={handleQuickAdd} style={s.addBar}>
        <div style={{ ...s.fieldGroup, flex: "1 1 220px", minWidth: 0 }}>
          <span style={s.fieldLabel}>Repository</span>
          <input
            type="text"
            placeholder={settings.defaultRepo || "https://github.com/user/repo"}
            value={quickRepo}
            onChange={(e) => setQuickRepo(e.target.value)}
            style={{ ...s.input, width: "100%" }}
          />
        </div>
        <div style={{ ...s.fieldGroup, flex: "2 1 260px", minWidth: 0 }}>
          <span style={s.fieldLabel}>Task Title / PR Title</span>
          <input
            type="text"
            placeholder="Add unit tests for auth module..."
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            style={{ ...s.input, width: "100%" }}
            autoFocus
          />
        </div>
        <div style={{ ...s.fieldGroup, flexShrink: 0, position: "relative" }}>
          <span style={s.fieldLabel}>Agents</span>
          <AgentDropdown selected={selectedAgents} onToggle={toggleAgent} />
        </div>
        <button
          type="submit"
          disabled={submitting || !quickTitle.trim()}
          style={{
            ...s.submitBtn,
            ...(submitting || !quickTitle.trim() ? s.submitBtnDisabled : {}),
          }}
        >
          {submitting ? "Starting..." : selectedAgents.size > 1 ? `Run ${selectedAgents.size} Tasks` : selectedAgents.size === 0 ? "Run Task" : "Run Task"}
        </button>
      </form>
      {addError && (
        <div style={{ padding: "6px 24px", backgroundColor: "#fef2f2", borderBottom: "1px solid #fecaca" }}>
          <span style={{ fontSize: "12px", color: "#dc2626" }}>{addError}</span>
        </div>
      )}

      {/* Main: Table + Side Panel */}
      <div style={s.mainContent}>
        <div style={s.tableArea}>
          {jobs.length === 0 ? (
            <div style={s.emptyState}>
              <div style={{ fontSize: "32px", marginBottom: "12px", opacity: 0.4 }}>
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.5">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M3 9h18M9 21V9" />
                </svg>
              </div>
              <div style={{ fontSize: "14px", fontWeight: 500, marginBottom: "4px" }}>No tasks yet</div>
              <div style={{ fontSize: "13px" }}>
                Enter a repo URL and task title above, pick your agents, and hit Run
              </div>
            </div>
          ) : (
            <>
              {someChecked && (
                <div style={{
                  display: "flex", alignItems: "center", gap: "12px", padding: "8px 16px",
                  backgroundColor: "#eff6ff", borderBottom: "1px solid #bfdbfe",
                  fontSize: "13px", color: "#1e40af", flexShrink: 0,
                }}>
                  <span style={{ fontWeight: 600 }}>{checkedIds.size} selected</span>
                  <button onClick={clearChecked} style={{
                    padding: "4px 12px", border: "1px solid #bfdbfe", borderRadius: "5px",
                    backgroundColor: "#fff", color: "#1e40af", fontSize: "12px", fontWeight: 600, cursor: "pointer",
                  }}>
                    Clear Selected
                  </button>
                  <button onClick={() => setCheckedIds(new Set())} style={{
                    padding: "4px 12px", border: "none", borderRadius: "5px",
                    backgroundColor: "transparent", color: "#64748b", fontSize: "12px", cursor: "pointer",
                  }}>
                    Deselect All
                  </button>
                </div>
              )}
              <table style={s.table}>
                <thead>
                  <tr>
                    <th style={{ ...s.th, width: "36px", textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={allFinishedChecked && finishedJobs.length > 0}
                        onChange={toggleAllFinished}
                        title="Select all finished tasks"
                        style={{ cursor: "pointer", accentColor: "#3b82f6" }}
                      />
                    </th>
                    <th style={{ ...s.th, width: "36px" }}></th>
                    <th style={s.th}>Title</th>
                    <th style={s.th}>Repository</th>
                    <th style={s.th}>Branch</th>
                    <th style={s.th}>Agent</th>
                    <th style={s.th}>Progress</th>
                    <th style={s.th}>Started</th>
                    <th style={{ ...s.th, width: "80px" }}>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.map((job) => (
                    <tr
                      key={job.id}
                      style={{
                        ...s.tr,
                        ...(selectedJobId === job.id ? s.trSelected : {}),
                        ...(checkedIds.has(job.id) ? { backgroundColor: "#f0f7ff" } : {}),
                      }}
                      onClick={() => setSelectedJobId(selectedJobId === job.id ? null : job.id)}
                    >
                      <td style={{ ...s.td, textAlign: "center", width: "36px" }} onClick={(e) => e.stopPropagation()}>
                        {(job.status === "completed" || job.status === "failed") ? (
                          <input
                            type="checkbox"
                            checked={checkedIds.has(job.id)}
                            onChange={() => toggleCheck(job.id)}
                            style={{ cursor: "pointer", accentColor: "#3b82f6" }}
                          />
                        ) : (
                          <span style={{ display: "inline-block", width: "13px" }} />
                        )}
                      </td>
                      <td style={{ ...s.td, textAlign: "center", width: "36px" }}>
                        <StatusIcon status={job.status} />
                      </td>
                      <td style={{ ...s.td, fontWeight: 500, maxWidth: "280px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {job.title}
                      </td>
                      <td style={s.td}>
                        <span style={s.repoText}>{extractOwnerRepo(job.repositoryUrl)}</span>
                      </td>
                      <td style={s.td}>
                        <span style={s.branchText}>{job.branchName}</span>
                      </td>
                      <td style={s.td}>
                        <span style={statusBadge(job.status)}>{job.agent}</span>
                      </td>
                      <td style={s.td}>
                        {job.status === "running" ? (
                          <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                            <span style={{ fontSize: "12px", color: "#64748b", width: "28px" }}>{job.progress}%</span>
                            <span style={s.progressBar}><span style={s.progressFill(job.progress)} /></span>
                          </span>
                        ) : job.status === "completed" ? (
                          <span style={{ fontSize: "12px", color: "#16a34a" }}>Done</span>
                        ) : job.status === "failed" ? (
                          <span style={{ fontSize: "12px", color: "#dc2626" }}>Failed</span>
                        ) : (
                          <span style={{ fontSize: "12px", color: "#94a3b8" }}>Queued</span>
                        )}
                      </td>
                      <td style={{ ...s.td, fontSize: "12px", color: "#64748b" }}>
                        {formatTime(job.startedAt || job.createdAt)}
                      </td>
                      <td style={{ ...s.td, width: "80px" }}>
                        {job.result?.prUrl ? (
                          <a href={job.result.prUrl} target="_blank" rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()} style={s.prLink}>
                            View PR
                          </a>
                        ) : job.result?.error ? (
                          <span title={job.result.error} style={{ fontSize: "12px", color: "#dc2626", cursor: "help" }}>Error</span>
                        ) : (
                          <span style={{ color: "#cbd5e1" }}>{"\u2014"}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>

        {/* Side Panel */}
        {selectedJob && (
          <div style={s.sidePanel}>
            <div style={s.sidePanelHeader}>
              <div>
                <div style={s.sidePanelTitle}>{selectedJob.title}</div>
                <div style={{ fontSize: "11px", color: "#94a3b8", marginTop: "2px" }}>
                  {extractOwnerRepo(selectedJob.repositoryUrl)} / {selectedJob.branchName}
                </div>
              </div>
              <button style={s.closeBtn} onClick={() => setSelectedJobId(null)} title="Close">×</button>
            </div>
            <div style={{
              padding: "10px 16px", borderBottom: "1px solid #e2e8f0",
              display: "flex", alignItems: "center", gap: "12px", fontSize: "12px",
            }}>
              <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <StatusIcon status={selectedJob.status} />
                <span style={{ fontWeight: 600, textTransform: "capitalize" }}>{selectedJob.status}</span>
              </span>
              {selectedJob.status === "running" && (
                <span style={{ color: "#64748b" }}>{selectedJob.progress}%</span>
              )}
              {selectedJob.result?.prUrl && (
                <a href={selectedJob.result.prUrl} target="_blank" rel="noopener noreferrer"
                  style={{ ...s.prLink, marginTop: 0 }}>
                  View PR
                </a>
              )}
              {selectedJob.result?.error && (
                <span style={{ color: "#dc2626", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {selectedJob.result.error}
                </span>
              )}
            </div>
            <div style={s.logContainer}>
              {selectedJobLogs.length === 0 ? (
                <div style={{ color: "#475569", fontStyle: "italic" }}>
                  {selectedJob.status === "pending" ? "Waiting to start..." : "No logs yet..."}
                </div>
              ) : (
                selectedJobLogs.map((line, i) => (
                  <div key={i} style={{ wordBreak: "break-all" }}>{line}</div>
                ))
              )}
              <div ref={logEndRef} />
            </div>
          </div>
        )}
      </div>

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => { setSettingsOpen(false); setSettingsFocusField(null); }}
        settings={settings}
        onSave={handleSaveSettings}
        focusField={settingsFocusField}
      />
    </div>
  );
}
