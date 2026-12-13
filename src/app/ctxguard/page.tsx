"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Cpu,
  Terminal,
  CheckCircle2,
  Copy,
  ExternalLink,
  ShieldCheck,
  Server,
  FileCode2,
  Lock,
  Layers,
} from "lucide-react";
import TeamCheckoutBanner from "@/components/TeamCheckoutBanner";

export default function CtxGuardPage() {
  const [copied, setCopied] = useState<string | null>(null);

  const copyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs font-mono text-slate-400 mb-8">
        <Link href="/" className="hover:text-brand-cyan">Home</Link>
        <span>/</span>
        <span className="text-brand-cyan">ctxguard</span>
      </div>

      {/* Hero Header */}
      <div className="border-b border-slate-800 pb-12">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-2xl bg-cyan-500/10 text-brand-cyan border border-cyan-500/30">
            <Cpu className="w-8 h-8" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">ctxguard</h1>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/40 text-xs font-mono">
                v0.1.4 · 70%+ Context Cut
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-slate-300 border border-slate-700 text-xs font-mono">
                MIT Open Source
              </span>
            </div>
            <p className="text-slate-400 text-sm sm:text-base font-mono mt-1">
              Rust Tree-Sitter AST Skeletons, Prompt-Cache Proxy &amp; Secret-Redacting Context Firewall
            </p>
          </div>
        </div>

        <p className="mt-4 text-base sm:text-lg text-slate-300 max-w-4xl leading-relaxed">
          In multi-turn coding agent loops (Claude Code, Cursor, Windsurf, Antigravity), dumping one large file or verbose test log gets re-billed across every subsequent turn.{" "}
          <code className="text-brand-cyan">ctxguard</code> intercepts and compacts payloads before prompt ingestion — keeping KV prompt-cache prefixes aligned while redacting secrets and enforcing TOML sandbox policies.
        </p>

        {/* Quick Install Bars */}
        <div className="mt-8 flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 font-mono text-xs text-slate-200">
            <span className="text-brand-cyan">$</span>
            <span>npx -y @ritualdev-lab/ctxguard bench --sample</span>
            <button
              type="button"
              onClick={() => copyText("npx -y @ritualdev-lab/ctxguard bench --sample", "bench")}
              className="ml-2 text-slate-400 hover:text-white"
              aria-label="Copy benchmark command"
            >
              {copied === "bench" ? <CheckCircle2 className="w-3.5 h-3.5 text-brand-neon" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 font-mono text-xs text-slate-200">
            <span className="text-brand-cyan">$</span>
            <span>npx @ritualdev-lab/ctxguard init --policy</span>
            <button
              type="button"
              onClick={() => copyText("npx @ritualdev-lab/ctxguard init --policy", "npm")}
              className="ml-2 text-slate-400 hover:text-white"
              aria-label="Copy npm command"
            >
              {copied === "npm" ? <CheckCircle2 className="w-3.5 h-3.5 text-brand-neon" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 font-mono text-xs text-slate-200">
            <span className="text-brand-neon">$</span>
            <span>pip install ritualdev-ctxguard</span>
            <button
              type="button"
              onClick={() => copyText("pip install ritualdev-ctxguard", "pypi")}
              className="ml-2 text-slate-400 hover:text-white"
              aria-label="Copy pip command"
            >
              {copied === "pypi" ? <CheckCircle2 className="w-3.5 h-3.5 text-brand-neon" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>

          <Link
            href="https://github.com/RitualDev-Lab/ctxguard"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-mono text-xs flex items-center gap-1.5 transition-colors"
          >
            <span>GitHub Repo</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </Link>

          <Link
            href="https://www.npmjs.com/package/@ritualdev-lab/ctxguard"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 font-mono text-xs flex items-center gap-1.5 transition-colors"
          >
            <span>npm Package</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Multi-Engine Architecture Grid */}
      <section className="py-14 border-b border-slate-800 space-y-8">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-brand-cyan uppercase tracking-wider mb-1">
            <Layers className="w-4 h-4" />
            <span>Multi-Engine Architecture</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white">
            Rust Native Core + Go High-Throughput Proxy + TypeScript CLI &amp; MCP
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: FileCode2,
              title: "Tree-Sitter AST Skeletons",
              desc: "Extracts TypeScript, TSX, JS, Python, Rust, and Go signatures with SHA-256 session diff stubs on unchanged files.",
            },
            {
              icon: Server,
              title: "Prompt-Cache Reverse Proxy",
              desc: "Go (:4871) & TypeScript (:4870) Anthropic/OpenAI proxy sorts tools deterministically, injects cache_control breakpoints, and exports Prometheus/OTel metrics.",
            },
            {
              icon: ShieldCheck,
              title: "Pre-Ingestion Secret Redaction",
              desc: "Strips ANSI noise, folds repetitive logs, and redacts API keys/credentials inside tool outputs before prompts hit model providers.",
            },
            {
              icon: Lock,
              title: "TOML Policy & HMAC Audit",
              desc: "Enforces ctxguard.toml filesystem/command guardrails with CSPRNG-seeded HMAC-SHA256 audit chains verifiable via ctxguard audit verify.",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-3">
                <div className="p-2.5 rounded-xl bg-cyan-500/10 text-brand-cyan border border-cyan-500/30 w-fit">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-white">{card.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Common CLI Workflows */}
      <section className="py-12 border-b border-slate-800 space-y-6">
        <div className="flex items-center gap-2 text-xs font-mono text-brand-neon uppercase tracking-wider">
          <Terminal className="w-4 h-4" />
          <span>Distribution Channels</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 font-mono text-xs">
          <div className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-2">
            <div className="text-white font-bold text-sm">npm CLI &amp; Native Binaries</div>
            <code className="block p-3 rounded-xl bg-slate-950 border border-slate-800 text-brand-cyan">
              npx @ritualdev-lab/ctxguard wrap --max-tokens 2000 -- npm test
            </code>
            <p className="text-slate-400 font-sans">Prebuilt native binaries published for Linux x64, Linux ARM64, Windows x64, and macOS arm64, with zero-dependency ts-fallback everywhere Node 20+ runs.</p>
          </div>
          <div className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-2">
            <div className="text-white font-bold text-sm">PyPI SDK (ritualdev-ctxguard)</div>
            <code className="block p-3 rounded-xl bg-slate-950 border border-slate-800 text-brand-neon">
              pip install ritualdev-ctxguard
            </code>
            <p className="text-slate-400 font-sans">Zero-dependency Python SDK wrapping CLI AST skeletons, log folding, and policy checks.</p>
          </div>
          <div className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-2">
            <div className="text-white font-bold text-sm">Container &amp; Helm Sidecar</div>
            <code className="block p-3 rounded-xl bg-slate-950 border border-slate-800 text-purple-300">
              docker pull ghcr.io/ritualdev-lab/ctxguard:latest
            </code>
            <p className="text-slate-400 font-sans">Deploy team Go reverse proxy + Prometheus + Grafana ROI dashboards via Helm or Compose.</p>
          </div>
        </div>
      </section>

      {/* Team Upgrade Checkout Banner */}
      <TeamCheckoutBanner
        eyebrow="Optional Team &amp; Compliance Add-On"
        heading="Upgrade Only When Your Team Needs Shared Governance"
        subheading="The ctxguard CLI, Go/TS proxies, Rust AST core, VS Code extension, and Python SDK are MIT-licensed ($0). Add an Ed25519 Team license for shared OTel governance, multi-seat policy distribution, and priority engineering support."
        plans={[
          {
            tierKey: "ctxguard_team_29",
            name: "ctxguard Team Context Proxy",
            price: "$29",
            period: "/ mo flat",
            badge: "Team Proxy + OTel",
            description: "Shared team prompt-cache proxy configuration, policy rollout tokens, and priority email support.",
            features: [
              "Everything in MIT Open-Source Core ($0)",
              "Offline-verifiable Ed25519 Team JWT License",
              "Multi-user OTel & Prometheus Grafana setup pack",
              "Direct Dodo GST/VAT invoice & priority SLA",
            ],
            ctaLabel: "Subscribe ctxguard Team ($29/mo)",
            featured: true,
            accent: "cyan",
          },
          {
            tierKey: "ritual_pro_15",
            name: "Ritual Pro Individual Suite",
            price: "$15",
            period: "/ mo",
            badge: "Solo Suite Pro",
            description: "All-in-one individual developer license across AgentShield DLP, Poly remote cache, SkillPrism, MockForge & FinePrint.",
            features: [
              "Offline Ed25519 Suite License Token",
              "AgentShield DLP heuristics + Poly S3 cache",
              "SkillPrism compaction + MockForge Lite + FinePrint ToS",
              "Zero account login needed — instant webhook mint",
            ],
            ctaLabel: "Subscribe Ritual Pro ($15/mo)",
            accent: "emerald",
          },
        ]}
      />
    </div>
  );
}
