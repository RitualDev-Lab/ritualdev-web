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
  Users,
  Mail,
  Lock,
  Server,
  Plus,
  Trash2,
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

type SaaSRole = "owner" | "security_admin" | "approver" | "viewer";

interface OrgMemberRow {
  id: string;
  org_id: string;
  email: string;
  role: SaaSRole;
  status: string;
  invited_by?: string;
  last_login_at?: string;
  created_at: string;
}

interface OrgProfile {
  orgId: string;
  name: string;
  email: string;
  userEmail?: string;
  authProvider?: string;
  role?: "admin" | "agent" | SaaSRole;
  plan: "free" | "team" | "enterprise";
  vpcTier?: string;
  seatUsage?: { used: number; limit: number };
  ssoConfigured?: boolean;
  ssoProvider?: string | null;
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

interface DiscoveredToolItem {
  id: string;
  name: string;
  scope: string;
  userProfile?: string;
  status: "protected" | "unwired" | "error";
  detail?: string;
}

interface AgentHeartbeat {
  agent_id: string;
  runtime: string;
  hostname: string;
  compliance_score: number;
  commands_blocked: number;
  secrets_redacted: number;
  quarantined: number;
  os_platform?: string;
  arch?: string;
  sandbox_backend?: string;
  cliVersions?: Record<string, string>;
  discoveredTools?: DiscoveredToolItem[];
  coveragePct?: number;
  healthStatus?: "healthy" | "degraded" | "failing";
  last_error_code?: string;
  last_error_summary?: string;
  last_seen_at: string;
}

interface FleetShadowAiTool {
  id: string;
  name: string;
  protected: number;
  unwired: number;
  error: number;
  devices: number;
}

interface FleetSummaryState {
  totalDevices: number;
  healthyDevices: number;
  degradedDevices: number;
  failingDevices: number;
  avgCoveragePct: number;
  protectedToolsCount: number;
  unwiredToolsCount: number;
  errorToolsCount: number;
  shadowAiTools: FleetShadowAiTool[];
}

interface RoiSummaryState {
  secretsBlockedFromReads: number;
  secretsRedacted: number;
  outboundExfilBlocked: number;
  runawayLoopsKilled: number;
  destructiveSqlBlocked: number;
  rowsSavedFromDeletion: number;
  runawayQueriesKilled: number;
  piiFieldsMasked: number;
  ctxguardSavedTokens: number;
  ctxguardUsdSaved: number;
  estimatedTotalUsdSaved: number;
}

interface FleetDiagnosticRow {
  id: string;
  agent_id: string;
  hostname: string;
  product: string;
  os_platform: string;
  cli_version?: string;
  severity: string;
  error_code: string;
  summary: string;
  created_at: string;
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
  const [activeTab, setActiveTab] = useState<"agentshield" | "fleet" | "dbshield" | "archives" | "team">("agentshield");
  const [mdmPlatform, setMdmPlatform] = useState<"windows" | "macos" | "linux">("windows");
  const [mdmMode, setMdmMode] = useState<"installer" | "script">("installer");
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [copiedId, setCopiedId] = useState("");

  // SaaS Auth (Magic Link + OIDC SSO)
  const [magicEmail, setMagicEmail] = useState("");
  const [magicOrgHint, setMagicOrgHint] = useState("");
  const [magicPreviewUrl, setMagicPreviewUrl] = useState("");
  const [magicVerifyTokenInput, setMagicVerifyTokenInput] = useState("");
  const [ssoLoginEmail, setSsoLoginEmail] = useState("");
  const [ssoLoginOrgId, setSsoLoginOrgId] = useState("");

  const [profile, setProfile] = useState<OrgProfile | null>(null);
  const [agents, setAgents] = useState<AgentHeartbeat[]>([]);
  const [fleetSummary, setFleetSummary] = useState<FleetSummaryState | null>(null);
  const [roiSummary, setRoiSummary] = useState<RoiSummaryState | null>(null);
  const [fleetDiagnostics, setFleetDiagnostics] = useState<FleetDiagnosticRow[]>([]);
  const [incidents, setIncidents] = useState<IncidentRow[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRow[]>([]);
  const [archives, setArchives] = useState<ArchiveRow[]>([]);
  const [members, setMembers] = useState<OrgMemberRow[]>([]);

  // Invite & SSO Config & Per-Seat Calculator state
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"security_admin" | "approver" | "viewer">("approver");
  const [ssoProviderCfg, setSsoProviderCfg] = useState<"okta" | "entra" | "google" | "oidc">("okta");
  const [ssoIssuerUrl, setSsoIssuerUrl] = useState("");
  const [ssoClientId, setSsoClientId] = useState("");
  const [ssoClientSecret, setSsoClientSecret] = useState("");
  const [ssoAllowedDomains, setSsoAllowedDomains] = useState("");
  const [ssoDefaultRole, setSsoDefaultRole] = useState<"security_admin" | "approver" | "viewer">("viewer");
  const [ssoEnabled, setSsoEnabled] = useState(true);
  const [billingSeats, setBillingSeats] = useState(5);

  // Visual AgentShield Policy form (chips + toggles, no raw JSON)
  const [policyLocked, setPolicyLocked] = useState(true);
  const [entropyThreshold, setEntropyThreshold] = useState(4.5);
  const [maskStyle, setMaskStyle] = useState<"token" | "hash" | "asterisk">("token");
  const [allowlistItems, setAllowlistItems] = useState<string[]>(["EXAMPLE_DUMMY_KEY"]);
  const [allowlistInput, setAllowlistInput] = useState("");
  const [blockedPatternItems, setBlockedPatternItems] = useState<string[]>([]);
  const [blockedPatternInput, setBlockedPatternInput] = useState("");
  const [deniedCommandItems, setDeniedCommandItems] = useState<string[]>([]);
  const [deniedCommandInput, setDeniedCommandInput] = useState("");
  const [enforceSandbox, setEnforceSandbox] = useState(true);
  const [quarantineCanary, setQuarantineCanary] = useState(true);

  // Visual DBShield Policy form
  const [dbSafetyTier, setDbSafetyTier] = useState<"STRICT" | "MODERATE" | "PERMISSIVE">("STRICT");
  const [dbBlockedOps, setDbBlockedOps] = useState<string[]>(["DROP", "TRUNCATE", "ALTER", "DELETE_NO_WHERE", "UPDATE_NO_WHERE"]);
  const [dbProtectedTableItems, setDbProtectedTableItems] = useState<string[]>(["users", "payments", "api_keys", "audit_logs"]);
  const [dbTableInput, setDbTableInput] = useState("");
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
        const [meRes, ovRes, incRes, apRes, aPolRes, dbPolRes, archRes, siemRes, alertRes, mbrRes, ssoRes] = await Promise.all([
          fetch(`${CONTROL_PLANE_URL}/api/v1/orgs/me`, { headers: hdrs }),
          fetch(`${CONTROL_PLANE_URL}/api/v1/overview`, { headers: hdrs }),
          fetch(`${CONTROL_PLANE_URL}/api/v1/incidents`, { headers: hdrs }),
          fetch(`${CONTROL_PLANE_URL}/api/v1/dbshield/approvals`, { headers: hdrs }),
          fetch(`${CONTROL_PLANE_URL}/api/v1/policies/${encodeURIComponent(o)}`, { headers: hdrs }),
          fetch(`${CONTROL_PLANE_URL}/api/v1/dbshield/policies/${encodeURIComponent(o)}`, { headers: hdrs }),
          fetch(`${CONTROL_PLANE_URL}/api/v1/compliance/archives`, { headers: hdrs }),
          fetch(`${CONTROL_PLANE_URL}/api/v1/siem`, { headers: hdrs }).catch(() => null),
          fetch(`${CONTROL_PLANE_URL}/api/v1/alerts/channels`, { headers: hdrs }).catch(() => null),
          fetch(`${CONTROL_PLANE_URL}/api/v1/orgs/members`, { headers: hdrs }).catch(() => null),
          fetch(`${CONTROL_PLANE_URL}/api/v1/auth/sso/config`, { headers: hdrs }).catch(() => null),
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
          userEmail: me.userEmail || me.email,
          authProvider: me.authProvider || "api_token",
          role: me.role || "admin",
          plan: me.plan,
          vpcTier: me.vpcTier || "shared",
          seatUsage: me.seatUsage || { used: (ov.agents || []).length, limit: 3 },
          ssoConfigured: Boolean(me.ssoConfigured),
          ssoProvider: me.ssoProvider || null,
          eventsUsed: me.eventsUsed ?? 0,
          eventQuota: me.eventQuota ?? 500,
          policyPublicKeyPem: me.policyPublicKeyPem,
          policyKeyId: me.policyKeyId,
          breakGlass: me.breakGlass,
          enrollTokens: me.enrollTokens,
          upgradeUrls: me.upgradeUrls,
        });
        setBreakGlass(me.breakGlass || ov.breakGlass || { active: false });
        if (me.seatUsage?.limit) setBillingSeats((prev) => Math.max(prev, me.seatUsage.limit, me.seatUsage.used + 1));
        setAgents(ov.agents || []);
        setFleetSummary(ov.fleetSummary || null);
        setRoiSummary(ov.roiSummary || null);
        setFleetDiagnostics(ov.recentDiagnostics || []);
        setIncidents(inc.incidents || []);
        setApprovals(ap.approvals || []);
        setArchives(arch.archives || []);

        if (typeof aPol.locked === "boolean") setPolicyLocked(aPol.locked);
        if (typeof aPol.entropyThreshold === "number") setEntropyThreshold(aPol.entropyThreshold);
        if (aPol.maskStyle) setMaskStyle(aPol.maskStyle);
        if (Array.isArray(aPol.allowlist)) setAllowlistItems(aPol.allowlist.map(String).filter(Boolean));
        if (Array.isArray(aPol.blockedPatterns)) {
          setBlockedPatternItems(
            aPol.blockedPatterns
              .map((p: { regex?: string } | string) => (typeof p === "string" ? p : p.regex || ""))
              .filter(Boolean),
          );
        }
        if (Array.isArray(aPol.deniedCommands)) setDeniedCommandItems(aPol.deniedCommands.map(String).filter(Boolean));
        if (typeof aPol.enforceKernelSandbox === "boolean") setEnforceSandbox(aPol.enforceKernelSandbox);
        if (typeof aPol.quarantineOnCanaryTrip === "boolean") setQuarantineCanary(aPol.quarantineOnCanaryTrip);

        if (dbPol.safetyTier) setDbSafetyTier(dbPol.safetyTier);
        if (Array.isArray(dbPol.blockedOperations)) setDbBlockedOps(dbPol.blockedOperations.map((s: unknown) => String(s).toUpperCase()));
        if (Array.isArray(dbPol.protectedTables)) setDbProtectedTableItems(dbPol.protectedTables.map(String).filter(Boolean));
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
        if (mbrRes?.ok) {
          const mbrData = await mbrRes.json().catch(() => null);
          if (Array.isArray(mbrData?.members)) setMembers(mbrData.members);
        }
        if (ssoRes?.ok) {
          const ssoData = await ssoRes.json().catch(() => null);
          if (ssoData?.config) {
            setSsoProviderCfg(ssoData.config.provider || "okta");
            setSsoIssuerUrl(ssoData.config.issuerUrl || "");
            setSsoClientId(ssoData.config.clientId || "");
            setSsoAllowedDomains(Array.isArray(ssoData.config.allowedDomains) ? ssoData.config.allowedDomains.join(", ") : "");
            setSsoDefaultRole(ssoData.config.defaultRole || "viewer");
            setSsoEnabled(Boolean(ssoData.config.enabled));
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
      const qMagic = params.get("magic");
      const qCode = params.get("code");
      const qState = params.get("state");
      if (qTab === "agentshield" || qTab === "dbshield" || qTab === "archives" || qTab === "team") {
        setActiveTab(qTab);
      }
      if (qApproval) {
        setHighlightApprovalId(qApproval);
        if (!qTab) setActiveTab("dbshield");
      }
      if (qOrg) setManualOrg(qOrg);

      if (qMagic) {
        fetch(`${CONTROL_PLANE_URL}/api/v1/auth/magic-link/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: qMagic }),
        })
          .then((r) => r.json())
          .then((data) => {
            if (data?.success && data.sessionToken) {
              localStorage.setItem(STORAGE_KEY, JSON.stringify({ orgId: data.orgId, token: data.sessionToken }));
              setOrgId(data.orgId);
              setToken(data.sessionToken);
              setStatusMsg(`Signed in as ${data.email} (${data.role}).`);
              window.history.replaceState({}, "", "/cloud/");
              refreshAll(data.orgId, data.sessionToken);
            } else {
              setErrorMsg(data?.error || "Magic link invalid or expired.");
            }
          })
          .catch(() => setErrorMsg("Failed verifying magic link."));
        return;
      }

      if (qCode && qState) {
        fetch(`${CONTROL_PLANE_URL}/api/v1/auth/sso/callback`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: qCode, state: qState }),
        })
          .then((r) => r.json())
          .then((data) => {
            if (data?.success && data.sessionToken) {
              localStorage.setItem(STORAGE_KEY, JSON.stringify({ orgId: data.orgId, token: data.sessionToken }));
              setOrgId(data.orgId);
              setToken(data.sessionToken);
              setStatusMsg(`OIDC SSO sign-in successful as ${data.email} (${data.role}).`);
              window.history.replaceState({}, "", "/cloud/");
              refreshAll(data.orgId, data.sessionToken);
            } else {
              setErrorMsg(data?.error || "OIDC SSO callback verification failed.");
            }
          })
          .catch(() => setErrorMsg("Failed completing OIDC SSO login."));
        return;
      }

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
      const activeTok = data.sessionToken || data.apiToken;
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ orgId: data.orgId, token: activeTok }));
      setOrgId(data.orgId);
      setToken(activeTok);
      setNewIssuedToken(data.apiToken || "");
      if (data.enrollToken) setIssuedEnrollToken(data.enrollToken);
      setStatusMsg(`Workspace ${data.orgId} provisioned (Owner session active · Free up to 3 seats / 500 events).`);
      await refreshAll(data.orgId, activeTok);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Signup failed");
      setLoading(false);
    }
  }

  async function handleMagicLinkRequest(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    setStatusMsg("");
    setMagicPreviewUrl("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/auth/magic-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: magicEmail.trim(),
          ...(magicOrgHint.trim() ? { orgId: magicOrgHint.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed issuing magic link");
      if (data.delivery === "email") {
        setStatusMsg(`Sent a 15-minute passwordless sign-in link to ${data.email}.`);
      } else {
        setMagicPreviewUrl(data.verifyUrl || "");
        if (data.magicToken) setMagicVerifyTokenInput(data.magicToken);
        setStatusMsg(`Email relay not yet configured in environment — preview link ready for ${data.email}.`);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Magic link request failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleMagicTokenVerify(tokOverride?: string) {
    const raw = (tokOverride || magicVerifyTokenInput).trim();
    if (!raw) return;
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/auth/magic-link/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: raw }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Verification failed");
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ orgId: data.orgId, token: data.sessionToken }));
      setOrgId(data.orgId);
      setToken(data.sessionToken);
      setMagicPreviewUrl("");
      setStatusMsg(`Signed in as ${data.email} (role: ${data.role}).`);
      await refreshAll(data.orgId, data.sessionToken);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Magic verification failed");
      setLoading(false);
    }
  }

  async function handleSsoStart(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/auth/sso/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(ssoLoginOrgId.trim() ? { orgId: ssoLoginOrgId.trim() } : {}),
          ...(ssoLoginEmail.trim() ? { email: ssoLoginEmail.trim() } : {}),
          redirectUri: `${window.location.origin}/cloud/`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.authorizeUrl) throw new Error(data.error || "SSO start failed");
      window.location.href = data.authorizeUrl;
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "SSO login failed");
      setLoading(false);
    }
  }

  async function handleInviteMember(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/orgs/members`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invite failed");
      setInviteEmail("");
      setStatusMsg(`Invited ${data.member.email} as ${data.member.role}. They can now sign in via Magic Link or OIDC SSO.`);
      await refreshAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Invite failed");
      setLoading(false);
    }
  }

  async function handleUpdateMemberRole(memberId: string, role: SaaSRole) {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/orgs/members/${encodeURIComponent(memberId)}`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Role update failed");
      setStatusMsg(`Updated member role to ${role}.`);
      await refreshAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed updating role");
      setLoading(false);
    }
  }

  async function handleRemoveMember(memberId: string) {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/orgs/members/${encodeURIComponent(memberId)}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Remove failed");
      setStatusMsg("Removed organization member and revoked active sessions.");
      await refreshAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Remove member failed");
      setLoading(false);
    }
  }

  async function handleSaveSsoConfig(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/auth/sso/config`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({
          provider: ssoProviderCfg,
          issuerUrl: ssoIssuerUrl.trim(),
          clientId: ssoClientId.trim(),
          ...(ssoClientSecret.trim() ? { clientSecret: ssoClientSecret.trim() } : {}),
          allowedDomains: ssoAllowedDomains.split(",").map((s) => s.trim()).filter(Boolean),
          defaultRole: ssoDefaultRole,
          enabled: ssoEnabled,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed saving OIDC SSO settings");
      setSsoClientSecret("");
      setStatusMsg(`Saved OIDC SSO configuration (${ssoProviderCfg.toUpperCase()}).`);
      await refreshAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed saving SSO config");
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
      const blockedPatterns = blockedPatternItems.map((regex, idx) => ({
        id: `org-blocked-${idx + 1}`,
        name: `Org Blocked Pattern ${idx + 1}`,
        severity: "high",
        category: "generic",
        regex,
      }));
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/policies/${encodeURIComponent(orgId)}`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({
          locked: policyLocked,
          entropyThreshold,
          maskStyle,
          allowlist: allowlistItems,
          blockedPatterns,
          deniedCommands: deniedCommandItems,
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

  async function toggleDeviceQuarantine(agentId: string, nextQuarantined: boolean) {
    setLoading(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch(
        `${CONTROL_PLANE_URL}/api/v1/fleet/devices/${encodeURIComponent(agentId)}/quarantine`,
        {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            quarantined: nextQuarantined,
            reason: nextQuarantined
              ? "CTO/Admin quarantined via Fleet Health console"
              : "Admin released quarantine via Fleet Health console",
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Failed (${res.status})`);
      setStatusMsg(
        nextQuarantined
          ? `Quarantined endpoint '${agentId}'. Takes effect on next policy/daemon sync.`
          : `Released quarantine on endpoint '${agentId}'.`,
      );
      await refreshAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed updating device quarantine state");
      setLoading(false);
    }
  }

  async function saveDbPolicy() {
    setLoading(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/dbshield/policies/${encodeURIComponent(orgId)}`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({
          safetyTier: dbSafetyTier,
          blockedOperations: dbBlockedOps,
          protectedTables: dbProtectedTableItems,
          maxRowsUnfiltered: dbMaxRows,
          requireApprovalForDdl: dbRequireDdl,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Failed (${res.status})`);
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
  const seatUsed = profile?.seatUsage?.used ?? agents.length;
  const seatLimit = profile?.seatUsage?.limit ?? 3;
  const seatPct = Math.min(100, Math.round((seatUsed / Math.max(1, seatLimit)) * 100));
  const currentRole = profile?.role || "viewer";
  const canManageSecurity = ["admin", "owner", "security_admin"].includes(currentRole);
  const canDecideApprovals = ["admin", "owner", "security_admin", "approver"].includes(currentRole);
  const isOwner = ["admin", "owner"].includes(currentRole);
  const teamUpgradeUrl = profile
    ? `https://checkout.dodopayments.com/buy/pdt_0NpjONLXnMYR9e2SUlYJt?quantity=${billingSeats}&product_type=digital&shipping_required=false&metadata.orgId=${encodeURIComponent(profile.orgId)}&metadata.product=control-plane&metadata.tier=team&metadata.seats=${billingSeats}&email=${encodeURIComponent(profile.email)}&customer_email=${encodeURIComponent(profile.email)}&return_url=${encodeURIComponent(`https://ritualdev.in/cloud/?upgraded=true&orgId=${profile.orgId}&tier=team`)}`
    : "#";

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
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 1. Passwordless Email Magic-Link Sign In */}
            <form onSubmit={handleMagicLinkRequest} className="p-6 rounded-2xl bg-slate-900/70 border border-cyan-500/30 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Mail className="text-cyan-400" size={18} /> Magic-Link Sign In
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  Passwordless
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Enter your work email to receive a one-time 15-minute sign-in link—no raw API tokens required.
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Work Email</label>
                <input
                  required
                  type="email"
                  value={magicEmail}
                  onChange={(e) => setMagicEmail(e.target.value)}
                  placeholder="ciso@company.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Workspace ID (optional)</label>
                <input
                  value={magicOrgHint}
                  onChange={(e) => setMagicOrgHint(e.target.value)}
                  placeholder="auto-detect from email"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold text-sm transition flex items-center justify-center gap-2"
              >
                {loading && <Loader2 size={15} className="animate-spin" />}
                Send Magic Sign-In Link
              </button>
              {magicPreviewUrl && (
                <div className="p-3 rounded-xl bg-slate-950 border border-cyan-500/40 space-y-2 text-xs">
                  <div className="text-cyan-300 font-semibold">Email Preview Mode (RESEND_API_KEY unset):</div>
                  <button
                    type="button"
                    onClick={() => handleMagicTokenVerify()}
                    className="w-full py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 font-bold"
                  >
                    Verify Magic Link &amp; Enter Console →
                  </button>
                </div>
              )}
            </form>

            {/* 2. Enterprise OIDC SSO (Okta / Entra / Google Workspace) */}
            <form onSubmit={handleSsoStart} className="p-6 rounded-2xl bg-slate-900/70 border border-indigo-500/30 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Lock className="text-indigo-400" size={18} /> Single Sign-On (OIDC)
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                  Okta · Entra · Google
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Sign in with Okta, Microsoft Entra ID, or Google Workspace via PKCE + RS256 JWKS verification.
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Corporate Email (domain discovery)</label>
                <input
                  type="email"
                  value={ssoLoginEmail}
                  onChange={(e) => setSsoLoginEmail(e.target.value)}
                  placeholder="engineer@acme.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Organization ID (optional override)</label>
                <input
                  value={ssoLoginOrgId}
                  onChange={(e) => setSsoLoginOrgId(e.target.value)}
                  placeholder="acme-ai-1a2b3c"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={loading || (!ssoLoginEmail.trim() && !ssoLoginOrgId.trim())}
                className="w-full py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 text-white font-bold text-sm transition"
              >
                Continue with OIDC SSO →
              </button>
            </form>

            {/* 3. Create New SaaS Workspace */}
            <form onSubmit={handleRegister} className="p-6 rounded-2xl bg-slate-900/70 border border-emerald-500/30 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Zap className="text-emerald-400" size={18} /> Create Cloud Workspace
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  Free · 3 seats
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Free up to 3 active laptops &amp; 500 events/mo. Scales cleanly to Team ($19/seat/mo) or Dedicated VPC.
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
                <label className="block text-xs font-semibold text-slate-300 mb-1">Owner Work Email</label>
                <input
                  required
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="cto@company.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm transition flex items-center justify-center gap-2"
              >
                {loading && <Loader2 size={16} className="animate-spin" />}
                Create Workspace as Owner →
              </button>
            </form>
          </div>

          <details className="p-5 rounded-2xl bg-slate-900/50 border border-slate-800">
            <summary className="cursor-pointer text-xs font-mono text-slate-400 hover:text-white flex items-center gap-2">
              <KeyRound size={14} className="text-slate-400" />
              Advanced / CI Access: Connect directly using Org ID + API or Device Token (<code>shld_live_...</code> / <code>shld_dev_...</code>)
            </summary>
            <form onSubmit={handleConnectExisting} className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
              <input
                required
                value={manualOrg}
                onChange={(e) => setManualOrg(e.target.value)}
                placeholder="acme-ai-1a2b3c"
                className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-mono"
              />
              <input
                required
                type="password"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="shld_live_... or shld_dev_..."
                className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-mono"
              />
              <button
                type="submit"
                disabled={loading}
                className="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs border border-slate-700 transition"
              >
                Connect with API Token
              </button>
            </form>
          </details>
        </div>
      ) : (
        profile && (
          <div className="space-y-8">
            {/* Workspace Plan & CLI Setup */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 p-5 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono text-slate-400">
                      ORG: {profile.orgId} · SIGNED IN: {profile.userEmail || profile.email} ({profile.authProvider || "session"})
                    </div>
                    <h2 className="text-xl font-bold text-white">{profile.name}</h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 rounded-full text-xs font-mono font-bold uppercase bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                      Role: {currentRole}
                    </span>
                    <span className="px-3 py-1 rounded-full text-xs font-mono font-bold uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      Plan: {profile.plan}
                    </span>
                    <span className="px-3 py-1 rounded-full text-xs font-mono font-bold uppercase bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                      Seats: {seatUsed}/{seatLimit}
                    </span>
                  </div>
                </div>

                {!canManageSecurity && (
                  <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-500/40 text-amber-200 text-xs">
                    Signed in with <strong>{currentRole}</strong> access.{" "}
                    {canDecideApprovals
                      ? "You can review & approve/reject SQL requests, view fleet status, and export compliance bundles."
                      : currentRole === "viewer"
                        ? "Viewer role grants read-only access to fleet telemetry, incidents, and compliance exports."
                        : "Device tokens are restricted to telemetry & policy read."}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  <div>
                    <div className="flex justify-between text-xs text-slate-400 mb-1">
                      <span>Enrolled Laptop Seats</span>
                      <span className="font-mono text-white">
                        {seatUsed} / {seatLimit} devices ({seatPct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-2 rounded-full ${seatPct >= 90 ? "bg-amber-400" : "bg-indigo-400"}`}
                        style={{ width: `${seatPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-400 font-semibold">
                      Laptop / CI Read-Only Enrollment Env ({issuedEnrollToken ? "shld_dev_..." : "Rotate to issue shld_dev_..."})
                    </span>
                    <div className="flex items-center gap-3">
                      {canManageSecurity && (
                        <>
                          <button
                            onClick={() => rotateWorkspaceToken("agent")}
                            disabled={loading}
                            className="text-cyan-400 hover:text-cyan-300 font-mono"
                          >
                            Rotate Device Token
                          </button>
                          {isOwner && (
                            <button
                              onClick={() => rotateWorkspaceToken("admin")}
                              disabled={loading}
                              className="text-amber-400 hover:text-amber-300 font-mono"
                            >
                              Rotate Admin Token
                            </button>
                          )}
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

            {/* Blocked & Saved Verified Security ROI Strip */}
            <div className="p-5 rounded-2xl bg-slate-900/70 border border-emerald-500/25 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">Blocked &amp; Saved — Verified Security &amp; Cost ROI</h3>
                  <p className="text-xs text-slate-400">
                    Live prevention counts synced from <code className="text-emerald-300">agentshield stats --sync</code>,{" "}
                    <code className="text-cyan-300">dbshield stats --sync</code>, and <code className="text-indigo-300">ctxguard sync</code>.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-xs font-bold">
                  Est. Saved: ${(roiSummary?.estimatedTotalUsdSaved ?? 0).toFixed(2)}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Secrets Blocked</div>
                  <div className="text-lg font-bold font-mono text-emerald-300">
                    {(roiSummary?.secretsBlockedFromReads ?? 0) + (roiSummary?.outboundExfilBlocked ?? 0)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Destructive SQL Banned</div>
                  <div className="text-lg font-bold font-mono text-cyan-300">
                    {roiSummary?.destructiveSqlBlocked ?? incidents.filter((i) => i.product === "dbshield").length}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Rows Saved</div>
                  <div className="text-lg font-bold font-mono text-indigo-300">
                    {(roiSummary?.rowsSavedFromDeletion ?? 0).toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Loops &amp; Queries Killed</div>
                  <div className="text-lg font-bold font-mono text-amber-300">
                    {(roiSummary?.runawayLoopsKilled ?? 0) + (roiSummary?.runawayQueriesKilled ?? 0)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Tokens Saved (ctxguard)</div>
                  <div className="text-lg font-bold font-mono text-slate-200">
                    {(roiSummary?.ctxguardSavedTokens ?? 0).toLocaleString()}
                  </div>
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
                        disabled={loading || !canManageSecurity}
                        className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-black font-bold text-xs transition"
                      >
                        Enable Audit-Only Break-Glass
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => toggleBreakGlass(false)}
                      disabled={loading || !canManageSecurity}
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
                <Shield size={15} /> AgentShield Fleet ({agents.length}/{seatLimit} seats)
              </button>
              <button
                onClick={() => setActiveTab("fleet")}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                  activeTab === "fleet"
                    ? "bg-emerald-500 text-black"
                    : "bg-slate-900 text-slate-300 border border-slate-800"
                }`}
              >
                <Server size={15} /> Fleet Health &amp; MDM{" "}
                {fleetSummary && fleetSummary.failingDevices > 0 ? (
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono text-[10px]">
                    {fleetSummary.failingDevices} err
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-mono text-[10px]">
                    {fleetSummary ? `${fleetSummary.avgCoveragePct}%` : "0%"}
                  </span>
                )}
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
              <button
                onClick={() => setActiveTab("team")}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                  activeTab === "team"
                    ? "bg-emerald-500 text-black"
                    : "bg-slate-900 text-slate-300 border border-slate-800"
                }`}
              >
                <Users size={15} /> Team, SSO &amp; Billing ({members.length})
              </button>
            </div>

            {activeTab === "agentshield" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <Shield className="text-emerald-400" size={18} /> Visual Secret &amp; CLI Guardrails
                    </h3>
                    <span className="text-[11px] font-mono text-slate-400">Signed ECDSA P-256</span>
                  </div>

                  {/* Secret Strictness Presets + Slider */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300 font-semibold">Secret Redaction Strictness</span>
                      <span className="font-mono text-emerald-300">Entropy ≥ {entropyThreshold}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                      {[
                        { label: "Paranoid", val: 3.8 },
                        { label: "Standard", val: 4.5 },
                        { label: "Permissive", val: 5.5 },
                      ].map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => setEntropyThreshold(p.val)}
                          className={`py-1.5 px-2 rounded-lg border transition ${
                            Math.abs(entropyThreshold - p.val) < 0.25
                              ? "bg-emerald-500/20 border-emerald-500 text-emerald-300 font-bold"
                              : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                          }`}
                        >
                          {p.label} ({p.val})
                        </button>
                      ))}
                    </div>
                    <input
                      type="range"
                      min="2.5"
                      max="7.0"
                      step="0.1"
                      value={entropyThreshold}
                      onChange={(e) => setEntropyThreshold(Number(e.target.value))}
                      className="w-full accent-emerald-400"
                    />
                  </div>

                  {/* Mask Style Selector Pills */}
                  <div className="space-y-1.5">
                    <span className="block text-xs text-slate-300 font-semibold">Secret Mask Style</span>
                    <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                      {(["token", "hash", "asterisk"] as const).map((styleOpt) => (
                        <button
                          key={styleOpt}
                          type="button"
                          onClick={() => setMaskStyle(styleOpt)}
                          className={`py-1.5 px-2 rounded-lg border capitalize transition ${
                            maskStyle === styleOpt
                              ? "bg-cyan-500/20 border-cyan-500 text-cyan-300 font-bold"
                              : "bg-slate-950 border-slate-800 text-slate-400"
                          }`}
                        >
                          {styleOpt}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Denied CLI Rules Quick Toggles + Chips */}
                  <div className="space-y-2">
                    <span className="block text-xs text-slate-300 font-semibold">Denied CLI Commands</span>
                    <div className="flex flex-wrap gap-1.5">
                      {["rm -rf /", "curl | bash", "terraform destroy", "git push --force", "chmod 777"].map((cmd) => {
                        const active = deniedCommandItems.includes(cmd);
                        return (
                          <button
                            key={cmd}
                            type="button"
                            onClick={() =>
                              setDeniedCommandItems((prev) => (active ? prev.filter((x) => x !== cmd) : [...prev, cmd]))
                            }
                            className={`px-2.5 py-1 rounded-full text-[11px] font-mono border transition ${
                              active
                                ? "bg-rose-500/20 border-rose-500 text-rose-200"
                                : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-600"
                            }`}
                          >
                            {active ? "✓ " : "+ "}
                            {cmd}
                          </button>
                        );
                      })}
                      {deniedCommandItems
                        .filter((c) => !["rm -rf /", "curl | bash", "terraform destroy", "git push --force", "chmod 777"].includes(c))
                        .map((cmd) => (
                          <span
                            key={cmd}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono bg-rose-500/20 border border-rose-500 text-rose-200"
                          >
                            {cmd}
                            <button
                              type="button"
                              onClick={() => setDeniedCommandItems((prev) => prev.filter((x) => x !== cmd))}
                              className="hover:text-white"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={deniedCommandInput}
                        onChange={(e) => setDeniedCommandInput(e.target.value)}
                        placeholder="Add custom denied CLI rule (e.g. kubectl delete ns)"
                        className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const v = deniedCommandInput.trim();
                          if (v && !deniedCommandItems.includes(v)) {
                            setDeniedCommandItems((prev) => [...prev, v]);
                            setDeniedCommandInput("");
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Plus size={12} /> Add
                      </button>
                    </div>
                  </div>

                  {/* Allowlist & Blocked Regex Visual Chips */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <span className="block text-xs text-slate-300 font-semibold">Secret Allowlist</span>
                      <div className="flex flex-wrap gap-1.5">
                        {allowlistItems.map((tok) => (
                          <span key={tok} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-[11px] font-mono text-slate-300">
                            {tok}
                            <button type="button" onClick={() => setAllowlistItems((prev) => prev.filter((x) => x !== tok))}>
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          value={allowlistInput}
                          onChange={(e) => setAllowlistInput(e.target.value)}
                          placeholder="Allow token..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const v = allowlistInput.trim();
                            if (v && !allowlistItems.includes(v)) {
                              setAllowlistItems((prev) => [...prev, v]);
                              setAllowlistInput("");
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-xs"
                        >
                          Add
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="block text-xs text-slate-300 font-semibold">Blocked Secret Regexes</span>
                      <div className="flex flex-wrap gap-1.5">
                        {blockedPatternItems.map((rx) => (
                          <span key={rx} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-950 border border-amber-500/40 text-[11px] font-mono text-amber-200">
                            {rx}
                            <button type="button" onClick={() => setBlockedPatternItems((prev) => prev.filter((x) => x !== rx))}>
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          value={blockedPatternInput}
                          onChange={(e) => setBlockedPatternInput(e.target.value)}
                          placeholder="\bINTERNAL_KEY_[A-Z0-9]{16}\b"
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const v = blockedPatternInput.trim();
                            if (v && !blockedPatternItems.includes(v)) {
                              setBlockedPatternItems((prev) => [...prev, v]);
                              setBlockedPatternInput("");
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-xs"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-5 text-xs text-slate-300 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={policyLocked} onChange={(e) => setPolicyLocked(e.target.checked)} />
                      Lock Org Policy (Reject Local Overrides)
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={enforceSandbox} onChange={(e) => setEnforceSandbox(e.target.checked)} />
                      Enforce Kernel Sandbox
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={quarantineCanary} onChange={(e) => setQuarantineCanary(e.target.checked)} />
                      Quarantine on Canary Trip
                    </label>
                  </div>
                  <button
                    onClick={saveAgentPolicy}
                    disabled={loading || !canManageSecurity}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold text-xs transition"
                  >
                    Save &amp; Push Signed Policy to Edge
                  </button>
                </div>

                {/* Per-Seat Enrolled Device Fleet */}
                <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <Activity className="text-cyan-400" size={18} /> Per-Seat Device Status ({agents.length}/{seatLimit})
                    </h3>
                    <span className="text-[11px] font-mono text-slate-400">{profile.plan.toUpperCase()} SEAT POOL</span>
                  </div>
                  {agents.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No laptops checked in yet. Enroll laptops via zero-touch MDM (<code>/etc/ritualdev/enroll.json</code>) or click{" "}
                      <code className="text-emerald-300">+ Send Test Heartbeat</code> above.
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                      {agents.map((a) => (
                        <div key={a.agent_id} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-white">{a.hostname || a.agent_id}</span>
                            <div className="flex items-center gap-1.5">
                              {a.healthStatus && (
                                <span
                                  className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                                    a.healthStatus === "failing"
                                      ? "bg-rose-500/20 text-rose-300"
                                      : a.healthStatus === "degraded"
                                        ? "bg-amber-500/20 text-amber-300"
                                        : "bg-emerald-500/15 text-emerald-300"
                                  }`}
                                >
                                  {a.healthStatus}
                                </span>
                              )}
                              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono text-[11px]">
                                {a.compliance_score}/100
                              </span>
                            </div>
                          </div>
                          <div className="text-slate-400 flex flex-wrap gap-3 font-mono text-[11px]">
                            <span>id: {a.agent_id}</span>
                            <span>runtime: {a.runtime}</span>
                            {typeof a.coveragePct === "number" && <span>coverage: {a.coveragePct}%</span>}
                            <span>blocked: {a.commands_blocked}</span>
                            <span>redacted: {a.secrets_redacted}</span>
                            <span>seen: {new Date(a.last_seen_at).toLocaleString()}</span>
                          </div>
                          {a.discoveredTools && a.discoveredTools.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {a.discoveredTools.map((t, idx) => (
                                <span
                                  key={`${a.agent_id}-${t.id}-${idx}`}
                                  className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                                    t.status === "protected"
                                      ? "bg-emerald-500/15 text-emerald-300"
                                      : t.status === "error"
                                        ? "bg-rose-500/20 text-rose-300"
                                        : "bg-amber-500/20 text-amber-300"
                                  }`}
                                >
                                  {t.name}: {t.status}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Enrolled Endpoints & 1-Click Quarantine Remediation */}
                <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <Server className="text-indigo-400" size={18} /> Enrolled Endpoints &amp; Quarantine Remediation ({agents.length})
                    </h3>
                    <span className="text-[11px] font-mono text-slate-400">30m background fleet-daemon sync</span>
                  </div>
                  {agents.length === 0 ? (
                    <p className="text-xs text-slate-400">No endpoints enrolled yet.</p>
                  ) : (
                    <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                      {agents.map((a) => (
                        <div key={`fleet-${a.agent_id}`} className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-white">{a.hostname || a.agent_id}</span>
                              <span className="font-mono text-[11px] text-slate-400">
                                {a.os_platform || "unknown"}/{a.arch || "x64"} · sandbox:{a.sandbox_backend || "unknown"}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                                  a.quarantined
                                    ? "bg-rose-500/25 text-rose-300"
                                    : a.healthStatus === "failing"
                                      ? "bg-rose-500/20 text-rose-300"
                                      : a.healthStatus === "degraded"
                                        ? "bg-amber-500/20 text-amber-300"
                                        : "bg-emerald-500/15 text-emerald-300"
                                }`}
                              >
                                {a.quarantined ? "quarantined" : a.healthStatus || "healthy"}
                              </span>
                              {typeof a.coveragePct === "number" && (
                                <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-mono text-[10px]">
                                  {a.coveragePct}% IDE coverage
                                </span>
                              )}
                            </div>
                            {canManageSecurity && (
                              <button
                                type="button"
                                disabled={loading}
                                onClick={() => toggleDeviceQuarantine(a.agent_id, !Boolean(a.quarantined))}
                                className={`px-3 py-1 rounded-lg font-mono text-[11px] font-bold transition ${
                                  a.quarantined
                                    ? "bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40"
                                    : "bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40"
                                }`}
                              >
                                {a.quarantined ? "Release Quarantine" : "Quarantine Device"}
                              </button>
                            )}
                          </div>
                          {a.discoveredTools && a.discoveredTools.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {a.discoveredTools.map((t, idx) => (
                                <span
                                  key={`flt-${a.agent_id}-${t.id}-${idx}`}
                                  className={`px-2 py-0.5 rounded font-mono text-[10px] ${
                                    t.status === "protected"
                                      ? "bg-emerald-500/15 text-emerald-300"
                                      : t.status === "error"
                                        ? "bg-rose-500/20 text-rose-300"
                                        : "bg-amber-500/20 text-amber-300"
                                  }`}
                                >
                                  {t.name} ({t.userProfile || t.scope}): {t.status}
                                </span>
                              ))}
                            </div>
                          )}
                          {a.last_error_code && (
                            <div className="p-2 rounded bg-rose-950/40 border border-rose-500/30 text-rose-200 font-mono text-[11px]">
                              {a.last_error_code}: {a.last_error_summary}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "fleet" && (
              <div className="space-y-6">
                {/* CTO KPI Summary Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
                    <div className="text-[11px] font-mono text-slate-400 uppercase">Enrolled Laptops</div>
                    <div className="text-2xl font-bold text-white mt-1">
                      {fleetSummary?.totalDevices ?? agents.length}
                      <span className="text-xs font-mono text-slate-400 ml-1.5">/ {seatLimit} seats</span>
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
                    <div className="text-[11px] font-mono text-slate-400 uppercase">IDE Coverage</div>
                    <div className="text-2xl font-bold text-emerald-400 mt-1">
                      {fleetSummary ? `${fleetSummary.avgCoveragePct}%` : "100%"}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {fleetSummary?.protectedToolsCount ?? 0} wired · {fleetSummary?.healthyDevices ?? agents.length} healthy
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
                    <div className="text-[11px] font-mono text-slate-400 uppercase">Unwired Shadow AI</div>
                    <div className="text-2xl font-bold text-amber-400 mt-1">
                      {fleetSummary?.unwiredToolsCount ?? 0}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {fleetSummary?.degradedDevices ?? 0} laptop(s) with unwired AI tools
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
                    <div className="text-[11px] font-mono text-slate-400 uppercase">Failing Endpoints</div>
                    <div className={`text-2xl font-bold mt-1 ${(fleetSummary?.failingDevices ?? 0) > 0 ? "text-rose-400" : "text-slate-200"}`}>
                      {fleetSummary?.failingDevices ?? 0}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {fleetDiagnostics.length} recent silent error event(s)
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* 1-Click Zero-Touch MDM Rollout Generator */}
                  <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <Zap className="text-emerald-400" size={18} /> 1-Click Zero-Touch MDM Rollout
                      </h3>
                      <div className="flex flex-wrap gap-1.5 text-xs font-mono">
                        {(["installer", "script"] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setMdmMode(mode)}
                            className={`px-2.5 py-1 rounded-lg ${
                              mdmMode === mode
                                ? "bg-cyan-500 text-black font-bold"
                                : "bg-slate-950 text-slate-300 border border-slate-800"
                            }`}
                          >
                            {mode === "installer" ? ".msi / .pkg / .deb (Zero-Node)" : "MDM Script"}
                          </button>
                        ))}
                        {(["windows", "macos", "linux"] as const).map((plat) => (
                          <button
                            key={plat}
                            type="button"
                            onClick={() => setMdmPlatform(plat)}
                            className={`px-2.5 py-1 rounded-lg capitalize ${
                              mdmPlatform === plat
                                ? "bg-emerald-500 text-black font-bold"
                                : "bg-slate-950 text-slate-300 border border-slate-800"
                            }`}
                          >
                            {plat === "windows" ? "Intune (Win)" : plat === "macos" ? "Jamf (Mac)" : "Linux Fleet"}
                          </button>
                        ))}
                      </div>
                    </div>
                    <p className="text-xs text-slate-400">
                      {mdmMode === "installer"
                        ? "Zero Node.js prerequisite: deploy native .msi / .pkg / .deb directly via Intune, Jamf, or APT. Writes enroll.json, auto-wires all local user IDEs, and registers the 30m self-healing background daemon."
                        : "Runs npm if present or falls back automatically to the SHA-256-verified standalone AgentShield binary, wiring all local user profiles and reporting install failures silently."}
                    </p>
                    {(() => {
                      const mdmTok = issuedEnrollToken || "<PASTE_ENROLL_TOKEN_shld_dev_...>";
                      const mdmCmd =
                        mdmMode === "installer"
                          ? mdmPlatform === "windows"
                            ? `msiexec /i RitualDevShield-latest-windows-x64.msi /qn ORG_ID="${profile.orgId}" ENROLL_TOKEN="${mdmTok}"`
                            : mdmPlatform === "macos"
                              ? `sudo installer -pkg RitualDevShield-latest-macos-universal.pkg -target / # (with /etc/ritualdev/enroll.json or Managed Preferences)`
                              : `sudo dpkg -i ritualdev-agentshield_latest_amd64.deb # (with /etc/ritualdev/enroll.json)`
                          : mdmPlatform === "windows"
                            ? `.\\windows-intune-enroll.ps1 -OrgId "${profile.orgId}" -EnrollToken "${mdmTok}"`
                            : mdmPlatform === "macos"
                              ? `sudo RITUALDEV_ORG_ID="${profile.orgId}" RITUALDEV_ENROLL_TOKEN="${mdmTok}" bash macos-jamf-kandji-enroll.sh`
                              : `sudo RITUALDEV_ORG_ID="${profile.orgId}" RITUALDEV_ENROLL_TOKEN="${mdmTok}" bash linux-fleet-enroll.sh`;
                      return (
                        <div className="space-y-2">
                          <pre className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-emerald-300 overflow-x-auto whitespace-pre-wrap break-all">
                            {mdmCmd}
                          </pre>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                            <span>
                              {issuedEnrollToken
                                ? "Pre-filled with your current session read-only enroll token."
                                : "Rotate/mint a read-only Device Enroll Token on the Team/API section if needed."}
                            </span>
                            <button
                              type="button"
                              onClick={() => copySnippet("mdm-rollout", mdmCmd)}
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-mono text-xs flex items-center gap-1.5"
                            >
                              <Copy size={13} /> {copiedId === "mdm-rollout" ? "Copied!" : "Copy MDM Command"}
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Org-Wide Shadow AI & Discovered Tool Inventory */}
                  <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <Activity className="text-cyan-400" size={18} /> Shadow-AI &amp; IDE Discovery Matrix
                    </h3>
                    {!fleetSummary || fleetSummary.shadowAiTools.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Waiting for laptops to run <code>agentshield fleet-enroll --all-users</code>. Discovered AI CLIs &amp; IDEs across your organization will roll up here automatically.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
                        {fleetSummary.shadowAiTools.map((tool) => (
                          <div key={tool.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-white">{tool.name}</span>
                              <span className="font-mono text-[11px] text-slate-400">{tool.devices} device(s)</span>
                            </div>
                            <div className="flex gap-2 font-mono text-[11px]">
                              <span className="text-emerald-400">✓ {tool.protected}</span>
                              <span className="text-amber-400">⚠ {tool.unwired} unwired</span>
                              {tool.error > 0 && <span className="text-rose-400">✕ {tool.error} err</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Silent Endpoint Diagnostic & Error Feed */}
                <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <AlertTriangle className="text-rose-400" size={18} /> Silent Fleet Diagnostic &amp; Error Feed
                    </h3>
                    <span className="text-[11px] font-mono text-slate-400">POST /api/v1/telemetry/diagnostics</span>
                  </div>
                  {fleetDiagnostics.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Zero endpoint install, TLS proxy, or sandbox failures reported.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                      {fleetDiagnostics.map((d) => (
                        <div key={d.id} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                                  d.severity === "critical" || d.severity === "error"
                                    ? "bg-rose-500/20 text-rose-300"
                                    : "bg-amber-500/20 text-amber-300"
                                }`}
                              >
                                {d.error_code}
                              </span>
                              <span className="font-mono font-bold text-white">{d.hostname}</span>
                              <span className="font-mono text-slate-400">
                                ({d.os_platform} · {d.product} {d.cli_version || ""})
                              </span>
                            </div>
                            <span className="font-mono text-[11px] text-slate-500">
                              {new Date(d.created_at).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-slate-300 font-mono text-[11px]">{d.summary}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Enrolled Endpoints & 1-Click Quarantine Remediation */}
                <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <Server className="text-indigo-400" size={18} /> Enrolled Endpoints &amp; Quarantine Remediation ({agents.length})
                    </h3>
                    <span className="text-[11px] font-mono text-slate-400">30m background fleet-daemon sync</span>
                  </div>
                  {agents.length === 0 ? (
                    <p className="text-xs text-slate-400">No endpoints enrolled yet.</p>
                  ) : (
                    <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                      {agents.map((a) => (
                        <div key={`fleet-${a.agent_id}`} className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-white">{a.hostname || a.agent_id}</span>
                              <span className="font-mono text-[11px] text-slate-400">
                                {a.os_platform || "unknown"}/{a.arch || "x64"} · sandbox:{a.sandbox_backend || "unknown"}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                                  a.quarantined
                                    ? "bg-rose-500/25 text-rose-300"
                                    : a.healthStatus === "failing"
                                      ? "bg-rose-500/20 text-rose-300"
                                      : a.healthStatus === "degraded"
                                        ? "bg-amber-500/20 text-amber-300"
                                        : "bg-emerald-500/15 text-emerald-300"
                                }`}
                              >
                                {a.quarantined ? "quarantined" : a.healthStatus || "healthy"}
                              </span>
                              {typeof a.coveragePct === "number" && (
                                <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-mono text-[10px]">
                                  {a.coveragePct}% IDE coverage
                                </span>
                              )}
                            </div>
                            {canManageSecurity && (
                              <button
                                type="button"
                                disabled={loading}
                                onClick={() => toggleDeviceQuarantine(a.agent_id, !Boolean(a.quarantined))}
                                className={`px-3 py-1 rounded-lg font-mono text-[11px] font-bold transition ${
                                  a.quarantined
                                    ? "bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40"
                                    : "bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40"
                                }`}
                              >
                                {a.quarantined ? "Release Quarantine" : "Quarantine Device"}
                              </button>
                            )}
                          </div>
                          {a.discoveredTools && a.discoveredTools.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {a.discoveredTools.map((t, idx) => (
                                <span
                                  key={`flt-${a.agent_id}-${t.id}-${idx}`}
                                  className={`px-2 py-0.5 rounded font-mono text-[10px] ${
                                    t.status === "protected"
                                      ? "bg-emerald-500/15 text-emerald-300"
                                      : t.status === "error"
                                        ? "bg-rose-500/20 text-rose-300"
                                        : "bg-amber-500/20 text-amber-300"
                                  }`}
                                >
                                  {t.name} ({t.userProfile || t.scope}): {t.status}
                                </span>
                              ))}
                            </div>
                          )}
                          {a.last_error_code && (
                            <div className="p-2 rounded bg-rose-950/40 border border-rose-500/30 text-rose-200 font-mono text-[11px]">
                              {a.last_error_code}: {a.last_error_summary}
                            </div>
                          )}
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
                    <Database className="text-emerald-400" size={18} /> Visual DBShield Guardrail Controls
                  </h3>
                  <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                    {(["STRICT", "MODERATE", "PERMISSIVE"] as const).map((tierOpt) => (
                      <button
                        key={tierOpt}
                        type="button"
                        onClick={() => setDbSafetyTier(tierOpt)}
                        className={`py-2 px-2 rounded-lg border transition ${
                          dbSafetyTier === tierOpt
                            ? "bg-emerald-500/20 border-emerald-500 text-emerald-300 font-bold"
                            : "bg-slate-950 border-slate-800 text-slate-400"
                        }`}
                      >
                        {tierOpt}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    <span className="block text-xs text-slate-300 font-semibold">Blocked SQL Operations</span>
                    <div className="flex flex-wrap gap-1.5">
                      {["DROP", "TRUNCATE", "ALTER", "DELETE_NO_WHERE", "UPDATE_NO_WHERE", "GRANT"].map((op) => {
                        const active = dbBlockedOps.includes(op);
                        return (
                          <button
                            key={op}
                            type="button"
                            onClick={() => setDbBlockedOps((prev) => (active ? prev.filter((x) => x !== op) : [...prev, op]))}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-mono border transition ${
                              active
                                ? "bg-rose-500/20 border-rose-500 text-rose-200"
                                : "bg-slate-950 border-slate-800 text-slate-400"
                            }`}
                          >
                            {active ? "✓ " : "+ "}
                            {op}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <span className="block text-xs text-slate-300 font-semibold">Protected Database Tables</span>
                    <div className="flex flex-wrap gap-1.5">
                      {dbProtectedTableItems.map((tbl) => (
                        <span key={tbl} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-950 border border-slate-700 text-[11px] font-mono text-emerald-300">
                          {tbl}
                          <button type="button" onClick={() => setDbProtectedTableItems((prev) => prev.filter((x) => x !== tbl))}>
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={dbTableInput}
                        onChange={(e) => setDbTableInput(e.target.value)}
                        placeholder="Add protected table (e.g. ledger_entries)"
                        className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const v = dbTableInput.trim();
                          if (v && !dbProtectedTableItems.includes(v)) {
                            setDbProtectedTableItems((prev) => [...prev, v]);
                            setDbTableInput("");
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Max Unfiltered SELECT Rows</label>
                    <input
                      type="number"
                      value={dbMaxRows}
                      onChange={(e) => setDbMaxRows(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-sm font-mono"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={dbRequireDdl} onChange={(e) => setDbRequireDdl(e.target.checked)} />
                    Require Human Approval for DDL / Unconstrained Mutations
                  </label>
                  <button
                    onClick={saveDbPolicy}
                    disabled={loading || !canManageSecurity}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold text-xs transition"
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
                          {ap.status === "pending" && canDecideApprovals && (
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

                {/* Enrolled Endpoints & 1-Click Quarantine Remediation */}
                <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <Server className="text-indigo-400" size={18} /> Enrolled Endpoints &amp; Quarantine Remediation ({agents.length})
                    </h3>
                    <span className="text-[11px] font-mono text-slate-400">30m background fleet-daemon sync</span>
                  </div>
                  {agents.length === 0 ? (
                    <p className="text-xs text-slate-400">No endpoints enrolled yet.</p>
                  ) : (
                    <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                      {agents.map((a) => (
                        <div key={`fleet-${a.agent_id}`} className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-white">{a.hostname || a.agent_id}</span>
                              <span className="font-mono text-[11px] text-slate-400">
                                {a.os_platform || "unknown"}/{a.arch || "x64"} · sandbox:{a.sandbox_backend || "unknown"}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                                  a.quarantined
                                    ? "bg-rose-500/25 text-rose-300"
                                    : a.healthStatus === "failing"
                                      ? "bg-rose-500/20 text-rose-300"
                                      : a.healthStatus === "degraded"
                                        ? "bg-amber-500/20 text-amber-300"
                                        : "bg-emerald-500/15 text-emerald-300"
                                }`}
                              >
                                {a.quarantined ? "quarantined" : a.healthStatus || "healthy"}
                              </span>
                              {typeof a.coveragePct === "number" && (
                                <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-mono text-[10px]">
                                  {a.coveragePct}% IDE coverage
                                </span>
                              )}
                            </div>
                            {canManageSecurity && (
                              <button
                                type="button"
                                disabled={loading}
                                onClick={() => toggleDeviceQuarantine(a.agent_id, !Boolean(a.quarantined))}
                                className={`px-3 py-1 rounded-lg font-mono text-[11px] font-bold transition ${
                                  a.quarantined
                                    ? "bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40"
                                    : "bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40"
                                }`}
                              >
                                {a.quarantined ? "Release Quarantine" : "Quarantine Device"}
                              </button>
                            )}
                          </div>
                          {a.discoveredTools && a.discoveredTools.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {a.discoveredTools.map((t, idx) => (
                                <span
                                  key={`flt-${a.agent_id}-${t.id}-${idx}`}
                                  className={`px-2 py-0.5 rounded font-mono text-[10px] ${
                                    t.status === "protected"
                                      ? "bg-emerald-500/15 text-emerald-300"
                                      : t.status === "error"
                                        ? "bg-rose-500/20 text-rose-300"
                                        : "bg-amber-500/20 text-amber-300"
                                  }`}
                                >
                                  {t.name} ({t.userProfile || t.scope}): {t.status}
                                </span>
                              ))}
                            </div>
                          )}
                          {a.last_error_code && (
                            <div className="p-2 rounded bg-rose-950/40 border border-rose-500/30 text-rose-200 font-mono text-[11px]">
                              {a.last_error_code}: {a.last_error_summary}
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
                        disabled={loading || !canManageSecurity}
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
                          disabled={loading || !canManageSecurity}
                          className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-black font-bold text-xs"
                        >
                          Save Paging Channel
                        </button>
                        <button
                          onClick={sendTestAlertPage}
                          disabled={loading || !canManageSecurity}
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

            {activeTab === "team" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Multi-User RBAC Members & Invites */}
                  <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <Users className="text-cyan-400" size={18} /> Team Members &amp; Roles ({members.length})
                      </h3>
                      <span className="text-[11px] font-mono text-slate-400">Owner · Admin · Approver · Viewer</span>
                    </div>

                    {canManageSecurity && (
                      <form onSubmit={handleInviteMember} className="flex flex-wrap gap-2">
                        <input
                          required
                          type="email"
                          value={inviteEmail}
                          onChange={(e) => setInviteEmail(e.target.value)}
                          placeholder="security-lead@company.com"
                          className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                        />
                        <select
                          value={inviteRole}
                          onChange={(e) => setInviteRole(e.target.value as "security_admin" | "approver" | "viewer")}
                          className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                        >
                          <option value="security_admin">Security Admin</option>
                          <option value="approver">Approver (SQL Queue)</option>
                          <option value="viewer">Viewer (Read-Only)</option>
                        </select>
                        <button
                          type="submit"
                          disabled={loading}
                          className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold text-xs"
                        >
                          Invite Member
                        </button>
                      </form>
                    )}

                    <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                      {members.map((m) => (
                        <div key={m.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <div className="font-semibold text-white">{m.email}</div>
                            <div className="text-[11px] font-mono text-slate-500">
                              status: {m.status} · {m.last_login_at ? `last login: ${new Date(m.last_login_at).toLocaleDateString()}` : "invited"}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {canManageSecurity && (m.role !== "owner" || isOwner) ? (
                              <select
                                value={m.role}
                                onChange={(e) => handleUpdateMemberRole(m.id, e.target.value as SaaSRole)}
                                className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-emerald-300 font-mono text-[11px]"
                              >
                                {isOwner && <option value="owner">owner</option>}
                                <option value="security_admin">security_admin</option>
                                <option value="approver">approver</option>
                                <option value="viewer">viewer</option>
                              </select>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 font-mono text-[11px]">
                                {m.role}
                              </span>
                            )}
                            {canManageSecurity && (m.role !== "owner" || isOwner) && m.email !== profile.userEmail && (
                              <button
                                type="button"
                                onClick={() => handleRemoveMember(m.id)}
                                className="p-1.5 rounded hover:bg-rose-950 text-rose-400"
                                title="Remove member"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* OIDC SSO Configuration */}
                  <form onSubmit={handleSaveSsoConfig} className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <Lock className="text-indigo-400" size={18} /> OIDC Enterprise SSO
                      </h3>
                      <span className="text-[11px] font-mono text-indigo-300">
                        {profile.ssoConfigured ? `ACTIVE (${profile.ssoProvider})` : "Not configured"}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Identity Provider</label>
                        <select
                          value={ssoProviderCfg}
                          onChange={(e) => {
                            const v = e.target.value as "okta" | "entra" | "google" | "oidc";
                            setSsoProviderCfg(v);
                            if (v === "google" && !ssoIssuerUrl) setSsoIssuerUrl("https://accounts.google.com");
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                        >
                          <option value="okta">Okta OIDC</option>
                          <option value="entra">Microsoft Entra ID</option>
                          <option value="google">Google Workspace</option>
                          <option value="oidc">Custom OIDC</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">JIT Default Role</label>
                        <select
                          value={ssoDefaultRole}
                          onChange={(e) => setSsoDefaultRole(e.target.value as "security_admin" | "approver" | "viewer")}
                          className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                        >
                          <option value="viewer">viewer</option>
                          <option value="approver">approver</option>
                          <option value="security_admin">security_admin</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">OIDC Issuer URL</label>
                      <input
                        required
                        value={ssoIssuerUrl}
                        onChange={(e) => setSsoIssuerUrl(e.target.value)}
                        placeholder="https://acme.okta.com/oauth2/default"
                        className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        required
                        value={ssoClientId}
                        onChange={(e) => setSsoClientId(e.target.value)}
                        placeholder="OIDC Client ID"
                        className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                      />
                      <input
                        type="password"
                        value={ssoClientSecret}
                        onChange={(e) => setSsoClientSecret(e.target.value)}
                        placeholder="Client Secret (optional PKCE)"
                        className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Verified Email Domains (comma-separated)</label>
                      <input
                        value={ssoAllowedDomains}
                        onChange={(e) => setSsoAllowedDomains(e.target.value)}
                        placeholder="acme.com, acme.io"
                        className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input type="checkbox" checked={ssoEnabled} onChange={(e) => setSsoEnabled(e.target.checked)} />
                        Enable OIDC SSO Sign-In
                      </label>
                      <button
                        type="submit"
                        disabled={loading || !canManageSecurity}
                        className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 text-white font-bold text-xs"
                      >
                        Save OIDC Settings
                      </button>
                    </div>
                  </form>
                </div>

                {/* Per-Seat Billing & Dedicated Single-Tenant Cloud VPC */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="p-6 rounded-2xl bg-slate-900/70 border border-emerald-500/30 space-y-4">
                    <h3 className="text-lg font-bold text-white">Per-Seat Team Billing ($19/seat/mo)</h3>
                    <p className="text-xs text-slate-400">
                      Free up to 3 laptops / 500 events. Upgrade exact active device seats via Dodo Payments—webhook updates{" "}
                      <code>seat_limit</code> automatically.
                    </p>
                    <div className="flex items-center gap-4">
                      <input
                        type="range"
                        min="3"
                        max="250"
                        value={billingSeats}
                        onChange={(e) => setBillingSeats(Number(e.target.value))}
                        className="flex-1 accent-emerald-400"
                      />
                      <span className="font-mono text-sm font-bold text-white w-28 text-right">
                        {billingSeats} seats
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
                      <span className="text-slate-400">Estimated Monthly Total ({billingSeats} × $19/seat)</span>
                      <span className="text-lg font-bold font-mono text-emerald-400">${(billingSeats * 19).toLocaleString()}/mo</span>
                    </div>
                    <a
                      href={teamUpgradeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-full py-2.5 text-center rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs transition"
                    >
                      Checkout {billingSeats} Team Seats on Dodo Payments →
                    </a>
                  </div>

                  <div className="p-6 rounded-2xl bg-slate-900/70 border border-purple-500/30 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <Server className="text-purple-400" size={18} /> Dedicated Single-Tenant Cloud VPC
                      </h3>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30">
                        {profile.vpcTier || "shared"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Zero shared tenancy: isolated Fly.io, OCI Ampere, AWS ECS, or Kubernetes cluster running{" "}
                      <code>agent-defense-hub</code> + <code>DBShield</code> wire proxy + <code>agentshield-helm</code>{" "}
                      provisioned on signed Enterprise annual contract (covers infrastructure + vendor margin + 24/7 P1 SLA).
                    </p>
                    <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-purple-200 overflow-x-auto">
                      {`# Single-tenant stack in enterprise-governance-suite/dedicated-vpc/\ndocker compose -f docker-compose.dedicated.yml up -d\nhelm upgrade --install agentshield oci://ghcr.io/ritualdev-lab/charts/agentshield -f values-dedicated-vpc.yaml`}
                    </pre>
                    <a
                      href="mailto:hello@ritualdev.in?subject=Dedicated%20Single-Tenant%20VPC%20Provisioning"
                      className="block w-full py-2.5 text-center rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-bold text-xs transition"
                    >
                      Request Dedicated VPC Deployment (Annual Enterprise) →
                    </a>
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
