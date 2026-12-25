"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { Session } from "@supabase/supabase-js";
import {
  Shield,
  KeyRound,
  Mail,
  CreditCard,
  Copy,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  LogOut,
  Activity,
  Sparkles,
} from "lucide-react";
import {
  getSupabaseClient,
  signInWithEmailMagicLink,
  signInWithOAuthProvider,
} from "@/lib/supabase-browser";

interface PortalLicense {
  licenseId: string;
  plan: string;
  tier?: string;
  seats: number;
  orgId: string;
  status: string;
  issuedAt: number;
  expiresAt: number;
  agentShieldKey: string | null;
  dbshieldKey?: string | null;
  licenseJwt: string | null;
  email: string;
  githubUsername?: string;
  paymentId: string;
}

interface PortalUserProfile {
  id: string;
  email: string;
  emailVerified: boolean;
  githubUsername: string;
  hasVerifiedGitHubIdentity: boolean;
  provider: string;
  name: string;
  avatarUrl: string;
}

function GitHubMark({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

export default function PortalPage() {
  // Supabase Authenticated Account Portal state
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const [magicEmail, setMagicEmail] = useState("");
  const [magicSent, setMagicSent] = useState(false);
  const [accountLoading, setAccountLoading] = useState(false);
  const [profile, setProfile] = useState<PortalUserProfile | null>(null);
  const [accountLicenses, setAccountLicenses] = useState<PortalLicense[]>([]);
  const [redeliveredId, setRedeliveredId] = useState("");

  // Fallback Receipt / Payment ID Lookup state
  const [paymentId, setPaymentId] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [license, setLicense] = useState<PortalLicense | null>(null);
  const [redelivered, setRedelivered] = useState(false);
  const [copiedId, setCopiedId] = useState("");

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

  const loadAccountSubscriptions = useCallback(async () => {
    if (!session?.access_token) return;
    setAccountLoading(true);
    setAuthError("");
    try {
      const res = await fetch("/api/v1/portal/subscriptions", {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok || !data.authenticated) {
        setAuthError(data.error || "Could not load account subscriptions.");
        return;
      }
      setProfile(data.user || null);
      setAccountLicenses(Array.isArray(data.subscriptions) ? data.subscriptions : []);
    } catch {
      setAuthError("Network error while loading your subscriptions.");
    } finally {
      setAccountLoading(false);
    }
  }, [session?.access_token]);

  useEffect(() => {
    if (session?.access_token) {
      loadAccountSubscriptions();
    } else {
      setProfile(null);
      setAccountLicenses([]);
    }
  }, [session?.access_token, loadAccountSubscriptions]);

  async function handleOAuth(provider: "github" | "google") {
    setAuthError("");
    const res = await signInWithOAuthProvider(provider, "/portal/");
    if (res.error) setAuthError(res.error);
  }

  async function handleMagicLink() {
    if (!magicEmail.includes("@")) {
      setAuthError("Enter a valid email address for magic-link login.");
      return;
    }
    setAuthError("");
    setMagicSent(false);
    const res = await signInWithEmailMagicLink(magicEmail, "/portal/");
    if (res.error) {
      setAuthError(res.error);
      return;
    }
    setMagicSent(true);
  }

  async function handleSignOut() {
    const supabase = await getSupabaseClient();
    await supabase?.auth.signOut();
    setSession(null);
    setProfile(null);
    setAccountLicenses([]);
  }

  async function redeliverOwnedLicense(licenseId: string) {
    if (!session?.access_token) return;
    setAccountLoading(true);
    setRedeliveredId("");
    try {
      const res = await fetch("/api/v1/portal/subscriptions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ licenseId }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setRedeliveredId(licenseId);
      } else {
        setAuthError(data.error || "Could not re-deliver license.");
      }
    } catch {
      setAuthError("Network error while re-sending email.");
    } finally {
      setAccountLoading(false);
    }
  }

  async function lookup(redeliver: boolean) {
    setLoading(true);
    setError("");
    setCopiedId("");
    try {
      const res = await fetch("/api/v1/license/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId: paymentId.trim(), email: email.trim(), redeliver }),
      });
      const data = await res.json();
      if (!res.ok || !data.found) {
        setLicense(null);
        setError(data.error || "No license found for that payment ID.");
        return;
      }
      setLicense(data.license as PortalLicense);
      setRedelivered(Boolean(data.redelivered));
    } catch {
      setError("Network error. Please try again or email security@ritualdev.in.");
    } finally {
      setLoading(false);
    }
  }

  async function copyValue(id: string, value: string | null | undefined) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
    } catch {
      // Clipboard unavailable — key is visible for manual copy.
    }
  }

  function renderLicenseCard(lic: PortalLicense, ownedViaAccount: boolean) {
    return (
      <div key={lic.licenseId} className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-green-400 font-semibold">
            <CheckCircle2 size={20} />
            <span>
              {lic.tier || lic.plan} — {lic.plan} plan
            </span>
          </div>
          <span
            className={`text-[11px] font-mono px-2.5 py-0.5 rounded-full border uppercase ${
              lic.status === "revoked"
                ? "bg-red-950/60 border-red-800 text-red-300"
                : "bg-emerald-950/60 border-emerald-800 text-emerald-300"
            }`}
          >
            {lic.status}
          </span>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <dt className="text-slate-500">License ID</dt>
          <dd className="text-slate-200 font-mono break-all">{lic.licenseId}</dd>
          <dt className="text-slate-500">Seats</dt>
          <dd className="text-slate-200">{lic.seats === 0 ? "Unlimited" : lic.seats}</dd>
          <dt className="text-slate-500">Organization</dt>
          <dd className="text-slate-200">{lic.orgId}</dd>
          <dt className="text-slate-500">Payment ID</dt>
          <dd className="text-slate-200 font-mono break-all">{lic.paymentId}</dd>
          <dt className="text-slate-500">Expires</dt>
          <dd className="text-slate-200">{new Date(lic.expiresAt).toISOString()}</dd>
        </dl>

        {lic.agentShieldKey ? (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-slate-300">AgentShield license key</span>
              <button
                type="button"
                onClick={() => copyValue(`${lic.licenseId}:as`, lic.agentShieldKey)}
                className="text-xs flex items-center gap-1 text-slate-400 hover:text-brand-green"
              >
                {copiedId === `${lic.licenseId}:as` ? <CheckCircle2 size={14} /> : <Copy size={14} />}{" "}
                {copiedId === `${lic.licenseId}:as` ? "Copied" : "Copy"}
              </button>
            </div>
            <code className="block bg-slate-950 border border-slate-800 rounded-lg px-4 py-3 text-xs text-brand-green break-all select-all">
              {lic.agentShieldKey}
            </code>
            <p className="text-xs text-slate-500 mt-2 font-mono">
              export AGENTSHIELD_LICENSE_KEY=&quot;{lic.agentShieldKey.slice(0, 24)}…&quot;
            </p>
          </div>
        ) : lic.status === "revoked" ? (
          <p className="text-red-300 text-sm">
            This license was revoked (e.g. cancelled subscription). Contact security@ritualdev.in to restore access.
          </p>
        ) : (
          <p className="text-amber-300 text-sm">
            Your AgentShield key is being prepared. If it does not arrive by email within an hour, contact security@ritualdev.in.
          </p>
        )}

        {lic.dbshieldKey && lic.status !== "revoked" && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-slate-300">DBShield license key</span>
              <button
                type="button"
                onClick={() => copyValue(`${lic.licenseId}:db`, lic.dbshieldKey)}
                className="text-xs flex items-center gap-1 text-slate-400 hover:text-brand-green"
              >
                {copiedId === `${lic.licenseId}:db` ? <CheckCircle2 size={14} /> : <Copy size={14} />}{" "}
                {copiedId === `${lic.licenseId}:db` ? "Copied" : "Copy"}
              </button>
            </div>
            <code className="block bg-slate-950 border border-slate-800 rounded-lg px-4 py-3 text-xs text-brand-cyan break-all select-all">
              {lic.dbshieldKey}
            </code>
          </div>
        )}

        {lic.licenseJwt && lic.status !== "revoked" && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-slate-300">Ecosystem License JWT</span>
              <button
                type="button"
                onClick={() => copyValue(`${lic.licenseId}:jwt`, lic.licenseJwt)}
                className="text-xs flex items-center gap-1 text-slate-400 hover:text-brand-green"
              >
                {copiedId === `${lic.licenseId}:jwt` ? <CheckCircle2 size={14} /> : <Copy size={14} />}{" "}
                {copiedId === `${lic.licenseId}:jwt` ? "Copied" : "Copy"}
              </button>
            </div>
            <code className="block bg-slate-950 border border-slate-800 rounded-lg px-4 py-3 text-xs text-slate-300 break-all select-all">
              {lic.licenseJwt}
            </code>
          </div>
        )}

        <button
          type="button"
          onClick={() => (ownedViaAccount ? redeliverOwnedLicense(lic.licenseId) : lookup(true))}
          disabled={(ownedViaAccount ? accountLoading : loading) || lic.status === "revoked"}
          className="w-full border border-slate-700 hover:border-brand-green disabled:opacity-40 text-slate-200 rounded-lg py-3 flex items-center justify-center gap-2 transition-colors"
        >
          {(ownedViaAccount ? accountLoading : loading) ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            <RefreshCw size={18} />
          )}
          Re-send license email
        </button>
        {(ownedViaAccount ? redeliveredId === lic.licenseId : redelivered) && (
          <p className="text-xs text-slate-400 text-center">
            Re-delivery sent (check spam/promotions if it does not appear).
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-400 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2">
          <Link href="/" className="hover:text-brand-green">Home</Link>
          <span>/</span>
          <span className="text-brand-green font-bold">Customer Portal — Account &amp; License Lookup</span>
        </div>
        <Link href="/ceo/" className="text-slate-400 hover:text-brand-neon flex items-center gap-1">
          <Activity size={13} />
          <span>CEO Telemetry Console &rarr;</span>
        </Link>
      </div>

      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold text-white flex items-center justify-center gap-3">
          <Shield className="text-brand-green" size={36} /> Your Subscriptions &amp; Licenses
        </h1>
        <p className="text-slate-400 max-w-xl mx-auto">
          Sign in with your shared RitualDev / DevPulse Supabase account (GitHub, Google, or email) to view all active subscriptions, or enter a Dodo payment ID below.
        </p>
      </div>

      {/* Supabase Account Login / Authenticated Subscription List */}
      <section className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono text-brand-neon font-bold uppercase">
            <Sparkles size={14} />
            <span>Supabase Account Sync (GitHub &amp; Google)</span>
          </div>
          {session && (
            <button
              type="button"
              onClick={handleSignOut}
              className="text-xs font-mono text-slate-400 hover:text-red-300 flex items-center gap-1.5"
            >
              <LogOut size={14} />
              <span>Sign out</span>
            </button>
          )}
        </div>

        {!authReady ? (
          <div className="py-6 flex items-center justify-center gap-2 text-sm text-slate-400 font-mono">
            <Loader2 size={16} className="animate-spin text-brand-neon" />
            <span>Loading session…</span>
          </div>
        ) : !session ? (
          <div className="space-y-4">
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
                <Mail size={16} className="text-brand-cyan" />
                <span>Sign in with Google</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-800/80">
              <input
                value={magicEmail}
                onChange={(e) => setMagicEmail(e.target.value)}
                type="email"
                placeholder="Or email for 1-click magic link…"
                className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3.5 py-2.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-brand-green"
              />
              <button
                type="button"
                onClick={handleMagicLink}
                className="px-4 py-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-mono text-slate-200 font-semibold"
              >
                Send Magic Link
              </button>
            </div>

            {magicSent && (
              <p className="text-xs text-emerald-300 font-mono">
                Check your inbox for the Supabase sign-in link.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
              <div className="space-y-1">
                <div className="text-white font-bold">
                  {profile?.name || session.user.email}
                  {profile?.githubUsername ? ` (@${profile.githubUsername})` : ""}
                </div>
                <div className="text-slate-400">
                  {profile?.email || session.user.email} &middot; Signed in via {profile?.provider || "supabase"}
                </div>
              </div>
              <button
                type="button"
                onClick={loadAccountSubscriptions}
                disabled={accountLoading}
                className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-brand-neon text-slate-200 flex items-center gap-1.5"
              >
                <RefreshCw size={13} className={accountLoading ? "animate-spin" : ""} />
                <span>Sync</span>
              </button>
            </div>

            {accountLoading && accountLicenses.length === 0 ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs font-mono text-slate-400">
                <Loader2 size={16} className="animate-spin text-brand-neon" />
                <span>Loading subscriptions linked to your account…</span>
              </div>
            ) : accountLicenses.length > 0 ? (
              <div className="space-y-4">
                {accountLicenses.map((item) => renderLicenseCard(item, true))}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-400 space-y-2">
                <p>
                  No subscriptions were matched to <strong className="text-slate-200">{profile?.email || session.user.email}</strong>
                  {profile?.githubUsername ? ` or @${profile.githubUsername}` : ""} yet.
                </p>
                <p>
                  Checked out with a different email? Use the Payment ID lookup below, or{" "}
                  <Link href="/pricing/" className="text-brand-neon underline">view plans</Link>.
                </p>
              </div>
            )}
          </div>
        )}

        {authError && (
          <div className="bg-red-950/40 border border-red-900 rounded-xl p-3 flex gap-2 text-xs text-red-200">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}
      </section>

      {/* Receipt / Payment ID Fallback Lookup */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="text-xs font-mono text-slate-400 uppercase tracking-wider font-bold">
          Or Look Up By Dodo Receipt Payment ID
        </div>
        <label className="block">
          <span className="text-sm font-medium text-slate-300 flex items-center gap-2 mb-2">
            <CreditCard size={16} className="text-brand-green" /> Payment ID (from your Dodo receipt)
          </span>
          <input
            value={paymentId}
            onChange={(e) => setPaymentId(e.target.value)}
            placeholder="pay_… or your payment/subscription ID"
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-3 text-white placeholder:text-slate-600 focus:outline-none focus:border-brand-green"
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-slate-300 flex items-center gap-2 mb-2">
            <Mail size={16} className="text-brand-green" /> Email used at checkout (optional)
          </span>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            placeholder="you@company.com"
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-3 text-white placeholder:text-slate-600 focus:outline-none focus:border-brand-green"
          />
        </label>
        <button
          onClick={() => lookup(false)}
          disabled={loading || !paymentId.trim()}
          className="w-full bg-brand-green hover:bg-brand-green/90 disabled:opacity-40 text-slate-950 font-bold rounded-lg py-3 flex items-center justify-center gap-2 transition-colors"
        >
          {loading ? <Loader2 size={18} className="animate-spin" /> : <KeyRound size={18} />}
          Find my license
        </button>
      </div>

      {error && (
        <div className="bg-red-950/40 border border-red-900 rounded-xl p-4 flex gap-3 text-red-200">
          <AlertCircle size={20} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {license && renderLicenseCard(license, false)}

      <p className="text-xs text-slate-500 text-center">
        The payment ID is your credential — anyone with it can view that specific key, so keep your Dodo receipt private.{" "}
        <Link href="/terms" className="underline hover:text-brand-green">Terms</Link>
      </p>
    </div>
  );
}
