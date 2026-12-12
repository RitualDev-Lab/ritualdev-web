import Link from "next/link";
import { ArrowLeft, ShieldCheck, Cpu, Lock, Eye, GitBranch, KeyRound, FileCheck, AlertOctagon, Server } from "lucide-react";

export const metadata = {
  title: "AgentShield Security Whitepaper — RitualDev",
  description: "Architecture and control design of AgentShield: local-first redaction, kernel sandboxing, tamper-evident audit ledger, offline license verification, and supply-chain controls.",
  alternates: {
    canonical: "https://ritualdev.in/whitepaper/",
  },
};

export default function WhitepaperPage() {
  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
      <div className="mb-8">
        <Link href="/" className="inline-flex items-center gap-2 text-xs font-mono text-slate-400 hover:text-white transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>BACK TO RITUALDEV STUDIO</span>
        </Link>
      </div>

      <div className="border-b border-slate-800 pb-8 mb-8">
        <div className="flex items-center gap-2 text-xs font-mono text-brand-cyan uppercase tracking-wider mb-2">
          <FileCheck className="w-4 h-4 text-brand-cyan" />
          <span>SECURITY WHITEPAPER &middot; AGENTSHIELD ENTERPRISE EDITION</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
          AgentShield Security Architecture &amp; Controls
        </h1>
        <p className="text-slate-400 text-sm mt-3 max-w-3xl leading-relaxed">
          How AgentShield prevents autonomous AI coding agents from leaking credentials or escaping their sandbox —
          and how its own enterprise controls (licensing, audit evidence, policy distribution) are designed to be
          verifiable by security reviewers. Version 1.0, December 2026.
        </p>
      </div>

      <div className="space-y-10 text-sm text-slate-300 leading-relaxed font-sans">
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-brand-green" /> 1. Design principle: local-first, zero egress
          </h2>
          <p>
            Autonomous coding agents (Claude Code, Cursor, Copilot, MCP servers) run shell commands with the
            developer&rsquo;s full filesystem and credential access. AgentShield treats the agent as an untrusted
            workload and the host as trusted: every scan, redaction, and sandbox decision executes locally on the
            developer workstation or in the customer&rsquo;s CI runner. <strong className="text-white">No customer code,
            secrets, or prompts are transmitted to RitualDev or any third party</strong> by the core product (see the{" "}
            <Link href="/dpa" className="text-brand-green hover:underline">DPA</Link>). Telemetry is opt-in and only to
            destinations the customer configures (their own SIEM/control plane).
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Eye className="w-5 h-5 text-brand-cyan" /> 2. Layer 1 — Secret detection &amp; redaction
          </h2>
          <p>
            A pattern engine (100+ detectors: cloud keys, tokens, private keys, connection strings) scans files,
            command lines, and streams before they reach an LLM context or a git commit. Findings are replaced with
            keyed-HMAC redaction tokens (<code className="text-brand-green">[AGENTSHIELD_REDACTED:…]</code>) so the
            same secret maps to the same token within a session without ever storing it in plaintext. Detector
            coverage and false-positive behavior are exercised by a 459-test suite, including adversarial bypass
            scenarios (split tokens, encoded payloads, surrogate/streaming edge cases). A CI gate mode fails honestly:
            documented example credentials are suppressed only inside the gate runner, never globally.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Cpu className="w-5 h-5 text-brand-cyan" /> 3. Layer 2 — Kernel sandboxing
          </h2>
          <p>
            Agent-spawned processes run under OS-native confinement — Linux Landlock + Bubblewrap, macOS Seatbelt,
            Windows restricted tokens/DPAPI — with credential files (<code className="text-brand-green">~/.aws</code>,{" "}
            <code className="text-brand-green">~/.ssh</code>, <code className="text-brand-green">.env</code>) masked or
            denied. Sandbox escape attempts are detected and reported; the sandbox verification suite runs on every
            release across supported OSes.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <FileCheck className="w-5 h-5 text-brand-cyan" /> 4. Layer 3 — Tamper-evident audit ledger
          </h2>
          <p>
            Every scan finding, redaction, and blocked command is appended to a hash-chained, HMAC-sealed ledger.
            Any modification, deletion, or truncation breaks the chain and is detectable with{" "}
            <code className="text-brand-green">agentshield ledger verify</code>. This gives security teams evidence
            suitable for SOC 2 / ISO 27001 control testing (CC7.2/CC7.3, A.8.15) without sending raw events off-box.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-brand-cyan" /> 5. Enterprise licensing (offline-verifiable)
          </h2>
          <p>
            Enterprise capabilities (control plane, SIEM forwarding, remote policy, SSO/RBAC, Public API) are gated
            by Ed25519-signed license keys (<code className="text-brand-green">ASHIELD-LIC-…</code>) carrying signed
            plan/seats/expiry claims. Verification is <strong className="text-white">fully offline</strong> against a
            public key embedded in the client — no phone-home, works air-gapped. Signing private keys live only in
            the billing service secret store; they are never committed to source. Keys are issued automatically after
            payment (Dodo webhook → registry → email), are idempotent per payment, and are revoked automatically on
            subscription cancellation/expiry or failed payment. The core CLI (scan/redact/sandbox) remains free under
            Apache-2.0; gate supply-chain integrity is covered in §7.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Server className="w-5 h-5 text-brand-cyan" /> 6. Control plane &amp; policy distribution
          </h2>
          <p>
            The self-hosted control plane (Enterprise plan) distributes signed remote policies to enrolled machines,
            aggregates heartbeat/incident telemetry, and exposes a scoped-key Public API (scrypt-hashed API keys,
            per-key rate limits, timing-safe comparisons). SSO supports SAML/OIDC with role-based access
            (admin / security_auditor / developer). In production mode the server fails closed: it refuses to start
            without an explicit API key, telemetry encryption key, SSO secret, and a valid enterprise license.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-brand-cyan" /> 7. Supply-chain &amp; SDLC controls
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-slate-400">
            <li><strong className="text-white">Branch protection</strong> on all flagship repositories: required tests + CodeQL checks, no direct pushes to <code>main</code>.</li>
            <li><strong className="text-white">CodeQL</strong> SAST on every PR; alerts triaged, with documented suppressions only where the flagged pattern is intentional (e.g. keyed-HMAC fingerprints).</li>
            <li><strong className="text-white">OpenSSF Scorecard</strong> publishing on flagship repos (workflow pinned to upstream v2.6.0).</li>
            <li><strong className="text-white">Secret scanning</strong> (gitleaks) in CI and pre-commit; this repository&rsquo;s own dogfood gate runs AgentShield against its diffs.</li>
            <li><strong className="text-white">Reproducibility:</strong> latency/performance benchmark gates run in CI so security changes cannot silently regress the redaction path.</li>
          </ul>
          <p>
            Known limitation, stated plainly: releases are not yet Sigstore/SLSA-attested. Package integrity currently
            rests on registry hashes and signed commits; adopting build provenance is on the roadmap and any customer
            requiring it today should pin versions and mirror artifacts into their own registry.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <AlertOctagon className="w-5 h-5 text-amber-400" /> 8. Threat model &amp; residual risk
          </h2>
          <p>
            AgentShield reduces — it does not eliminate — agent risk. A sufficiently compromised agent already running
            with the developer&rsquo;s privileges on an unsandboxed host can exfiltrate data through channels outside
            the tool layer (e.g. encoding secrets into innocent-looking file changes). AgentShield&rsquo;s value is
            defense-in-depth: it closes the accidental-leak path (the dominant real-world failure), constrains the
            malicious path with kernel confinement, and produces tamper-evident evidence for detection and response.
            Customers should combine it with least-privilege credentials (short-lived, scoped tokens), network egress
            controls, and code review of agent-produced diffs.
          </p>
        </section>

        <section className="space-y-3 p-6 rounded-2xl border border-slate-800 bg-slate-900/60">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Lock className="w-5 h-5 text-brand-green" /> 9. Assurance evidence available on request
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-slate-400">
            <li>Security questionnaire (SIG Lite) answers — see the <Link href="/trust" className="text-brand-green hover:underline">Trust Center</Link> (downloadable).</li>
            <li>Control mapping to SOC 2 TSC / ISO 27001 Annex A — Trust Center matrix.</li>
            <li><Link href="/dpa" className="text-brand-green hover:underline">DPA</Link> and sub-processor list, <Link href="/sla" className="text-brand-green hover:underline">SLA</Link>, <Link href="/terms" className="text-brand-green hover:underline">Terms</Link>.</li>
            <li>Executed mutual NDA — generate one instantly in the Trust Center, or email security@ritualdev.in.</li>
            <li>Latest Scorecard/CodeQL status for flagship repos — links in the Trust Center.</li>
          </ul>
          <p className="text-xs text-slate-500">
            RitualDev Lab &middot; security@ritualdev.in &middot; disclosure policy: /.well-known/security.txt (RFC 9116).
            We do not claim SOC 2 / ISO certification; we provide engineering controls and evidence mapped to those
            frameworks.
          </p>
        </section>
      </div>
    </div>
  );
}
