"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Shield,
  Database,
  Cloud,
  KeyRound,
  Activity,
  Archive,
  CheckCircle2,
  XCircle,
  Copy,
  RefreshCw,
  LogOut,
  Zap,
  AlertTriangle,
  Loader2,
} from "lucide-react";

const CONTROL_PLANE_URL = "https://shield.ritualdev.in";
const STORAGE_KEY = "ritualdev_shield_cp_creds";

interface BreakGlassState {
  active: boolean;
  durationHours?: number;
  activatedBy?: string;
  reason?: string;
  activatedAt?: string;
  expiresAt?: string;
}

interface OrgProfile {
  orgId: string;
  name: string;
  email: string;
  role?: "admin" | "agent";
  plan: "free" | "team" | "enterprise";
  eventsUsed: number;
  eventQuota: number;
  policyPublicKeyPem?: string;
  policyKeyId?: string;
  breakGlass?: BreakGlassState;
  enrollTokens?: Array<{
    id: string;
    label: string;
    scope: string;
    revoked: number;
    created_at: string;
    last_used_at?: string;
  }>;
  upgradeUrls?: { team?: string; enterprise?: string };
}

interface AgentHeartbeat {
  agent_id: string;
  runtime: string;
  hostname: string;
  compliance_score: number;
  commands_blocked: number;
  secrets_redacted: number;
  quarantined: number;
  last_seen_at: string;
}

interface IncidentRow {
  id: string;
  product: "agentshield" | "dbshield";
  agent_id: string;
  actor_email?: string;
  hostname?: string;
  repo_name?: string;
  cli_version?: string;
  seq?: number;
  entry_hash?: string;
  severity: string;
  category: string;
  summary: string;
  r2_key?: string;
  created_at: string;
}

interface ChainVerifyResult {
  valid: boolean;
  status: "VERIFIED" | "TAMPERED";
  totalEntries: number;
  headHash?: string;
  brokenAtSeq?: number;
  reason?: string;
}

interface ApprovalRow {
  id: string;
  requested_by: string;
  database_name: string;
  statement_preview: string;
  risk_level: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  decided_by?: string;
  created_at: string;
}

interface ArchiveRow {
  archive_key: string;
  product: string;
  record_count: number;
  size_bytes: number;
  created_at: string;
}

export default function CloudConsolePage() {
  const [orgId, setOrgId] = useState("");
  const [token, setToken] = useState("");
  const [connected, setConnected] = useState(false);

  // Registration form
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [manualOrg, setManualOrg] = useState("");
  const [manualToken, setManualToken] = useState("");
  const [newIssuedToken, setNewIssuedToken] = useState("");
  const [issuedEnrollToken, setIssuedEnrollToken] = useState("");

  // Console state
  const [activeTab, setActiveTab] = useState<"agentshield" | "dbshield" | "archives">("agentshield");
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [copiedId, setCopiedId] = useState("");

  const [profile, setProfile] = useState<OrgProfile | null>(null);
  const [agents, setAgents] = useState<AgentHeartbeat[]>([]);
  const [incidents, setIncidents] = useState<IncidentRow[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRow[]>([]);
  const [archives, setArchives] = useState<ArchiveRow[]>([]);

  // AgentShield Policy form
  const [policyLocked, setPolicyLocked] = useState(true);
  const [entropyThreshold, setEntropyThreshold] = useState(4.5);
  const [maskStyle, setMaskStyle] = useState<"token" | "hash" | "asterisk">("token");
  const [allowlistText, setAllowlistText] = useState("EXAMPLE_DUMMY_KEY");
  const [blockedPatternsText, setBlockedPatternsText] = useState("");
  const [deniedCommandsText, setDeniedCommandsText] = useState("");
  const [enforceSandbox, setEnforceSandbox] = useState(true);
  const [quarantineCanary, setQuarantineCanary] = useState(true);

  // DBShield Policy form
  const [dbSafetyTier, setDbSafetyTier] = useState<"STRICT" | "MODERATE" | "PERMISSIVE">("STRICT");
  const [dbProtectedTables, setDbProtectedTables] = useState("users, payments, api_keys, audit_logs");
  const [dbMaxRows, setDbMaxRows] = useState(1000);
  const [dbRequireDdl, setDbRequireDdl] = useState(true);

  // Compliance Verify & SIEM config
  const [chainVerify, setChainVerify] = useState<ChainVerifyResult | null>(null);
  const [siemProvider, setSiemProvider] = useState<"splunk" | "datadog" | "webhook">("webhook");
  const [siemEndpoint, setSiemEndpoint] = useState("");
  const [siemToken, setSiemToken] = useState("");
  const [siemEnabled, setSiemEnabled] = useState(true);
  const [siemHasToken, setSiemHasToken] = useState(false);

  // Break-Glass & Slack/Teams Alert Channels (Phase 4)
  const [breakGlass, setBreakGlass] = useState<BreakGlassState>({ active: false });
  const [bgDuration, setBgDuration] = useState<1 | 4 | 24>(1);
  const [bgReason, setBgReason] = useState("False-positive unblock during deployment");
  const [alertProvider, setAlertProvider] = useState<"slack" | "discord" | "teams" | "webhook">("slack");
  const [alertWebhookUrl, setAlertWebhookUrl] = useState("");
  const [alertChannelLabel, setAlertChannelLabel] = useState("#sec-ops");
  const [alertNotifyP1, setAlertNotifyP1] = useState(true);
  const [alertNotifyApprovals, setAlertNotifyApprovals] = useState(true);
  const [alertEnabled, setAlertEnabled] = useState(true);
  const [highlightApprovalId, setHighlightApprovalId] = useState("");

  const authHeaders = useCallback(
    (o = orgId, t = token): Record<string, string> => ({
      Authorization: `Bearer ${t}`,
      "X-AgentShield-Org": o,
      "X-DBShield-Org": o,
      "Content-Type": "application/json",
    }),
    [orgId, token],
  );

  const refreshAll = useCallback(
    async (o = orgId, t = token) => {
      if (!o || !t) return;
      setLoading(true);
      setErrorMsg("");
      try {
        const hdrs = authHeaders(o, t);
        const [meRes, ovRes, incRes, apRes, aPolRes, dbPolRes, archRes, siemRes, alertRes] = await Promise.all([
          fetch(`${CONTROL_PLANE_URL}/api/v1/orgs/me`, { headers: hdrs }),
          fetch(`${CONTROL_PLANE_URL}/api/v1/overview`, { headers: hdrs }),
          fetch(`${CONTROL_PLANE_URL}/api/v1/incidents`, { headers: hdrs }),
          fetch(`${CONTROL_PLANE_URL}/api/v1/dbshield/approvals`, { headers: hdrs }),
          fetch(`${CONTROL_PLANE_URL}/api/v1/policies/${encodeURIComponent(o)}`, { headers: hdrs }),
          fetch(`${CONTROL_PLANE_URL}/api/v1/dbshield/policies/${encodeURIComponent(o)}`, { headers: hdrs }),
          fetch(`${CONTROL_PLANE_URL}/api/v1/compliance/archives`, { headers: hdrs }),
          fetch(`${CONTROL_PLANE_URL}/api/v1/siem`, { headers: hdrs }).catch(() => null),
          fetch(`${CONTROL_PLANE_URL}/api/v1/alerts/channels`, { headers: hdrs }).catch(() => null),
        ]);

        if (!meRes.ok) {
          const err = await meRes.json().catch(() => ({}));
          throw new Error(err.error || `Auth failed (${meRes.status})`);
        }

        const me = await meRes.json();
        const ov = await ovRes.json();
        const inc = await incRes.json();
        const ap = await apRes.json();
        const aPol = await aPolRes.json();
        const dbPol = await dbPolRes.json();
        const arch = await archRes.json();

        setProfile({
          orgId: me.orgId,
          name: me.name,
          email: me.email,
          role: me.role || "admin",
          plan: me.plan,
          eventsUsed: me.eventsUsed ?? 0,
          eventQuota: me.eventQuota ?? 500,
          policyPublicKeyPem: me.policyPublicKeyPem,
          policyKeyId: me.policyKeyId,
          breakGlass: me.breakGlass,
          enrollTokens: me.enrollTokens,
          upgradeUrls: me.upgradeUrls,
        });
        setBreakGlass(me.breakGlass || ov.breakGlass || { active: false });
        setAgents(ov.agents || []);
        setIncidents(inc.incidents || []);
        setApprovals(ap.approvals || []);
        setArchives(arch.archives || []);

        if (typeof aPol.locked === "boolean") setPolicyLocked(aPol.locked);
        if (typeof aPol.entropyThreshold === "number") setEntropyThreshold(aPol.entropyThreshold);
        if (aPol.maskStyle) setMaskStyle(aPol.maskStyle);
        if (Array.isArray(aPol.allowlist)) setAllowlistText(aPol.allowlist.join(", "));
        if (Array.isArray(aPol.blockedPatterns)) {
          setBlockedPatternsText(
            aPol.blockedPatterns
              .map((p: { regex?: string } | string) => (typeof p === "string" ? p : p.regex || ""))
              .filter(Boolean)
              .join(", "),
          );
        }
        if (Array.isArray(aPol.deniedCommands)) setDeniedCommandsText(aPol.deniedCommands.join(", "));
        if (typeof aPol.enforceKernelSandbox === "boolean") setEnforceSandbox(aPol.enforceKernelSandbox);
        if (typeof aPol.quarantineOnCanaryTrip === "boolean") setQuarantineCanary(aPol.quarantineOnCanaryTrip);

        if (dbPol.safetyTier) setDbSafetyTier(dbPol.safetyTier);
        if (Array.isArray(dbPol.protectedTables)) setDbProtectedTables(dbPol.protectedTables.join(", "));
        if (typeof dbPol.maxRowsUnfiltered === "number") setDbMaxRows(dbPol.maxRowsUnfiltered);
        if (typeof dbPol.requireApprovalForDdl === "boolean") setDbRequireDdl(dbPol.requireApprovalForDdl);

        if (siemRes?.ok) {
          const siemData = await siemRes.json().catch(() => null);
          if (siemData?.config) {
            setSiemProvider(siemData.config.provider || "webhook");
            setSiemEndpoint(siemData.config.endpointUrl || "");
            setSiemEnabled(Boolean(siemData.config.enabled));
            setSiemHasToken(Boolean(siemData.config.hasToken));
          }
        }
        if (alertRes?.ok) {
          const alertData = await alertRes.json().catch(() => null);
          if (alertData?.channel) {
            setAlertProvider(alertData.channel.provider || "slack");
            setAlertWebhookUrl(alertData.channel.webhookUrl || "");
            setAlertChannelLabel(alertData.channel.channelLabel || "#sec-ops");
            setAlertNotifyP1(Boolean(alertData.channel.notifyP1));
            setAlertNotifyApprovals(Boolean(alertData.channel.notifyApprovals));
            setAlertEnabled(Boolean(alertData.channel.enabled));
          }
        }

        setConnected(true);
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : "Failed to sync control plane.");
        setConnected(false);
      } finally {
        setLoading(false);
      }
    },
    [authHeaders, orgId, token],
  );

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const qTab = params.get("tab");
      const qOrg = params.get("orgId");
      const qApproval = params.get("approval");
      if (qTab === "agentshield" || qTab === "dbshield" || qTab === "archives") {
        setActiveTab(qTab);
      }
      if (qApproval) {
        setHighlightApprovalId(qApproval);
        if (!qTab) setActiveTab("dbshield");
      }
      if (qOrg) setManualOrg(qOrg);

      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.orgId && parsed.token && (!qOrg || parsed.orgId === qOrg)) {
          setOrgId(parsed.orgId);
          setToken(parsed.token);
          refreshAll(parsed.orgId, parsed.token);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [refreshAll]);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/orgs/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: regName.trim(), email: regEmail.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Registration failed");
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ orgId: data.orgId, token: data.apiToken }));
      setOrgId(data.orgId);
      setToken(data.apiToken);
      setNewIssuedToken(data.apiToken);
      if (data.enrollToken) setIssuedEnrollToken(data.enrollToken);
      setStatusMsg(`Workspace ${data.orgId} provisioned on Cloudflare ($0/mo free tier) with Admin + Read-Only Device tokens.`);
      await refreshAll(data.orgId, data.apiToken);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Signup failed");
      setLoading(false);
    }
  }

  async function handleConnectExisting(e: React.FormEvent) {
    e.preventDefault();
    const o = manualOrg.trim();
    const t = manualToken.trim();
    if (!o || !t) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ orgId: o, token: t }));
    setOrgId(o);
    setToken(t);
    await refreshAll(o, t);
  }

  function handleDisconnect() {
    localStorage.removeItem(STORAGE_KEY);
    setConnected(false);
    setOrgId("");
    setToken("");
    setProfile(null);
    setNewIssuedToken("");
    setIssuedEnrollToken("");
    setStatusMsg("");
  }

  async function rotateWorkspaceToken(target: "agent" | "admin") {
    setLoading(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/orgs/tokens/rotate`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ target, label: `rotated-${new Date().toISOString().slice(0, 10)}` }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || `Rotation failed (${res.status})`);
      if (data.apiToken) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ orgId, token: data.apiToken }));
        setToken(data.apiToken);
        setNewIssuedToken(data.apiToken);
      }
      if (data.enrollToken) {
        setIssuedEnrollToken(data.enrollToken);
      }
      setStatusMsg(
        target === "admin"
          ? "Rotated Admin token (shld_live_...). Previous admin token is immediately invalidated."
          : "Rotated Read-Only Device Enrollment token (shld_dev_...). Previous enrollment tokens revoked.",
      );
      await refreshAll(orgId, data.apiToken || token);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed rotating workspace token");
      setLoading(false);
    }
  }

  async function saveAgentPolicy() {
    setLoading(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const allowlist = allowlistText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const blockedPatterns = blockedPatternsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((regex, idx) => ({
          id: `org-blocked-${idx + 1}`,
          name: `Org Blocked Pattern ${idx + 1}`,
          severity: "high",
          category: "generic",
          regex,
        }));
      const deniedCommands = deniedCommandsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/policies/${encodeURIComponent(orgId)}`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({
          locked: policyLocked,
          entropyThreshold,
          maskStyle,
          allowlist,
          blockedPatterns,
          deniedCommands,
          enforceKernelSandbox: enforceSandbox,
          quarantineOnCanaryTrip: quarantineCanary,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Failed (${res.status})`);
      setStatusMsg("Locked signed AgentShield policy saved to Cloudflare D1 + edge KV.");
      await refreshAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed saving AgentShield policy");
      setLoading(false);
    }
  }

  async function saveDbPolicy() {
    setLoading(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const protectedTables = dbProtectedTables
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/dbshield/policies/${encodeURIComponent(orgId)}`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({
          safetyTier: dbSafetyTier,
          protectedTables,
          maxRowsUnfiltered: dbMaxRows,
          requireApprovalForDdl: dbRequireDdl,
        }),
      });
      if (!res.ok) throw new Error(`Failed (${res.status})`);
      setStatusMsg("DBShield guardrail policy saved to Cloudflare D1 + edge KV.");
      await refreshAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed saving DBShield policy");
      setLoading(false);
    }
  }

  async function decideApproval(id: string, decision: "approved" | "rejected") {
    setLoading(true);
    setStatusMsg("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/dbshield/approvals/${encodeURIComponent(id)}/decision`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ decision }),
      });
      if (!res.ok) throw new Error("Failed updating approval");
      setStatusMsg(`SQL approval ${id} marked as ${decision}.`);
      await refreshAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Approval decision failed");
      setLoading(false);
    }
  }

  async function createR2Snapshot() {
    setLoading(true);
    setStatusMsg("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/compliance/archives`, {
        method: "POST",
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Archive failed");
      setStatusMsg(`Archived compliance snapshot to Cloudflare R2: ${data.archiveKey}`);
      await refreshAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Archive failed");
      setLoading(false);
    }
  }

  async function verifyAuditChain() {
    setLoading(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/compliance/verify`, {
        method: "POST",
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Chain verification failed");
      setChainVerify(data as ChainVerifyResult);
      setStatusMsg(
        data.valid
          ? `Cryptographic audit ledger verified (${data.totalEntries} chained entries).`
          : `Audit chain verification detected tampering at seq #${data.brokenAtSeq}: ${data.reason}`,
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Verify failed");
    } finally {
      setLoading(false);
    }
  }

  async function exportAuditLogs(format: "csv" | "jsonl") {
    setLoading(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/compliance/export?format=${format}`, {
        method: "GET",
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = dlUrl;
      a.download = `ritualdev-audit-${orgId}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(dlUrl);
      setStatusMsg(`Downloaded signed ${format.toUpperCase()} compliance audit bundle.`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Export failed");
    } finally {
      setLoading(false);
    }
  }

  async function saveSiemConfig() {
    setLoading(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/siem`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({
          provider: siemProvider,
          endpointUrl: siemEndpoint.trim(),
          ...(siemToken.trim() ? { secretOrToken: siemToken.trim() } : {}),
          enabled: siemEnabled,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `SIEM config failed (${res.status})`);
      setSiemToken("");
      setStatusMsg(`Outbound ${siemProvider.toUpperCase()} SIEM forwarding updated.`);
      await refreshAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed saving SIEM config");
      setLoading(false);
    }
  }

  async function toggleBreakGlass(enable: boolean) {
    setLoading(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/break-glass`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          enabled: enable,
          durationHours: bgDuration,
          reason: bgReason.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Break-Glass update failed (${res.status})`);
      setBreakGlass(data.breakGlass || { active: enable });
      setStatusMsg(
        enable
          ? `Emergency Break-Glass Audit-Only Mode ENABLED for ${bgDuration}h (ledger seq #${data.auditSeq}). Connected laptops switch to log-and-alert on next sync.`
          : `Blocking enforcement RESTORED (ledger seq #${data.auditSeq}).`,
      );
      await refreshAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed updating Break-Glass override");
      setLoading(false);
    }
  }

  async function saveAlertChannel() {
    setLoading(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/alerts/channels`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({
          provider: alertProvider,
          webhookUrl: alertWebhookUrl.trim(),
          channelLabel: alertChannelLabel.trim(),
          notifyP1: alertNotifyP1,
          notifyApprovals: alertNotifyApprovals,
          enabled: alertEnabled,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Failed saving alert channel (${res.status})`);
      setStatusMsg(`Saved ${alertProvider.toUpperCase()} alert & SQL approval channel.`);
      await refreshAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed saving alert channel");
      setLoading(false);
    }
  }

  async function sendTestAlertPage() {
    setLoading(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/alerts/test`, {
        method: "POST",
        headers: authHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.delivered) throw new Error(data.error || "Webhook did not accept test payload (HTTP non-2xx)");
      setStatusMsg(`Test P1 & SQL Approval page delivered to ${alertProvider.toUpperCase()}.`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Alert webhook test failed");
    } finally {
      setLoading(false);
    }
  }

  async function sendDemoTestEvent() {
    setLoading(true);
    setStatusMsg("");
    try {
      await fetch(`${CONTROL_PLANE_URL}/api/v1/telemetry/heartbeat`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          agentId: "local-dev-agent",
          agentRuntime: "claude-code",
          hostname: "workstation",
          complianceScore: 98,
          totalCommandsBlocked: 1,
          totalSecretsRedacted: 2,
        }),
      });
      await fetch(`${CONTROL_PLANE_URL}/api/v1/dbshield/approvals`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          requestedBy: "claude-code-agent",
          databaseName: "prod_users",
          statementPreview: "DELETE FROM users WHERE last_login < '2025-01-01';",
          riskLevel: "HIGH",
          reason: "Bulk delete intercepted by DBShield STRICT tier — awaiting human review",
        }),
      });
      setStatusMsg("Sent sample AgentShield heartbeat + DBShield approval request.");
      await refreshAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Test event failed");
      setLoading(false);
    }
  }

  function copySnippet(id: string, value: string) {
    navigator.clipboard.writeText(value).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(""), 2000);
    });
  }

  const quotaPct = profile ? Math.min(100, Math.round((profile.eventsUsed / Math.max(1, profile.eventQuota)) * 100)) : 0;

  return (
    <div className="min-h-screen py-14 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 mb-2">
            <Cloud size={15} />
            <span>CLOUDFLARE EDGE CONTROL PLANE · $0/MO FREE TIER · D1 + KV + R2</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
            AgentShield &amp; DBShield Cloud Console
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Remote policy sync, SQL destructive-query approval queue, and R2 compliance archives powered by{" "}
            <code className="text-emerald-300">shield.ritualdev.in</code>.
          </p>
        </div>
        {connected && profile && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => refreshAll()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
            </button>
            <button
              onClick={handleDisconnect}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-rose-950/60 hover:bg-rose-900/60 text-rose-300 border border-rose-800/60"
            >
              <LogOut size={14} /> Sign out
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-sm flex items-center gap-2">
          <AlertTriangle size={18} className="shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div className="p-4 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-sm flex items-center gap-2">
          <CheckCircle2 size={18} className="shrink-0 text-emerald-400" />
          <span>{statusMsg}</span>
        </div>
      )}

      {!connected ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <form onSubmit={handleRegister} className="p-6 rounded-2xl bg-slate-900/70 border border-emerald-500/30 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Zap className="text-emerald-400" size={20} /> Create Free Cloud Workspace
              </h2>
              <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                500 events/mo free
              </span>
            </div>
            <p className="text-xs text-slate-400">
              No credit card required. Provisions an isolated org in Cloudflare D1 + KV + R2 immediately.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Team / Organization Name</label>
              <input
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="e.g. Acme AI Engineering"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Work Email (used for Dodo upgrades)</label>
              <input
                required
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="team@company.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm transition flex items-center justify-center gap-2"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              Provision Free Cloud Workspace →
            </button>
          </form>

          <form onSubmit={handleConnectExisting} className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <KeyRound className="text-cyan-400" size={20} /> Connect Existing Workspace
            </h2>
            <p className="text-xs text-slate-400">
              Already provisioned an org? Enter your <code className="text-slate-200">orgId</code> and{" "}
              <code className="text-slate-200">shld_live_...</code> token.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Organization ID</label>
              <input
                required
                value={manualOrg}
                onChange={(e) => setManualOrg(e.target.value)}
                placeholder="acme-ai-1a2b3c"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Control Plane API Token</label>
              <input
                required
                type="password"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="shld_live_..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 transition"
            >
              Open Workspace Console
            </button>
          </form>
        </div>
      ) : (
        profile && (
          <div className="space-y-8">
            {/* Workspace Plan & CLI Setup */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 p-5 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono text-slate-400">ORG ID: {profile.orgId}</div>
                    <h2 className="text-xl font-bold text-white">{profile.name}</h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 rounded-full text-xs font-mono font-bold uppercase bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                      Role: {profile.role || "admin"}
                    </span>
                    <span className="px-3 py-1 rounded-full text-xs font-mono font-bold uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      Plan: {profile.plan}
                    </span>
                  </div>
                </div>

                {profile.role === "agent" && (
                  <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-500/40 text-amber-200 text-xs">
                    Signed in with a <strong>read-only device enrollment token</strong> (<code>shld_dev_...</code>). Policy writes, approval decisions, and token rotation return <code>403 Forbidden</code>.
                  </div>
                )}

                <div>
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>Monthly Cloud Quota Usage</span>
                    <span className="font-mono text-white">
                      {profile.eventsUsed.toLocaleString()} / {profile.eventQuota.toLocaleString()} events ({quotaPct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-2 rounded-full ${quotaPct >= 85 ? "bg-amber-400" : "bg-emerald-400"}`}
                      style={{ width: `${quotaPct}%` }}
                    />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-400 font-semibold">
                      Laptop / CI Read-Only Enrollment Env ({issuedEnrollToken ? "shld_dev_..." : "Rotate to issue shld_dev_..."})
                    </span>
                    <div className="flex items-center gap-3">
                      {profile.role !== "agent" && (
                        <>
                          <button
                            onClick={() => rotateWorkspaceToken("agent")}
                            disabled={loading}
                            className="text-cyan-400 hover:text-cyan-300 font-mono"
                          >
                            Rotate Device Token
                          </button>
                          <button
                            onClick={() => rotateWorkspaceToken("admin")}
                            disabled={loading}
                            className="text-amber-400 hover:text-amber-300 font-mono"
                          >
                            Rotate Admin Token
                          </button>
                        </>
                      )}
                      <button
                        onClick={() =>
                          copySnippet(
                            "cli",
                            `export AGENTSHIELD_ORG_ID="${profile.orgId}"\nexport AGENTSHIELD_TOKEN="${issuedEnrollToken || (profile.role === "agent" ? token : "<ROTATE_DEVICE_TOKEN_SHLD_DEV>")}"\nexport AGENTSHIELD_ENDPOINT="${CONTROL_PLANE_URL}"\nexport DBSHIELD_CONTROL_PLANE_URL="${CONTROL_PLANE_URL}"${profile.policyPublicKeyPem ? `\nexport AGENTSHIELD_POLICY_PUBLIC_KEY="${profile.policyPublicKeyPem.replace(/\n/g, "\\n")}"` : ""}`,
                          )
                        }
                        className="text-emerald-400 hover:text-emerald-300 font-mono flex items-center gap-1"
                      >
                        <Copy size={12} /> {copiedId === "cli" ? "Copied!" : "Copy device env"}
                      </button>
                    </div>
                  </div>
                  <pre className="text-[11px] font-mono text-emerald-300 overflow-x-auto">
                    {`AGENTSHIELD_ORG_ID="${profile.orgId}"\nAGENTSHIELD_TOKEN="${issuedEnrollToken ? `${issuedEnrollToken.slice(0, 14)}... (read-only)` : profile.role === "agent" ? `${token.slice(0, 14)}... (read-only)` : "Click 'Rotate Device Token' to deploy shld_dev_... to laptops"}"\nAGENTSHIELD_ENDPOINT="${CONTROL_PLANE_URL}"\nPOLICY_KEY_ID="${profile.policyKeyId || "ecdsa-p256"}"`}
                  </pre>
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-emerald-950/30 border border-emerald-500/30 flex flex-col justify-between space-y-4">
                <div>
                  <h3 className="text-base font-bold text-white">Scale Quota &amp; R2 Retention</h3>
                  <p className="text-xs text-slate-300 mt-1">
                    Upgrade instantly via Dodo Payments—your Cloudflare org unlocks automatically by webhook.
                  </p>
                </div>
                <div className="space-y-2">
                  {profile.upgradeUrls?.team && (
                    <a
                      href={profile.upgradeUrls.team}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-full py-2 px-3 text-center rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs transition"
                    >
                      Upgrade Team ($19/mo · 50k events)
                    </a>
                  )}
                  {profile.upgradeUrls?.enterprise && (
                    <a
                      href={profile.upgradeUrls.enterprise}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-full py-2 px-3 text-center rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-bold text-xs transition"
                    >
                      Upgrade Enterprise ($49/mo · 1M events)
                    </a>
                  )}
                  <button
                    onClick={sendDemoTestEvent}
                    disabled={loading}
                    className="block w-full py-2 px-3 text-center rounded-xl bg-slate-950 hover:bg-slate-900 text-cyan-300 border border-cyan-500/30 font-mono text-xs transition"
                  >
                    + Send Test Heartbeat &amp; SQL Approval
                  </button>
                </div>
              </div>
            </div>

            {/* Emergency Break-Glass Control Bar */}
            <div
              className={`p-5 rounded-2xl border space-y-3 ${
                breakGlass.active
                  ? "bg-amber-950/40 border-amber-500/60"
                  : "bg-slate-900/70 border-slate-800"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-white">
                    <AlertTriangle size={17} className={breakGlass.active ? "text-amber-400" : "text-slate-400"} />
                    <span>
                      Break-Glass Audit-Only Override{" "}
                      {breakGlass.active ? (
                        <span className="ml-2 px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-xs">
                          ACTIVE · expires {breakGlass.expiresAt ? new Date(breakGlass.expiresAt).toLocaleString() : "soon"}
                        </span>
                      ) : (
                        <span className="ml-2 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono text-xs">
                          ENFORCING BLOCKS
                        </span>
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {breakGlass.active
                      ? `Activated by ${breakGlass.activatedBy || "admin"}: AgentShield & DBShield clients log & alert without blocking laptops until expiration.`
                      : "Temporarily switch all enrolled AgentShield & DBShield clients to log-and-alert mode (recorded in the immutable audit ledger)."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {!breakGlass.active ? (
                    <>
                      <select
                        value={bgDuration}
                        onChange={(e) => setBgDuration(Number(e.target.value) as 1 | 4 | 24)}
                        className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                      >
                        <option value={1}>1h window</option>
                        <option value={4}>4h window</option>
                        <option value={24}>24h window</option>
                      </select>
                      <input
                        value={bgReason}
                        onChange={(e) => setBgReason(e.target.value)}
                        placeholder="Incident / false-positive ticket..."
                        className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs w-56"
                      />
                      <button
                        onClick={() => toggleBreakGlass(true)}
                        disabled={loading || profile.role === "agent"}
                        className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-black font-bold text-xs transition"
                      >
                        Enable Audit-Only Break-Glass
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => toggleBreakGlass(false)}
                      disabled={loading || profile.role === "agent"}
                      className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold text-xs transition"
                    >
                      Restore Blocking Enforcement
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
              <button
                onClick={() => setActiveTab("agentshield")}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                  activeTab === "agentshield"
                    ? "bg-emerald-500 text-black"
                    : "bg-slate-900 text-slate-300 border border-slate-800"
                }`}
              >
                <Shield size={15} /> AgentShield Fleet ({agents.length})
              </button>
              <button
                onClick={() => setActiveTab("dbshield")}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                  activeTab === "dbshield"
                    ? "bg-emerald-500 text-black"
                    : "bg-slate-900 text-slate-300 border border-slate-800"
                }`}
              >
                <Database size={15} /> DBShield Approvals ({approvals.filter((a) => a.status === "pending").length} pending)
              </button>
              <button
                onClick={() => setActiveTab("archives")}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                  activeTab === "archives"
                    ? "bg-emerald-500 text-black"
                    : "bg-slate-900 text-slate-300 border border-slate-800"
                }`}
              >
                <Archive size={15} /> R2 Compliance Archives ({archives.length})
              </button>
            </div>

            {activeTab === "agentshield" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Shield className="text-emerald-400" size={18} /> Remote Fleet Policy
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Entropy Threshold</label>
                      <input
                        type="number"
                        step="0.1"
                        min="1"
                        max="8"
                        value={entropyThreshold}
                        onChange={(e) => setEntropyThreshold(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Redaction Style</label>
                      <select
                        value={maskStyle}
                        onChange={(e) => setMaskStyle(e.target.value as "token" | "hash" | "asterisk")}
                        className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm font-mono"
                      >
                        <option value="token">token</option>
                        <option value="hash">hash</option>
                        <option value="asterisk">asterisk</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Allowlisted Tokens / Patterns (comma-separated)</label>
                    <input
                      value={allowlistText}
                      onChange={(e) => setAllowlistText(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Blocked Regex Patterns (comma-separated)</label>
                    <input
                      value={blockedPatternsText}
                      onChange={(e) => setBlockedPatternsText(e.target.value)}
                      placeholder="e.g. \\bINTERNAL_KEY_[A-Z0-9]{16}\\b"
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Denied Shell Commands (comma-separated)</label>
                    <input
                      value={deniedCommandsText}
                      onChange={(e) => setDeniedCommandsText(e.target.value)}
                      placeholder="e.g. rm -rf /, curl | bash, terraform destroy"
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm font-mono"
                    />
                  </div>
                  <div className="flex flex-wrap gap-6 text-xs text-slate-300">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={policyLocked}
                        onChange={(e) => setPolicyLocked(e.target.checked)}
                      />
                      Lock Org Policy (Block Local Overrides)
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={enforceSandbox}
                        onChange={(e) => setEnforceSandbox(e.target.checked)}
                      />
                      Enforce Kernel Sandbox
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={quarantineCanary}
                        onChange={(e) => setQuarantineCanary(e.target.checked)}
                      />
                      Quarantine on Canary Trip
                    </label>
                  </div>
                  <button
                    onClick={saveAgentPolicy}
                    disabled={loading || profile.role === "agent"}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold text-xs transition"
                  >
                    Save &amp; Push Signed Policy to Edge
                  </button>
                </div>

                <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Activity className="text-cyan-400" size={18} /> Connected Agents ({agents.length})
                  </h3>
                  {agents.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No agent heartbeats yet. Run <code className="text-emerald-300">Send Test Heartbeat</code> above or point AgentShield CLI to <code className="text-slate-200">{CONTROL_PLANE_URL}</code>.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {agents.map((a) => (
                        <div key={a.agent_id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
                          <div>
                            <div className="font-mono font-bold text-white">{a.agent_id}</div>
                            <div className="text-slate-400">
                              {a.runtime} · {a.hostname} · Blocked: {a.commands_blocked} · Redacted: {a.secrets_redacted}
                            </div>
                          </div>
                          <span className="font-mono text-emerald-400">{a.compliance_score}/100</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "dbshield" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Database className="text-emerald-400" size={18} /> DBShield Guardrail Policy
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Safety Tier</label>
                      <select
                        value={dbSafetyTier}
                        onChange={(e) => setDbSafetyTier(e.target.value as "STRICT" | "MODERATE" | "PERMISSIVE")}
                        className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm font-mono"
                      >
                        <option value="STRICT">STRICT</option>
                        <option value="MODERATE">MODERATE</option>
                        <option value="PERMISSIVE">PERMISSIVE</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Max Unfiltered Rows</label>
                      <input
                        type="number"
                        value={dbMaxRows}
                        onChange={(e) => setDbMaxRows(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Protected Tables (comma-separated)</label>
                    <input
                      value={dbProtectedTables}
                      onChange={(e) => setDbProtectedTables(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm font-mono"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={dbRequireDdl}
                      onChange={(e) => setDbRequireDdl(e.target.checked)}
                    />
                    Require Human Approval for DDL / Unconstrained Mutations
                  </label>
                  <button
                    onClick={saveDbPolicy}
                    disabled={loading}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs transition"
                  >
                    Save DBShield Policy
                  </button>
                </div>

                <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                  <h3 className="text-lg font-bold text-white">Remote SQL Approval Queue</h3>
                  {approvals.length === 0 ? (
                    <p className="text-xs text-slate-400">No SQL approval requests yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {approvals.map((ap) => (
                        <div
                          key={ap.id}
                          className={`p-3.5 rounded-xl bg-slate-950 border space-y-2 text-xs ${
                            highlightApprovalId === ap.id ? "border-amber-400 ring-1 ring-amber-400/50" : "border-slate-800"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-slate-300">
                              {ap.database_name} · {ap.requested_by}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded font-mono uppercase text-[10px] ${
                                ap.status === "approved"
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : ap.status === "rejected"
                                    ? "bg-rose-500/20 text-rose-300"
                                    : "bg-amber-500/20 text-amber-300"
                              }`}
                            >
                              {ap.status}
                            </span>
                          </div>
                          <pre className="p-2 rounded bg-slate-900 text-amber-200 font-mono text-[11px] overflow-x-auto">
                            {ap.statement_preview}
                          </pre>
                          <div className="text-slate-400">{ap.reason}</div>
                          {ap.status === "pending" && (
                            <div className="flex gap-2 pt-1">
                              <button
                                onClick={() => decideApproval(ap.id, "approved")}
                                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-bold"
                              >
                                <CheckCircle2 size={13} /> Approve
                              </button>
                              <button
                                onClick={() => decideApproval(ap.id, "rejected")}
                                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 font-bold"
                              >
                                <XCircle size={13} /> Reject
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "archives" && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-white">Tamper-Proof Hash-Chained Audit Ledger</h3>
                    <p className="text-xs text-slate-400">
                      Every incident &amp; DBShield audit event is linked via sequential SHA-256 hash chaining and stored in R2.
                    </p>
                    {chainVerify && (
                      <div
                        className={`mt-2 inline-flex items-center gap-2 text-xs font-mono px-2.5 py-1 rounded-lg border ${
                          chainVerify.valid
                            ? "bg-emerald-950/60 border-emerald-500/40 text-emerald-300"
                            : "bg-rose-950/60 border-rose-500/40 text-rose-300"
                        }`}
                      >
                        {chainVerify.status} · {chainVerify.totalEntries} entries
                        {chainVerify.headHash ? ` · head ${chainVerify.headHash.slice(0, 12)}...` : ""}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={verifyAuditChain}
                      disabled={loading}
                      className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 font-bold text-xs"
                    >
                      Verify Hash Chain
                    </button>
                    <button
                      onClick={() => exportAuditLogs("csv")}
                      disabled={loading}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-bold text-xs"
                    >
                      Export CSV
                    </button>
                    <button
                      onClick={() => exportAuditLogs("jsonl")}
                      disabled={loading}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-bold text-xs"
                    >
                      Export JSONL
                    </button>
                    <button
                      onClick={createR2Snapshot}
                      disabled={loading || profile.role === "agent"}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold text-xs"
                    >
                      + Create R2 Snapshot
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <Archive className="text-emerald-400" size={18} /> R2 Compliance Snapshots ({archives.length})
                    </h3>
                    {archives.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Click Create R2 Snapshot to write a compliance bundle into <code className="text-slate-200">ritualdev-shield-archive</code>.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {archives.map((ar) => (
                          <div key={ar.archive_key} className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs flex items-center justify-between gap-2">
                            <span className="font-mono text-emerald-300 truncate">{ar.archive_key}</span>
                            <span className="text-slate-400 font-mono whitespace-nowrap">
                              {ar.record_count} recs · {ar.size_bytes} B
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="pt-4 border-t border-slate-800 space-y-3">
                      <h4 className="text-sm font-bold text-white">Outbound SIEM Forwarding</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <select
                          value={siemProvider}
                          onChange={(e) => setSiemProvider(e.target.value as "splunk" | "datadog" | "webhook")}
                          className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                        >
                          <option value="webhook">Signed HTTPS Webhook</option>
                          <option value="splunk">Splunk HEC</option>
                          <option value="datadog">Datadog Logs API</option>
                        </select>
                        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={siemEnabled}
                            onChange={(e) => setSiemEnabled(e.target.checked)}
                          />
                          Enable Live SIEM Forwarding
                        </label>
                      </div>
                      <input
                        value={siemEndpoint}
                        onChange={(e) => setSiemEndpoint(e.target.value)}
                        placeholder="https://http-inputs-acme.splunkcloud.com/services/collector"
                        className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                      />
                      <input
                        type="password"
                        value={siemToken}
                        onChange={(e) => setSiemToken(e.target.value)}
                        placeholder={siemHasToken ? "Token saved (leave blank to keep existing)" : "HEC / Datadog API Key / HMAC Secret"}
                        className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                      />
                      <button
                        onClick={saveSiemConfig}
                        disabled={loading || profile.role === "agent"}
                        className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold text-xs"
                      >
                        Save SIEM Destination
                      </button>
                    </div>

                    <div className="pt-4 border-t border-slate-800 space-y-3">
                      <h4 className="text-sm font-bold text-white">Slack / Discord / Teams P1 &amp; SQL Paging</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <select
                          value={alertProvider}
                          onChange={(e) => setAlertProvider(e.target.value as "slack" | "discord" | "teams" | "webhook")}
                          className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                        >
                          <option value="slack">Slack Incoming Webhook</option>
                          <option value="teams">Microsoft Teams Webhook</option>
                          <option value="discord">Discord Webhook</option>
                          <option value="webhook">Generic HTTPS Webhook</option>
                        </select>
                        <input
                          value={alertChannelLabel}
                          onChange={(e) => setAlertChannelLabel(e.target.value)}
                          placeholder="#sec-ops or Slack Connect"
                          className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                        />
                      </div>
                      <input
                        value={alertWebhookUrl}
                        onChange={(e) => setAlertWebhookUrl(e.target.value)}
                        placeholder="https://hooks.slack.com/services/T00/B00/XXX"
                        className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                      />
                      <div className="flex flex-wrap gap-4 text-xs text-slate-300">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" checked={alertNotifyP1} onChange={(e) => setAlertNotifyP1(e.target.checked)} />
                          Page on P1 Blocks &amp; Break-Glass
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={alertNotifyApprovals}
                            onChange={(e) => setAlertNotifyApprovals(e.target.checked)}
                          />
                          Notify SQL Approvals (with direct /cloud link)
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" checked={alertEnabled} onChange={(e) => setAlertEnabled(e.target.checked)} />
                          Enabled
                        </label>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={saveAlertChannel}
                          disabled={loading || profile.role === "agent"}
                          className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-black font-bold text-xs"
                        >
                          Save Paging Channel
                        </button>
                        <button
                          onClick={sendTestAlertPage}
                          disabled={loading || profile.role === "agent"}
                          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white border border-slate-700 font-bold text-xs"
                        >
                          Send Test Page
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                    <h3 className="text-lg font-bold text-white">Chained Audit Incidents ({incidents.length})</h3>
                    {incidents.length === 0 ? (
                      <p className="text-xs text-slate-400">No incidents ingested yet.</p>
                    ) : (
                      <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
                        {incidents.map((inc) => (
                          <div key={inc.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1">
                            <div className="flex justify-between gap-2">
                              <span className="font-mono font-bold text-white">
                                {inc.seq ? `#${inc.seq} ` : ""}[{inc.product}] {inc.category}
                              </span>
                              <span className="text-amber-300 font-mono">{inc.severity}</span>
                            </div>
                            <div className="text-slate-300">{inc.summary}</div>
                            <div className="text-[11px] font-mono text-slate-500 flex flex-wrap gap-3">
                              {inc.actor_email && <span>actor: {inc.actor_email}</span>}
                              {inc.repo_name && <span>repo: {inc.repo_name}</span>}
                              {inc.hostname && <span>host: {inc.hostname}</span>}
                              {inc.cli_version && <span>v{inc.cli_version}</span>}
                              {inc.entry_hash && <span>sha256: {inc.entry_hash.slice(0, 12)}...</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="text-xs text-slate-500 flex flex-wrap gap-4 pt-2 border-t border-slate-800">
              <Link href="/portal" className="text-emerald-400 hover:underline">
                Already purchased an offline license key? Open License Lookup Portal →
              </Link>
              <Link href="/pricing" className="text-slate-400 hover:text-white">
                Compare Plans &amp; Enterprise SLA →
              </Link>
            </div>
          </div>
        )
      )}
    </div>
  );
}
