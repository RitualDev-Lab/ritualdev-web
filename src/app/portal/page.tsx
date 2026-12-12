"use client";

import { useState } from "react";
import Link from "next/link";
import { Shield, KeyRound, Mail, CreditCard, Copy, CheckCircle2, AlertCircle, Loader2, RefreshCw } from "lucide-react";

interface PortalLicense {
  licenseId: string;
  plan: string;
  seats: number;
  orgId: string;
  status: string;
  issuedAt: number;
  expiresAt: number;
  agentShieldKey: string | null;
  licenseJwt: string | null;
  email: string;
  paymentId: string;
}

export default function PortalPage() {
  const [paymentId, setPaymentId] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [license, setLicense] = useState<PortalLicense | null>(null);
  const [redelivered, setRedelivered] = useState(false);
  const [copied, setCopied] = useState(false);

  async function lookup(redeliver: boolean) {
    setLoading(true);
    setError("");
    setCopied(false);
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

  async function copyKey() {
    if (!license?.agentShieldKey) return;
    try {
      await navigator.clipboard.writeText(license.agentShieldKey);
      setCopied(true);
    } catch {
      // Clipboard unavailable — key is visible for manual copy.
    }
  }

  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto space-y-10">
      <div className="flex items-center gap-2 text-xs font-mono text-slate-400 border-b border-slate-800 pb-4">
        <Link href="/" className="hover:text-brand-green">Home</Link>
        <span>/</span>
        <span className="text-brand-green font-bold">Customer Portal — License Lookup</span>
      </div>

      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold text-white flex items-center justify-center gap-3">
          <Shield className="text-brand-green" size={36} /> Your Licenses
        </h1>
        <p className="text-slate-400 max-w-xl mx-auto">
          Lost your license email? Enter the payment ID from your Dodo receipt
          (and optionally the email you checked out with) to view and re-deliver
          your keys instantly.
        </p>
      </div>

      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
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

      {license && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-green-400 font-semibold">
            <CheckCircle2 size={20} />
            License found — {license.plan} plan
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-slate-500">License ID</dt>
            <dd className="text-slate-200 font-mono">{license.licenseId}</dd>
            <dt className="text-slate-500">Seats</dt>
            <dd className="text-slate-200">{license.seats === 0 ? "Unlimited" : license.seats}</dd>
            <dt className="text-slate-500">Organization</dt>
            <dd className="text-slate-200">{license.orgId}</dd>
            <dt className="text-slate-500">Status</dt>
            <dd className="text-slate-200 capitalize">{license.status}</dd>
            <dt className="text-slate-500">Expires</dt>
            <dd className="text-slate-200">{new Date(license.expiresAt).toISOString()}</dd>
          </dl>

          {license.agentShieldKey ? (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-slate-300">AgentShield license key</span>
                <button
                  onClick={copyKey}
                  className="text-xs flex items-center gap-1 text-slate-400 hover:text-brand-green"
                >
                  {copied ? <CheckCircle2 size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <code className="block bg-slate-950 border border-slate-800 rounded-lg px-4 py-3 text-xs text-brand-green break-all select-all">
                {license.agentShieldKey}
              </code>
              <p className="text-xs text-slate-500 mt-2 font-mono">
                export AGENTSHIELD_LICENSE_KEY=&quot;{license.agentShieldKey.slice(0, 24)}…&quot;
              </p>
            </div>
          ) : license.status === "revoked" ? (
            <p className="text-red-300 text-sm">
              This license was revoked (e.g. cancelled subscription). Contact security@ritualdev.in to restore access.
            </p>
          ) : (
            <p className="text-amber-300 text-sm">
              Your AgentShield key is being prepared. If it does not arrive by email within an hour, contact security@ritualdev.in.
            </p>
          )}

          <button
            onClick={() => lookup(true)}
            disabled={loading || license.status === "revoked"}
            className="w-full border border-slate-700 hover:border-brand-green disabled:opacity-40 text-slate-200 rounded-lg py-3 flex items-center justify-center gap-2 transition-colors"
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : <RefreshCw size={18} />}
            Re-send license email
          </button>
          {redelivered && (
            <p className="text-xs text-slate-400 text-center">
              Re-delivery sent (check spam/promotions if it does not appear).
            </p>
          )}
        </div>
      )}

      <p className="text-xs text-slate-500 text-center">
        The payment ID is your credential — anyone with it can view your key, so keep your Dodo receipt private.{" "}
        <Link href="/terms" className="underline hover:text-brand-green">Terms</Link>
      </p>
    </div>
  );
}
