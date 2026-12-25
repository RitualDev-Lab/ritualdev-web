"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { Session } from "@supabase/supabase-js";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Download,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  Terminal,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  getSupabaseClient,
  signInWithOAuthProvider,
} from "@/lib/supabase-browser";

interface SubscriptionSummary {
  licenseId: string;
  paymentId: string;
  subscriptionId: string;
  customerEmail: string;
  githubUsername?: string;
  orgId: string;
  plan: string;
  tier: string;
  seats: number;
  amountUsd: number;
  billing: string;
  currency: string;
  status: string;
  issuedAt: number;
  expiresAt: number;
  revokedAt?: number | null;
  delivered: boolean;
}

interface TelemetryEventRow {
  id: string;
  eventType: string;
  category: string;
  actor: string;
  status: "ok" | "warn" | "error";
  summary: string;
  tier?: string;
  paymentId?: string;
  country?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

interface CeoOverviewResponse {
  authorized: boolean;
  ceo?: {
    id: string;
    name: string;
    email: string;
    githubUsername?: string;
    provider: string;
    avatarUrl?: string;
  };
  summary?: {
    totalSubscriptions: number;
    activeCount: number;
    revokedCount: number;
    expiredCount: number;
    estimatedMrrUsd: number;
    estimatedOneTimeUsd: number;
    totalSeats: number;
    emailDeliveredCount: number;
    uniqueCustomers: number;
    eventsLast24h: number;
    errorEvents24h: number;
    totalLoggedEvents: number;
  };
  subscriptions?: SubscriptionSummary[];
  events?: TelemetryEventRow[];
  breakdownByPlan?: Record<string, { count: number; active: number; revenueUsd: number }>;
  breakdownByCategory?: Record<string, number>;
  storageMode?: {
    kvConfigured: boolean;
    supabaseRestSync: boolean;
    devpulseForwarding: boolean;
  };
  error?: string;
  signedInAs?: {
    email?: string;
    githubUsername?: string;
    provider?: string;
  };
}

function GitHubMark({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

export default function CeoConsolePage() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const [loadingData, setLoadingData] = useState(false);
  const [overview, setOverview] = useState<CeoOverviewResponse | null>(null);

  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;
    let subscription: { unsubscribe: () => void } | null = null;

    getSupabaseClient().then(async (supabase) => {
      if (!active) return;
      if (!supabase) {
        setAuthReady(true);
        return;
      }

      const { data } = await supabase.auth.getSession();
      if (active) {
        setSession(data.session ?? null);
        setAuthReady(true);
      }

      const listener = supabase.auth.onAuthStateChange((_event, nextSession) => {
        if (active) {
          setSession(nextSession ?? null);
          setAuthReady(true);
        }
      });
      subscription = listener.data.subscription;
    });

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  const fetchOverview = useCallback(async () => {
    if (!session?.access_token) return;
    setLoadingData(true);
    setAuthError("");
    try {
      const params = new URLSearchParams({
        status: statusFilter,
        category: categoryFilter,
        search: search.trim(),
      });
      const res = await fetch(`/api/v1/ceo/overview?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: "no-store",
      });
      const data = (await res.json()) as CeoOverviewResponse;
      setOverview(data);
      if (!res.ok && !data.signedInAs && data.error) {
        setAuthError(data.error);
      }
    } catch {
      setAuthError("Failed to fetch CEO telemetry overview.");
    } finally {
      setLoadingData(false);
    }
  }, [session?.access_token, statusFilter, categoryFilter, search]);

  useEffect(() => {
    if (session?.access_token) {
      fetchOverview();
    } else {
      setOverview(null);
    }
  }, [session?.access_token, fetchOverview]);

  async function handleOAuth(provider: "github" | "google") {
    setAuthError("");
    const res = await signInWithOAuthProvider(provider, "/ceo/");
    if (res.error) setAuthError(res.error);
  }

  async function handleSignOut() {
    const supabase = await getSupabaseClient();
    await supabase?.auth.signOut();
    setSession(null);
    setOverview(null);
  }

  function exportJson() {
    if (!overview?.authorized) return;
    const blob = new Blob([JSON.stringify(overview, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ritualdev-ceo-telemetry-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const summary = overview?.summary;
  const subs = overview?.subscriptions || [];
  const events = overview?.events || [];

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
          <Link href="/" className="hover:text-brand-neon">Home</Link>
          <span>/</span>
          <Link href="/portal/" className="hover:text-brand-neon">Portal</Link>
          <span>/</span>
          <span className="text-brand-neon font-bold">CEO Subscription &amp; Telemetry Console</span>
        </div>

        {session && (
          <div className="flex items-center gap-2">
            {overview?.authorized && (
              <button
                type="button"
                onClick={exportJson}
                className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-brand-cyan text-xs font-mono text-slate-200 flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-brand-cyan" />
                <span>Export JSON</span>
              </button>
            )}
            <button
              type="button"
              onClick={fetchOverview}
              disabled={loadingData}
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-brand-neon text-xs font-mono text-slate-200 flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-brand-neon ${loadingData ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-red-500/60 text-xs font-mono text-slate-300 hover:text-red-300 flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        )}
      </div>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-green/10 border border-brand-green/30 text-xs font-mono text-brand-neon">
            <Activity className="w-3.5 h-3.5" />
            <span>Supabase Auth + KV / Postgres Executive Telemetry</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            CEO Revenue, Subscription &amp; Audit Log
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            Live tracking across Dodo Payments webhooks, Ed25519 license issuance, email deliveries, GitHub private-repo invites, customer portal logins, and CLI device approvals.
          </p>
        </div>

        {overview?.storageMode && (
          <div className="flex flex-wrap gap-2 text-[11px] font-mono">
            <span className={`px-2.5 py-1 rounded-lg border ${overview.storageMode.kvConfigured ? "bg-emerald-950/40 border-emerald-500/40 text-emerald-300" : "bg-amber-950/40 border-amber-500/40 text-amber-300"}`}>
              KV: {overview.storageMode.kvConfigured ? "Connected" : "Unbound"}
            </span>
            <span className={`px-2.5 py-1 rounded-lg border ${overview.storageMode.supabaseRestSync ? "bg-emerald-950/40 border-emerald-500/40 text-emerald-300" : "bg-slate-900 border-slate-700 text-slate-400"}`}>
              Supabase SQL Mirror: {overview.storageMode.supabaseRestSync ? "Active" : "Optional"}
            </span>
            <span className={`px-2.5 py-1 rounded-lg border ${overview.storageMode.devpulseForwarding ? "bg-indigo-950/40 border-indigo-500/40 text-indigo-300" : "bg-slate-900 border-slate-700 text-slate-400"}`}>
              DevPulse Bridge: {overview.storageMode.devpulseForwarding ? "Streaming" : "Optional"}
            </span>
          </div>
        )}
      </div>

      {!authReady && (
        <div className="p-12 rounded-2xl bg-slate-900/60 border border-slate-800 flex items-center justify-center gap-3 text-slate-300 font-mono text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-brand-neon" />
          <span>Checking Supabase session…</span>
        </div>
      )}

      {/* Unauthenticated Gate */}
      {authReady && !session && (
        <div className="max-w-lg mx-auto rounded-2xl bg-slate-900/70 border border-slate-800 p-8 space-y-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-brand-green/10 border border-brand-green/30 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6 text-brand-neon" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-white">Sign in with Founder Account</h2>
            <p className="text-sm text-slate-400">
              Uses your shared DevPulse / RitualDev Supabase Auth session. Only verified accounts listed in <code className="text-slate-300">CEO_GITHUB_HANDLES</code> or <code className="text-slate-300">CEO_EMAILS</code> can access telemetry.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleOAuth("github")}
              className="py-3 px-4 rounded-xl bg-brand-neon hover:bg-emerald-400 text-slate-950 font-mono text-xs font-black flex items-center justify-center gap-2 transition-colors"
            >
              <GitHubMark className="w-4 h-4" />
              <span>Sign in with GitHub</span>
            </button>
            <button
              type="button"
              onClick={() => handleOAuth("google")}
              className="py-3 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-white font-mono text-xs font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Mail className="w-4 h-4 text-brand-cyan" />
              <span>Sign in with Google</span>
            </button>
          </div>
          {authError && (
            <div className="p-3 rounded-xl bg-red-950/40 border border-red-900 text-xs text-red-200 flex items-center gap-2 justify-center">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}
        </div>
      )}

      {/* Signed in but 403 Not CEO */}
      {authReady && session && overview && !overview.authorized && (
        <div className="max-w-xl mx-auto rounded-2xl bg-red-950/25 border border-red-900/60 p-8 space-y-4">
          <div className="flex items-center gap-2 text-red-300 font-bold text-lg">
            <AlertCircle className="w-5 h-5" />
            <span>CEO Access Restricted</span>
          </div>
          <p className="text-sm text-slate-300">
            {overview.error || "This signed-in account is not authorized to view executive telemetry."}
          </p>
          {overview.signedInAs && (
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-300 space-y-1">
              <div>Email: <span className="text-white">{overview.signedInAs.email || "none"}</span></div>
              <div>GitHub OAuth: <span className="text-white">{overview.signedInAs.githubUsername ? `@${overview.signedInAs.githubUsername}` : "none"}</span></div>
              <div>Provider: <span className="text-brand-cyan">{overview.signedInAs.provider}</span></div>
            </div>
          )}
          <p className="text-xs text-slate-400">
            To grant access to this account, add its email to <code className="text-slate-200">CEO_EMAILS</code> (or GitHub handle to <code className="text-slate-200">CEO_GITHUB_HANDLES</code>) in Cloudflare Pages environment variables, or visit{" "}
            <Link href="/portal/" className="text-brand-neon underline">Customer Portal</Link>.
          </p>
        </div>
      )}

      {/* Authorized CEO Dashboard */}
      {authReady && session && overview?.authorized && summary && (
        <div className="space-y-8">
          {/* CEO Identity Strip */}
          <div className="rounded-2xl bg-slate-900/60 border border-slate-800 px-5 py-3 flex flex-wrap items-center justify-between gap-4 text-xs font-mono">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-4 h-4 text-brand-neon" />
              <span className="text-slate-300">
                Signed in as <strong className="text-white">{overview.ceo?.name}</strong>
                {overview.ceo?.githubUsername ? ` (@${overview.ceo.githubUsername})` : ""} &middot; {overview.ceo?.email}
              </span>
            </div>
            <span className="text-slate-500">
              {summary.uniqueCustomers} unique customer(s) &middot; {summary.emailDeliveredCount}/{summary.totalSubscriptions} emailed
            </span>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-5 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                <span>ESTIMATED MRR</span>
                <TrendingUp className="w-4 h-4 text-brand-neon" />
              </div>
              <div className="text-3xl font-black text-white font-mono">
                ${summary.estimatedMrrUsd.toLocaleString()}
                <span className="text-xs font-normal text-slate-400"> / mo</span>
              </div>
              <div className="text-[11px] font-mono text-emerald-300">
                +${summary.estimatedOneTimeUsd.toLocaleString()} one-time packs
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-5 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                <span>SUBSCRIPTIONS</span>
                <CreditCard className="w-4 h-4 text-brand-cyan" />
              </div>
              <div className="text-3xl font-black text-white font-mono">{summary.activeCount} Active</div>
              <div className="text-[11px] font-mono text-slate-400">
                {summary.revokedCount} revoked &middot; {summary.expiredCount} expired &middot; {summary.totalSubscriptions} total
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-5 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                <span>LICENSED SEATS</span>
                <Users className="w-4 h-4 text-purple-400" />
              </div>
              <div className="text-3xl font-black text-white font-mono">{summary.totalSeats}</div>
              <div className="text-[11px] font-mono text-slate-400">
                Across {summary.uniqueCustomers} organizations/buyers
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-5 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                <span>24H TELEMETRY</span>
                <Terminal className="w-4 h-4 text-amber-300" />
              </div>
              <div className="text-3xl font-black text-white font-mono">{summary.eventsLast24h}</div>
              <div className="text-[11px] font-mono text-slate-400">
                {summary.errorEvents24h} error(s) &middot; {summary.totalLoggedEvents} total buffered events
              </div>
            </div>
          </div>

          {/* Search & Filter Controls */}
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-slate-900/50 border border-slate-800 rounded-2xl p-4">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by customer email, @github handle, payment ID, license ID, or tier…"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-brand-neon"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-brand-neon"
              >
                <option value="all">Status: All</option>
                <option value="active">Active only</option>
                <option value="revoked">Revoked only</option>
                <option value="expired">Expired only</option>
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-brand-neon"
              >
                <option value="all">Events: All Categories</option>
                <option value="webhook">Webhooks (Dodo)</option>
                <option value="license">Licenses</option>
                <option value="portal">Customer Portal</option>
                <option value="checkout">Checkout Intents</option>
                <option value="device">CLI Device Flow</option>
                <option value="auth">Sign-Ins</option>
              </select>
            </div>
          </div>

          {/* Plan Breakdown Pills */}
          {overview.breakdownByPlan && Object.keys(overview.breakdownByPlan).length > 0 && (
            <div className="flex flex-wrap gap-2">
              {Object.entries(overview.breakdownByPlan).map(([planName, stats]) => (
                <div
                  key={planName}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-slate-300"
                >
                  <span className="text-brand-neon font-bold">{planName}</span>: {stats.active} active / {stats.count} total (${stats.revenueUsd})
                </div>
              ))}
            </div>
          )}

          {/* Subscriptions Ledger Table */}
          <div className="rounded-2xl bg-slate-900/60 border border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-brand-neon" />
                <span>Customer Subscriptions &amp; Licenses ({subs.length})</span>
              </h2>
            </div>

            {subs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400 font-mono">
                No indexed subscriptions match your current filters yet. Verified Dodo webhook orders appear here automatically.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-slate-950/90 text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Customer / GitHub</th>
                      <th className="py-3 px-4">Plan &amp; Tier</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4">Seats</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Payment ID</th>
                      <th className="py-3 px-4">Expires</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {subs.map((sub) => (
                      <tr key={sub.licenseId} className="hover:bg-slate-800/30">
                        <td className="py-3 px-4">
                          <div className="text-white font-semibold">{sub.customerEmail || "unknown"}</div>
                          <div className="text-[11px] text-slate-400">
                            {sub.githubUsername ? `@${sub.githubUsername}` : sub.orgId}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-brand-cyan font-bold">{sub.tier}</div>
                          <div className="text-[11px] text-slate-500">{sub.licenseId}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-200">
                          ${sub.amountUsd} <span className="text-slate-500">{sub.billing === "one_time" ? "once" : "/mo"}</span>
                        </td>
                        <td className="py-3 px-4 text-slate-300">{sub.seats === 0 ? "Unlimited" : sub.seats}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              sub.status === "revoked"
                                ? "bg-red-950/60 text-red-300 border border-red-800"
                                : "bg-emerald-950/60 text-emerald-300 border border-emerald-800"
                            }`}
                          >
                            {sub.status}
                          </span>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {sub.delivered ? "emailed" : "portal-only"}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-300">{sub.paymentId}</td>
                        <td className="py-3 px-4 text-slate-400">
                          {new Date(sub.expiresAt).toISOString().slice(0, 10)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Telemetry & Audit Log Stream */}
          <div className="rounded-2xl bg-slate-900/60 border border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-brand-cyan" />
                <span>Live Telemetry &amp; Fulfillment Log ({events.length})</span>
              </h2>
            </div>

            {events.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400 font-mono">
                No telemetry events logged for this filter yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/70">
                {events.map((evt) => (
                  <div key={evt.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono hover:bg-slate-800/20">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            evt.status === "error"
                              ? "bg-red-400"
                              : evt.status === "warn"
                                ? "bg-amber-400"
                                : "bg-brand-neon"
                          }`}
                        />
                        <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-[10px] text-brand-cyan uppercase">
                          {evt.category}
                        </span>
                        <span className="text-white font-bold">{evt.eventType}</span>
                        {evt.tier && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-950/50 border border-purple-700/40 text-purple-300">
                            {evt.tier}
                          </span>
                        )}
                        {evt.country && (
                          <span className="text-[10px] text-slate-500">{evt.country}</span>
                        )}
                      </div>
                      <p className="text-slate-300">{evt.summary}</p>
                      <div className="text-[11px] text-slate-500">
                        actor: {evt.actor}
                        {evt.paymentId ? ` · payment: ${evt.paymentId}` : ""}
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-500 shrink-0">
                      {new Date(evt.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
