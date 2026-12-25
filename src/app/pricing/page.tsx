"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Shield,
  ArrowRight,
  Lock,
  Server,
  Terminal,
  KeyRound,
  CreditCard,
  Wrench,
  Layers,
  Zap,
  Sparkles,
  Package,
  Mail,
} from "lucide-react";
import { buildCloudOrPrivateCheckoutUrl, buildTeamProductCheckoutUrl } from "@/lib/checkout-urls.js";

export default function PricingPage() {
  const [githubUsername, setGithubUsername] = useState("");
  const [workEmail, setWorkEmail] = useState("");

  const openExternalCheckout = (url: string) => {
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-16">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs font-mono text-slate-400 border-b border-slate-800 pb-4">
        <Link href="/" className="hover:text-brand-green">Home</Link>
        <span>/</span>
        <span className="text-brand-green font-bold">Unified Platform Pricing</span>
      </div>

      {/* Hero Header */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-green/10 border border-brand-green/30 text-brand-neon text-xs font-mono">
          <CreditCard className="w-3.5 h-3.5" />
          <span>AgentShield Core Defense Suite &middot; AgentShield + DBShield + SkillPrism</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-white">
          Clear <span className="text-brand-neon">AgentShield &amp; Suite Pricing</span>
        </h1>
        <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
          Start free forever at <strong>$0</strong> with our Apache-2.0 / MIT local CLIs (plus 3 free seats on <Link href="/cloud" className="text-brand-cyan underline">/cloud</Link>). Upgrade only for managed team relays &amp; MDM fleet policies (<strong>$19/seat/mo</strong>) or air-gapped Private VPC compliance (<strong>$49/seat/mo</strong>). Separate kits &amp; audits live at the bottom under Add-Ons.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-xs font-mono">
          <a href="#core-matrix" className="px-3.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-brand-neon text-slate-200 transition-colors">
            Compare Tiers (&darr;)
          </a>
          <a href="#addons-services" className="px-3.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-purple-400 text-slate-300 transition-colors">
            MCP Kits &amp; Audits (Add-Ons &darr;)
          </a>
        </div>
      </div>

      {/* Optional Pre-fill Checkout Metadata */}
      <div className="max-w-2xl mx-auto glass-panel rounded-2xl p-5 border border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-[11px] font-mono text-slate-400 uppercase mb-1.5">
            Work Email (for Ed25519 License Delivery)
          </label>
          <input
            type="email"
            placeholder="engineer@company.com"
            value={workEmail}
            onChange={(e) => setWorkEmail(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-brand-neon"
          />
        </div>
        <div>
          <label className="block text-[11px] font-mono text-slate-400 uppercase mb-1.5">
            GitHub Username / Org (Optional)
          </label>
          <input
            type="text"
            placeholder="@acme-eng"
            value={githubUsername}
            onChange={(e) => setGithubUsername(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-brand-neon"
          />
        </div>
      </div>

      {/* 3 Core Unified Agent Defense Platform Tiers */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* Tier 1: Community OSS */}
        <div className="glass-panel rounded-3xl p-8 border border-slate-800 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-slate-900 border border-slate-700 text-xs font-mono text-slate-300 font-bold">
                Community OSS
              </span>
              <Terminal className="w-5 h-5 text-slate-400" />
            </div>
            <div>
              <div className="text-4xl font-black text-white font-mono">
                $0<span className="text-sm font-normal text-slate-400"> / forever</span>
              </div>
              <p className="text-xs text-slate-400 mt-1.5 font-mono">
                Apache-2.0 / MIT &middot; Local Workstation Only
              </p>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              Full local runtime protection for individual developers using Claude Code, Cursor, or Windsurf.
            </p>
            <ul className="space-y-2.5 text-sm text-slate-300 pt-2">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-brand-neon shrink-0 mt-0.5" />
                <span>AgentShield OS kernel sandbox (Landlock, Seatbelt, AppContainer)</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-brand-neon shrink-0 mt-0.5" />
                <span>DBShield local wire proxy &amp; lock-free dry-run rollbacks</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-brand-neon shrink-0 mt-0.5" />
                <span>SkillPrism local JIT context compactor CLI</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-brand-neon shrink-0 mt-0.5" />
                <span>Local tamper-evident audit ledger, VS Code extension &amp; Free Cloud trial (up to 3 seats / 500 events/mo on <Link href="/cloud" className="text-brand-cyan underline">/cloud</Link>)</span>
              </li>
            </ul>
          </div>
          <Link
            href="/docs"
            className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white font-mono text-xs font-bold text-center transition-colors"
          >
            npx @ritualdev-lab/agentshield init
          </Link>
        </div>

        {/* Tier 2: Team Gate + Relay (Recommended) */}
        <div className="glass-panel rounded-3xl p-8 border-2 border-brand-green/60 bg-emerald-950/15 flex flex-col justify-between space-y-6 relative shadow-[0_0_40px_rgba(0,245,155,0.08)]">
          <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-brand-neon text-slate-950 text-[11px] font-mono font-black uppercase tracking-wider">
            Most Popular for Teams
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-brand-green/15 border border-brand-green/40 text-xs font-mono text-brand-neon font-bold">
                Cloud Team &amp; Policy Gate
              </span>
              <Shield className="w-5 h-5 text-brand-neon" />
            </div>
            <div>
              <div className="text-4xl font-black text-white font-mono">
                $19<span className="text-sm font-normal text-slate-400"> / seat / mo</span>
              </div>
              <p className="text-xs text-emerald-300 mt-1.5 font-mono">
                Offline-Verifiable Ed25519 License Key &middot; Cancel Anytime
              </p>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">
              Centralized CI/CD guardrails, team ChatOps database approvals, and org-wide browser DLP sync.
            </p>
            <ul className="space-y-2.5 text-sm text-slate-200 pt-2">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-brand-neon shrink-0 mt-0.5" />
                <span>Everything in Community OSS, plus org policy URL sync</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-brand-neon shrink-0 mt-0.5" />
                <span>Managed Slack &amp; MS Teams interactive DB approval relay</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-brand-neon shrink-0 mt-0.5" />
                <span>Strict GitHub Actions / GitLab CI SARIF secret &amp; AST PR gates</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-brand-neon shrink-0 mt-0.5" />
                <span>PromptShield MV3 browser DLP policy sync across Chrome &amp; Edge</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-brand-neon shrink-0 mt-0.5" />
                <span>30-day cloud mutation audit trail &amp; priority email support</span>
              </li>
            </ul>
          </div>
          <div className="space-y-2.5">
            <Link
              href="/cloud"
              className="w-full py-3.5 px-4 rounded-xl bg-brand-neon hover:bg-emerald-400 text-slate-950 font-mono text-xs font-black uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4" />
              <span>Start Free in Cloud (3 Seats Free)</span>
            </Link>
            <button
              type="button"
              onClick={() =>
                openExternalCheckout(
                  buildTeamProductCheckoutUrl({
                    tier: "agentshield_team_19",
                    customerEmail: workEmail,
                    githubUsername,
                  })
                )
              }
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-mono text-xs font-semibold transition-colors"
            >
              Direct Team Checkout ($19/seat/mo)
            </button>
          </div>
        </div>

        {/* Tier 3: Enterprise Air-Gapped VPC */}
        <div className="glass-panel rounded-3xl p-8 border border-purple-500/40 bg-purple-950/10 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-purple-500/15 border border-purple-500/40 text-xs font-mono text-purple-300 font-bold">
                Enterprise VPC Fleet
              </span>
              <Lock className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <div className="text-4xl font-black text-white font-mono">
                $49<span className="text-sm font-normal text-slate-400"> / seat / mo</span>
              </div>
              <p className="text-xs text-purple-300 mt-1.5 font-mono">
                Or $25k–$50k/yr 60-Day Private VPC Pilot
              </p>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              Dedicated air-gapped Kubernetes deployment with SSO, SIEM streaming, and custom SLAs.
            </p>
            <ul className="space-y-2.5 text-sm text-slate-300 pt-2">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                <span>Air-gapped Kubernetes Helm suite &amp; AWS/Azure/GCP Private VPC Terraform</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                <span>Okta / Microsoft Entra ID / Google OIDC SSO + 4-role RBAC (Owner, Security Admin, Approver, Viewer)</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                <span>Splunk, Datadog &amp; Sentinel CEF SIEM log shipping</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                <span>SIG Lite 2026 &amp; SOC 2 / ISO 27001 control alignment trust package</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                <span>24/7 &lt;1h P1 response SLA, Break-Glass override &amp; private Slack Connect channel</span>
              </li>
            </ul>
          </div>
          <div className="space-y-2.5">
            <Link
              href="/enterprise/pilot"
              className="w-full py-3.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-mono text-xs font-black uppercase tracking-wider text-center block transition-colors"
            >
              Request 60-Day VPC Pilot
            </Link>
            <button
              type="button"
              onClick={() =>
                openExternalCheckout(
                  buildTeamProductCheckoutUrl({
                    tier: "agentshield_enterprise_49",
                    customerEmail: workEmail,
                    githubUsername,
                  })
                )
              }
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-mono text-xs font-semibold transition-colors"
            >
              Direct Seat Checkout ($49/seat/mo)
            </button>
          </div>
        </div>
      </section>

      {/* Managed Infrastructure Bundle: SkillPrism Redis Hub ($99/mo) */}
      <section className="glass-panel rounded-3xl p-6 sm:p-8 border border-cyan-500/40 bg-cyan-950/15 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-brand-cyan font-bold uppercase tracking-wider">
            <Zap className="w-4 h-4" />
            <span>Team Infrastructure Bundle &middot; Flat Monthly Rate</span>
          </div>
          <h2 className="text-2xl font-bold text-white">
            SkillPrism Managed Redis Hub + DBShield Team Relay — <span className="text-brand-cyan font-mono">$99/mo</span>
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Share compacted MCP tool receipts across your entire engineering organization (&lt;14ms P99 via 3-AZ Redis Sentinel) to cut prompt token costs by 98%+, bundled with OpenTelemetry FinOps dashboards and DBShield Slack approval routing.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 shrink-0 w-full lg:w-auto">
          <Link
            href="/finops-calculator"
            className="px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-mono text-xs font-bold text-center transition-colors"
          >
            Calculate Token ROI
          </Link>
          <button
            type="button"
            onClick={() =>
              openExternalCheckout(
                buildCloudOrPrivateCheckoutUrl({
                  tier: "team_hub_99",
                  customerEmail: workEmail,
                  githubUsername,
                })
              )
            }
            className="px-5 py-3 rounded-xl bg-brand-cyan hover:bg-cyan-400 text-slate-950 font-mono text-xs font-black uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
          >
            <Server className="w-4 h-4" />
            <span>Launch Team Hub ($99/mo)</span>
          </button>
        </div>
      </section>

      {/* Unmistakable 3-Column Feature Comparison Matrix */}
      <section id="core-matrix" className="glass-panel rounded-3xl p-6 sm:p-8 border border-slate-800 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="text-xs font-mono text-brand-neon uppercase tracking-wider font-bold">
              AgentShield + DBShield + SkillPrism Feature Breakdown
            </div>
            <h2 className="text-2xl font-extrabold text-white mt-1">
              Side-by-Side Core Suite Comparison
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-400">
            Zero telemetry in OSS &middot; Air-gapped mode supported across all plans
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-slate-300 font-mono">
                <th className="py-3 pr-4 font-bold text-slate-200">Capability</th>
                <th className="py-3 px-4 font-bold text-slate-200">Community OSS ($0)</th>
                <th className="py-3 px-4 font-bold text-brand-neon">Cloud Team ($19/seat/mo)</th>
                <th className="py-3 pl-4 font-bold text-purple-300">Enterprise VPC ($49/seat/mo)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-300">
              {[
                [
                  "AgentShield Runtime & Sandbox",
                  "Landlock / bwrap / Seatbelt / AppContainer + <1ms secret redactor",
                  "Included + org deny/allow rulesets",
                  "Included + custom canary tripwires",
                ],
                [
                  "Hard Deny Wall & Egress Proxy",
                  "PreToolUse file/bash hooks + shld_proxy_ fake-token proxy",
                  "Org-wide allowlist policy sync",
                  "Strict network egress & break-glass audit",
                ],
                [
                  "DBShield SQL Firewall",
                  "Local proxy, DDL/DELETE bans, dry-run rollback & PII masking",
                  "Managed Slack & MS Teams 2-man approval relay",
                  "VPC relay + multi-approver RBAC enforcement",
                ],
                [
                  "SkillPrism Token Compaction",
                  "Local BM25 CLI, IDE wrapper & live $ savings receipts",
                  "Shared team stats (or add $99/mo Redis Hub)",
                  "Dedicated air-gapped 3-AZ Redis VPC cluster",
                ],
                [
                  "MDM Fleet Rollout & /cloud",
                  "Local fleet-enroll + up to 3 seats / 500 events on /cloud",
                  "Unlimited seats + signed policy sync + .msi/.pkg/.deb",
                  "Intune/Jamf MDM enrollment + 4-role RBAC",
                ],
                [
                  "CI/CD, SSO, SIEM & Compliance",
                  "Local HMAC-SHA256 ledger & CLI SARIF export",
                  "GitHub/GitLab SARIF PR gates + 30-day cloud retention",
                  "Okta/Entra SSO, Splunk/Datadog CEF, Helm, SOC 2 & <1h SLA",
                ],
              ].map(([cap, oss, team, ent]) => (
                <tr key={cap} className="hover:bg-slate-900/40 transition-colors">
                  <td className="py-3.5 pr-4 font-semibold text-white whitespace-nowrap">{cap}</td>
                  <td className="py-3.5 px-4 text-slate-300">{oss}</td>
                  <td className="py-3.5 px-4 text-emerald-200">{team}</td>
                  <td className="py-3.5 pl-4 text-purple-200">{ent}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Direct Pay — No Account Required Fulfillment Explainer */}
      <section className="glass-panel rounded-3xl p-6 sm:p-8 border border-emerald-500/30 bg-slate-950/70 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="text-xs font-mono text-brand-neon font-bold uppercase tracking-wider">
              Direct Pay · No Account Login Required
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mt-1">
              What Happens Next After You Pay?
            </h2>
          </div>
          <Link
            href="/device"
            className="text-xs font-mono font-bold text-brand-cyan hover:text-white shrink-0 inline-flex items-center gap-1"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Workstation CLI Activation (/device) &rarr;</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs font-mono">
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1.5">
            <div className="text-brand-neon font-bold">1. Direct Dodo Checkout</div>
            <p className="text-slate-300 font-sans leading-relaxed">
              No RitualDev password or signup needed. Pay by card, Apple Pay, Google Pay, or UPI — Dodo emails your official PDF GST/VAT receipt + cancellation link.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1.5">
            <div className="text-brand-cyan font-bold">2. Webhook Mints Ed25519 JWT</div>
            <p className="text-slate-300 font-sans leading-relaxed">
              Signed webhook (<code className="text-brand-cyan">/api/webhooks/dodo</code>) automatically mints an offline-verifiable Ed25519 license key bound to your email/org.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1.5">
            <div className="text-purple-300 font-bold">3. Auto GitHub / Tenant Provision</div>
            <p className="text-slate-300 font-sans leading-relaxed">
              Core packages (<code className="text-purple-300">-Core</code>) invite your GitHub username automatically; Team plans provision your relay URL / Redis config via email.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1.5">
            <div className="text-amber-300 font-bold">4. Run Locally or Contact Support</div>
            <p className="text-slate-300 font-sans leading-relaxed">
              Need an instant key re-send? Retrieve your license anytime in the{" "}
              <Link href="/portal" className="text-brand-neon underline">Customer Portal</Link>{" "}
              with your Dodo payment ID, or email security@ritualdev.in.
            </p>
          </div>
        </div>
      </section>

      {/* Secondary Zone: Optional Add-Ons, Standalone Tools & Services */}
      <section id="addons-services" className="space-y-8 pt-6 border-t-2 border-slate-800/90">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/30 text-[11px] font-mono text-purple-300 uppercase tracking-wider font-bold mb-2">
              Optional Add-Ons &amp; Services (Separate From Core AgentShield)
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
              Standalone Tools, Starter Kits &amp; Engineering Services
            </h2>
            <p className="text-sm text-slate-400 mt-1 max-w-3xl">
              None of these add-ons are required to use AgentShield, DBShield, or SkillPrism. Pick individual add-ons, MCP developer kits, private Core repos, or fixed-scope security audits below.
            </p>
          </div>
        </div>

        {/* Row A: Individual Pro, Runtime & Context Products */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              tier: "ritual_pro_15",
              badge: "INDIVIDUAL SUITE",
              name: "Ritual Pro Individual License",
              price: "$15",
              unit: "/ mo",
              desc: "Unlocks Pro CLI entitlements across AgentShield DLP heuristics, Poly S3 remote cache, SkillPrism compaction, MockForge Lite, and FinePrint ToS scanner.",
              cta: "Subscribe Ritual Pro ($15/mo)",
            },
            {
              tier: "agentshield_team_19",
              badge: "CI/CD PR GATE",
              name: "AgentShield Team & CI Gate",
              price: "$19",
              unit: "/ seat / mo",
              desc: "Org-wide policy URL sync, strict GitHub/GitLab SARIF AST PR blocking, and IDE rule enforcement across Cursor, VS Code & Windsurf.",
              cta: "Checkout AgentShield Team ($19)",
            },
            {
              tier: "websec_team_19",
              badge: "AST SECURITY",
              name: "WebSecAuditor Team PR Gate",
              price: "$19",
              unit: "/ seat / mo",
              desc: "Automated taint analysis, secret scanning, and 1-click patch suggestions on pull requests with team policy thresholds.",
              cta: "Checkout WebSecAuditor ($19)",
            },
            {
              tier: "ctxguard_team_29",
              badge: "$0 MIT CLI + TEAM PROXY",
              name: "ctxguard Context & Prompt-Cache Gateway",
              price: "$29",
              unit: "/ mo team (CLI $0)",
              desc: "Free MIT CLI, Rust Tree-sitter AST skeletons, Python SDK & Go proxy ($0). Paid Team plan adds managed shared OTel compliance telemetry & fleet policy support.",
              cta: "Get ctxguard Team ($29/mo)",
            },
            {
              tier: "dbshield_team_29",
              badge: "CHATOPS PROXY",
              name: "DBShield Team Slack/Teams Relay",
              price: "$29",
              unit: "/ mo flat",
              desc: "Hosted two-man HMAC approval relay for Slack and Microsoft Teams blocking destructive agent SQL mutations before commit.",
              cta: "Subscribe DBShield Relay ($29/mo)",
            },
            {
              tier: "skillprism_recruiter_29",
              badge: "VERIFIED PROOFS",
              name: "SkillPrism Recruiter & Team Proofs",
              price: "$29",
              unit: "/ mo",
              desc: "Cryptographically signed agentic engineering evaluation proofs and token telemetry verification for hiring & team benchmarks.",
              cta: "Subscribe Recruiter Proofs ($29/mo)",
            },
          ].map((item) => (
            <div key={item.tier} className="glass-panel rounded-2xl p-6 border border-slate-800 flex flex-col justify-between space-y-5">
              <div className="space-y-2.5">
                <span className="inline-block text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-brand-cyan">
                  {item.badge}
                </span>
                <h3 className="text-lg font-bold text-white">{item.name}</h3>
                <div className="text-3xl font-black text-white font-mono">
                  {item.price}<span className="text-xs font-normal text-slate-400"> {item.unit}</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  openExternalCheckout(
                    buildTeamProductCheckoutUrl({
                      tier: item.tier,
                      customerEmail: workEmail,
                      githubUsername,
                    })
                  )
                }
                className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-brand-neon text-brand-neon font-mono text-xs font-bold transition-colors"
              >
                {item.cta}
              </button>
            </div>
          ))}
        </div>

        {/* Row B: Poly Cloud, Shared Redis Hubs & Private Core Repos */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              tier: "poly_cloud_pro_29",
              badge: "POLY CLOUD CACHE",
              name: "Poly Remote Cache Pro (50 GB)",
              price: "$29",
              unit: "/ mo",
              desc: "Shared artifact & lockfile remote cache across 60 package ecosystems for CI runners, paired with OIDC tokenless auth.",
              cta: "Subscribe Poly Pro ($29/mo)",
            },
            {
              tier: "poly_cloud_enterprise_199",
              badge: "SLSA + 500 GB",
              name: "Poly Cloud Enterprise + SLSA",
              price: "$199",
              unit: "/ mo",
              desc: "500 GB multi-region remote artifact cache with cryptographic SLSA provenance attestations and air-gapped mirror controls.",
              cta: "Subscribe Poly Enterprise ($199/mo)",
            },
            {
              tier: "private_compliance_kit",
              badge: "ONE-TIME PACK",
              name: "Private Enterprise Compliance Kit",
              price: "$199",
              unit: "one-time",
              desc: "Offline-verifiable enterprise license bundle, SIG Lite / SOC 2 / ISO control mappings, Helm charts, and air-gapped deployment playbooks.",
              cta: "Buy Compliance Kit ($199)",
            },
            {
              tier: "promptshield_pro_49",
              badge: "INCLUDES -CORE REPO",
              name: "PromptShield Fleet + Core Repo",
              price: "$49",
              unit: "/ mo",
              desc: "Browser DLP policy sync plus automated GitHub collaborator invite to private RitualDev-Lab/PromptShield-Core.",
              cta: "Subscribe PromptShield Pro ($49/mo)",
            },
            {
              tier: "mockforge_pro_49",
              badge: "INCLUDES -CORE REPO",
              name: "MockForge Masking Pro + Core Repo",
              price: "$49",
              unit: "/ mo",
              desc: "Production schema masking, CDC/Kafka synthetic fixtures, and automated GitHub invite to private RitualDev-Lab/MockForge-Core.",
              cta: "Subscribe MockForge Pro ($49/mo)",
            },
            {
              tier: "fineprint_pro_79",
              badge: "INCLUDES -CORE REPO",
              name: "FinePrint Playbook Pro + Core Repo",
              price: "$79",
              unit: "/ mo",
              desc: "Corporate NDA/MSA contract intelligence rulesets plus automated GitHub invite to private RitualDev-Lab/FinePrintAI-Core.",
              cta: "Subscribe FinePrint Pro ($79/mo)",
            },
          ].map((item) => (
            <div key={item.tier} className="glass-panel rounded-2xl p-6 border border-slate-800 flex flex-col justify-between space-y-5">
              <div className="space-y-2.5">
                <span className="inline-block text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-purple-950/60 border border-purple-500/30 text-purple-300">
                  {item.badge}
                </span>
                <h3 className="text-lg font-bold text-white">{item.name}</h3>
                <div className="text-3xl font-black text-white font-mono">
                  {item.price}<span className="text-xs font-normal text-slate-400"> {item.unit}</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  openExternalCheckout(
                    buildTeamProductCheckoutUrl({
                      tier: item.tier,
                      customerEmail: workEmail,
                      githubUsername,
                    })
                  )
                }
                className="w-full py-2.5 px-4 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/40 text-purple-200 hover:text-white font-mono text-xs font-bold transition-colors"
              >
                {item.cta}
              </button>
            </div>
          ))}
        </div>

        {/* Row C: Optional Developer Starter Kits, Partner Placements & Turnkey Services */}
        <div className="glass-panel rounded-3xl p-6 sm:p-8 border border-slate-800 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-purple-300 font-bold uppercase">
                <Package className="w-4 h-4" />
                <span>Add-On Developer Kits &amp; Done-For-You Builds (Separate From AgentShield)</span>
              </div>
              <h3 className="text-xl font-bold text-white mt-1">MCP Monetize Kits ($39–$99) &amp; Turnkey MCP Builds</h3>
            </div>
            <Link href="/mcp-builder" className="text-xs font-mono text-brand-cyan hover:text-white font-bold">
              View Full MCP Builder Specs &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { tier: "mcp_starter_49", name: "MCP Monetize Kit", price: "$49", sub: "One-time boilerplate" },
              { tier: "mcp_pack_fintech_39", name: "Fintech Connector Pack", price: "$39", sub: "Stripe / billing MCP" },
              { tier: "mcp_pack_database_49", name: "Database Connector Pack", price: "$49", sub: "SQL & warehouse MCP" },
              { tier: "mcp_pack_devops_49", name: "DevOps K8s Connector Pack", price: "$49", sub: "Cloud & K8s MCP" },
              { tier: "mcp_pack_all_99", name: "All-Access MCP Bundle", price: "$99", sub: "All connector packs" },
              { tier: "turnkey_starter_250", name: "Turnkey Starter Build", price: "$250", sub: "50% deposit ($500 total)" },
              { tier: "turnkey_pro_750", name: "Turnkey Pro Build", price: "$750", sub: "50% deposit ($1,500 total)" },
              { tier: "turnkey_enterprise_1750", name: "Turnkey Enterprise Build", price: "$1,750", sub: "50% deposit ($3,500 total)" },
            ].map((pack) => (
              <div key={pack.tier} className="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 flex flex-col justify-between space-y-3">
                <div>
                  <div className="text-sm font-bold text-white">{pack.name}</div>
                  <div className="text-xl font-black text-brand-neon font-mono mt-1">{pack.price}</div>
                  <div className="text-[11px] font-mono text-slate-400">{pack.sub}</div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openExternalCheckout(
                      buildTeamProductCheckoutUrl({
                        tier: pack.tier,
                        customerEmail: workEmail,
                        githubUsername,
                      })
                    )
                  }
                  className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-white font-mono text-[11px] font-bold transition-colors"
                >
                  Checkout ({pack.price})
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Row D: Always-Free ($0 Open Source) Inventory */}
        <div className="glass-panel rounded-2xl p-6 border border-slate-800/90 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-brand-neon font-bold uppercase">
              <Sparkles className="w-4 h-4" />
              <span>Always $0 Free Open Source (MIT / Apache-2.0)</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Full local runtime &amp; dev tools require zero keys or accounts: <strong>AgentShield</strong>, <strong>DBShield</strong>, <strong>SkillPrism</strong>, <strong>ctxguard</strong>, <strong>Poly</strong> (60 package ecosystems), <strong>DevShelf</strong>, <strong>MCPShelf</strong>, <strong>LocalRAG-Kit</strong>, and <strong>Awesome AI Agent Security</strong>.
            </p>
          </div>
          <Link
            href="/projects"
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-brand-neon font-mono text-xs font-bold shrink-0"
          >
            Explore All OSS Repos &rarr;
          </Link>
        </div>
      </section>

      {/* Clean Secondary Ecosystem Banners */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-panel rounded-2xl p-6 border border-indigo-500/40 bg-indigo-950/15 md:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-xs font-mono text-indigo-300 font-bold uppercase tracking-wider">
              DevPulse Cloud Observability (Separate SaaS) &middot; Free ($0) / Pro ($14/mo) / Team ($49/mo)
            </div>
            <h3 className="text-lg font-bold text-white">
              Multi-Git PRs, 41+ Registries, OTLP Traces, Loki Logs &amp; Crash Replay
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Opt-in hosted developer mission control at <code className="text-indigo-300">devpulse.ritualdev.in</code> (or self-hosted MIT via Cloudflare Workers / Docker / Kubernetes Helm). Separate from our air-gapped local CLI tools; see{" "}
              <Link href="/privacy/devpulse" className="text-indigo-300 underline">DevPulse Cloud Privacy &amp; DPA</Link>.
            </p>
          </div>
          <a
            href="https://devpulse.ritualdev.in/dashboard?demo=1"
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-mono text-xs font-bold shrink-0 text-center transition-colors"
          >
            Open DevPulse Live Demo &rarr;
          </a>
        </div>

        <div className="glass-panel rounded-2xl p-6 border border-slate-800 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono text-sky-400 font-bold">
              <Layers className="w-4 h-4" />
              <span>DevShelf Ecosystem Sponsorships</span>
            </div>
            <h3 className="text-lg font-bold text-white">DevShelf Partner Placements (From $19/mo · $9 Starter)</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Starter Verified Listing ($9 one-time), Launch Boosts ($19/30d), Category Exclusive ($39/mo), MCP Pro Pins ($49/mo), Category Combos ($79/mo), and Custom Sponsorships across 650+ dossiers and <code className="text-slate-300">npx devshelf mcp</code>.
            </p>
          </div>
          <Link
            href="/partners"
            className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-sky-400 hover:text-white transition-colors"
          >
            <span>Explore Partner Tiers</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="glass-panel rounded-2xl p-6 border border-slate-800 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono text-purple-400 font-bold">
              <Wrench className="w-4 h-4" />
              <span>Productized Security Audits &amp; MCP Engineering</span>
            </div>
            <h3 className="text-lg font-bold text-white">24h AI Security Audits ($199–$399) &amp; MCP Builds</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Book a 24-hour Pre-Launch AI Security Audit (Starter $199 / Deep Pro $399 with signed remediation report), or launch a custom MCP server via our builder &amp; turnkey tracks.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-xs font-mono font-bold">
            <Link href="/mcp-builder" className="inline-flex items-center gap-1.5 text-purple-400 hover:text-white transition-colors">
              <span>MCP Builder ($349–$699)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link href="/audit" className="inline-flex items-center gap-1.5 text-emerald-400 hover:text-white transition-colors">
              <span>Security Audits ($199–$399)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <a href="mailto:hello@ritualdev.in" className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors">
              <Mail className="w-3.5 h-3.5" />
              <span>Billing Support</span>
            </a>
          </div>
        </div>
      </section>

      {/* Billing & Licensing Assurance Strip */}
      <section className="p-6 rounded-2xl bg-slate-950/80 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-slate-400">
        <div>
          <strong className="text-white">Global Tax-Compliant Billing:</strong> Powered by Dodo Payments (Credit Cards, Apple Pay, Google Pay, Indian UPI) with automated GST/VAT invoices. Recurring subscriptions include a 7-day refund window; see{" "}
          <Link href="/terms" className="text-brand-neon underline">Terms of Service</Link>.
        </div>
        <Link href="/device" className="text-brand-cyan hover:text-white shrink-0 font-bold">
          Activate CLI Device &rarr;
        </Link>
      </section>
    </div>
  );
}
