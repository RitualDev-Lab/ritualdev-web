import Link from "next/link";
import { ArrowLeft, Cloud, ShieldCheck, Lock, Database, CheckCircle2, Mail } from "lucide-react";

export const metadata = {
  title: "Privacy Policy & Subprocessor Addendum for DevPulse Cloud — RitualDev",
  description:
    "Official Privacy Policy, DPA Subprocessor list (Cloudflare, Turso, Supabase, Dodo Payments), Ephemeral BYOK mode, and retention controls for DevPulse Cloud.",
  alternates: {
    canonical: "https://ritualdev.in/privacy/devpulse/",
  },
};

export default function DevPulsePrivacyPage() {
  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
      <div className="mb-8">
        <Link href="/privacy" className="inline-flex items-center gap-2 text-xs font-mono text-slate-400 hover:text-white transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>BACK TO PRIVACY CENTER</span>
        </Link>
      </div>

      <div className="border-b border-slate-800 pb-8 mb-8">
        <div className="flex items-center gap-2 text-xs font-mono text-indigo-400 uppercase tracking-wider mb-2">
          <Cloud className="w-4 h-4 text-indigo-400" />
          <span>MANAGED CLOUD SAAS PRIVACY ADDENDUM &middot; UPDATED: DECEMBER 2026</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
          Privacy Policy for DevPulse Cloud
        </h1>
        <div className="text-xs font-mono text-slate-400 mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>Service: <code className="text-indigo-300">https://devpulse.ritualdev.in</code></span>
          <span>&middot;</span>
          <span>Scope: <code className="text-slate-300">Opt-in Cloud Observability &amp; Telemetry SaaS</code></span>
        </div>
      </div>

      <div className="space-y-10 text-sm text-slate-300 leading-relaxed font-sans">
        <div className="p-6 rounded-2xl bg-indigo-950/20 border border-indigo-500/30">
          <h2 className="text-base font-bold text-white flex items-center gap-2 mb-2">
            <ShieldCheck className="w-4 h-4 text-indigo-400" />
            <span>Scope Separation from Local-Only SIG-01 Tools</span>
          </h2>
          <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
            RitualDev&apos;s workstation CLIs and air-gapped proxies (AgentShield, DBShield, PromptShield) enforce{" "}
            <strong>SIG-01 Zero Data Ingestion</strong>. By contrast, <strong>DevPulse Cloud</strong> is an explicit
            opt-in hosted telemetry platform that processes crash events, OTLP traces, Loki logs, cookie-free RUM counts,
            public Git/registry snapshots, and billing webhooks for projects you configure.
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Database className="w-5 h-5 text-indigo-400" />
            <span>1. Authorized Cloud Subprocessors</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
              <div className="font-mono font-bold text-white">Cloudflare, Inc.</div>
              <p className="text-slate-400">Workers runtime, R2 encrypted artifact storage (&gt;4 KB payloads), Queues, Durable Objects, and Turnstile verification.</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
              <div className="font-mono font-bold text-white">Turso (ChiselStrike, Inc.)</div>
              <p className="text-slate-400">Primary serverless libSQL workspace store, deduplicated crash metadata, audit chains, and optional DB-per-tenant isolation.</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
              <div className="font-mono font-bold text-white">Supabase, Inc.</div>
              <p className="text-slate-400">OAuth session authentication and verified developer identity handle extraction.</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
              <div className="font-mono font-bold text-white">Dodo Payments Inc.</div>
              <p className="text-slate-400">Merchant of Record for DevPulse Pro/Team subscriptions, PCI-DSS compliance, and statutory VAT/GST invoicing.</p>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Lock className="w-5 h-5 text-emerald-400" />
            <span>2. Security Controls, Zero-Storage BYOK &amp; Deletion</span>
          </h2>
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2 text-xs text-slate-300">
            <div className="flex items-center gap-2 text-emerald-300 font-mono font-bold">
              <CheckCircle2 className="w-4 h-4" />
              <span>Ephemeral Token Sync + DPDP/GDPR Export &amp; Erasure</span>
            </div>
            <p>
              Users may opt for Ephemeral (memory-only) API tokens during project syncs so credentials are never stored in Turso.
              Self-service portability exports and erasure are exposed at <code className="text-indigo-300">https://devpulse.ritualdev.in/trust</code> and{" "}
              <code className="text-indigo-300">/api/v1/privacy/export</code>.
            </p>
          </div>
        </section>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs font-mono">
          <span className="flex items-center gap-2 text-slate-300">
            <Mail className="w-4 h-4 text-indigo-400" />
            <span>DPA &amp; Privacy requests: <a href="mailto:security@ritualdev.in" className="text-indigo-300 underline">security@ritualdev.in</a></span>
          </span>
          <a href="https://devpulse.ritualdev.in/trust" className="text-indigo-300 hover:text-white underline">
            Open DevPulse Trust Center &rarr;
          </a>
        </div>
      </div>
    </div>
  );
}
