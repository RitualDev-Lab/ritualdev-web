"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Copy, ExternalLink, Package, Terminal, Shield, Cpu, Layers, Activity, KeyRound } from "lucide-react";

interface RegistryPkg {
  npm: string;
  pypi?: string;
  version: string;
  category: "context" | "security" | "mcp" | "devtools" | "observability";
  title: string;
  problem: string;
  runCmd: string;
  docsHref: string;
  repoUrl: string;
}

const PACKAGES: RegistryPkg[] = [
  {
    npm: "@ritualdev-lab/ctxguard",
    pypi: "ritualdev-ctxguard",
    version: "0.1.8",
    category: "context",
    title: "ctxguard",
    problem: "Cut Claude Code / Cursor token bloat and cache-read costs with AST skeletons, log dedup, and KV proxy.",
    runCmd: "npx -y @ritualdev-lab/ctxguard bench --sample",
    docsHref: "/ctxguard",
    repoUrl: "https://github.com/RitualDev-Lab/ctxguard",
  },
  {
    npm: "@ritualdev-lab/agentshield",
    pypi: "agentshield-defense",
    version: "0.3.3",
    category: "security",
    title: "AgentShield",
    problem: "Block secret exfiltration, redact .env credentials pre-egress, and sandbox AI coding agent shell commands.",
    runCmd: "npx -y @ritualdev-lab/agentshield scan .",
    docsHref: "/agentshield",
    repoUrl: "https://github.com/RitualDev-Lab/AgentShield",
  },
  {
    npm: "@ritualdev-lab/dbshield",
    pypi: "dbshield-defense",
    version: "0.3.1",
    category: "security",
    title: "DBShield",
    problem: "Block destructive DROP/TRUNCATE queries and enforce SQL guardrails on AI database agents (Postgres, MySQL, SQLite).",
    runCmd: "npx -y @ritualdev-lab/dbshield demo",
    docsHref: "/dbshield",
    repoUrl: "https://github.com/RitualDev-Lab/DBShield",
  },
  {
    npm: "@ritualdev-lab/devpulse-cli",
    pypi: "devpulse-sdk",
    version: "1.0.4",
    category: "observability",
    title: "DevPulse CLI & Importer",
    problem: "Run zero-config crash/vitals terminal demos, inspect npm/PyPI velocity, upload symbols & import Sentry/PostHog.",
    runCmd: "npx -y @ritualdev-lab/devpulse-cli demo",
    docsHref: "https://devpulse.ritualdev.in/dashboard?demo=1",
    repoUrl: "https://github.com/RitualDev-Lab/devpulse",
  },
  {
    npm: "@ritualdev-lab/devpulse-mcp",
    version: "1.0.4",
    category: "observability",
    title: "DevPulse MCP Server",
    problem: "Give Claude Code & Cursor live triage_crash git diffs, 5-stream incident timelines, OTel traces & uptime checks.",
    runCmd: "npx -y @ritualdev-lab/devpulse-mcp",
    docsHref: "https://devpulse.ritualdev.in/dashboard/mcp?demo=1",
    repoUrl: "https://github.com/RitualDev-Lab/devpulse",
  },
  {
    npm: "@ritualdev-lab/devpulse-js",
    version: "1.0.3",
    category: "observability",
    title: "DevPulse JS / Web SDK",
    problem: "Under-2KB cookieless RUM Web Vitals, feature flags, feedback & browser exception telemetry.",
    runCmd: "npm install @ritualdev-lab/devpulse-js",
    docsHref: "https://devpulse.ritualdev.in/docs",
    repoUrl: "https://github.com/RitualDev-Lab/devpulse",
  },
  {
    npm: "@ritualdev-lab/devpulse-react-native",
    version: "1.0.0",
    category: "observability",
    title: "DevPulse React Native / Expo",
    problem: "Hermes bytecode crash capture, offline MMKV/AsyncStorage queue & EAS/Metro auto source-map plugin.",
    runCmd: "npx expo install @ritualdev-lab/devpulse-react-native",
    docsHref: "https://devpulse.ritualdev.in/dashboard/crashes?demo=1",
    repoUrl: "https://github.com/RitualDev-Lab/devpulse",
  },
  {
    npm: "@ritualdev-lab/poly",
    pypi: "poly-pkg",
    version: "0.8.1",
    category: "devtools",
    title: "Poly",
    problem: "One polyglot CLI, task runner, composite lockfile, and OSV security audit across 60 ecosystems.",
    runCmd: "npx -y @ritualdev-lab/poly audit",
    docsHref: "/integrations",
    repoUrl: "https://github.com/RitualDev-Lab/poly",
  },
  {
    npm: "@ritualdev-lab/mcpshelf",
    version: "1.3.4",
    category: "mcp",
    title: "MCPShelf",
    problem: "Discover and audit 400+ Model Context Protocol servers with trust scores and client install snippets.",
    runCmd: "npx -y @ritualdev-lab/mcpshelf",
    docsHref: "/integrations/mcp",
    repoUrl: "https://github.com/RitualDev-Lab/MCPShelf",
  },
  {
    npm: "@ritualdev-lab/devshelf",
    version: "1.1.6",
    category: "mcp",
    title: "DevShelf",
    problem: "Search 720+ verified open-source developer tools, free APIs, and AI agents via CLI or MCP server.",
    runCmd: "npx -y @ritualdev-lab/devshelf mcp",
    docsHref: "/alternatives",
    repoUrl: "https://github.com/RitualDev-Lab/DevShelf",
  },
  {
    npm: "@ritualdev-lab/mcp-monetize",
    pypi: "mcp-monetize",
    version: "0.1.6",
    category: "mcp",
    title: "mcp-monetize",
    problem: "Add per-call metering, capability tokens, and Stripe/Dodo checkout paywalls to MCP servers.",
    runCmd: "npm install @ritualdev-lab/mcp-monetize",
    docsHref: "/mcp-starter-kit",
    repoUrl: "https://github.com/RitualDev-Lab/mcp-monetize",
  },
  {
    npm: "@ritualdev-lab/mcp-builder-kit",
    pypi: "mcp-builder-kit",
    version: "1.2.7",
    category: "mcp",
    title: "MCPBuilderKit",
    problem: "Scaffold typed TypeScript or Python FastMCP servers directly from OpenAPI specs in one command.",
    runCmd: "npx -y @ritualdev-lab/mcp-builder-kit --help",
    docsHref: "/mcp-builder",
    repoUrl: "https://github.com/RitualDev-Lab/mcp-builder-kit",
  },
  {
    npm: "@ritualdev-lab/skillprism",
    version: "1.2.10",
    category: "context",
    title: "SkillPrism",
    problem: "Cut multi-tool agent schema bloat with progressive JIT disclosure and BPE token receipts.",
    runCmd: "npx -y @ritualdev-lab/skillprism --help",
    docsHref: "/skillprism",
    repoUrl: "https://github.com/RitualDev-Lab/SkillPrism",
  },
  {
    npm: "@ritualdev-lab/web-sec-auditor",
    version: "1.1.6",
    category: "security",
    title: "WebSecAuditor",
    problem: "Scan web apps, HTTP headers, SSL/TLS, CORS, and OWASP paths via CLI, SARIF, or MCP.",
    runCmd: "npx -y @ritualdev-lab/web-sec-auditor --help",
    docsHref: "/web-sec-auditor",
    repoUrl: "https://github.com/RitualDev-Lab/web-sec-auditor",
  },
  {
    npm: "@ritualdev-lab/fineprint",
    version: "1.1.3",
    category: "devtools",
    title: "FinePrintAI",
    problem: "Scan contracts, NDAs, and SaaS Terms of Service locally in-memory for high-risk clauses.",
    runCmd: "npx -y @ritualdev-lab/fineprint --help",
    docsHref: "/fineprint",
    repoUrl: "https://github.com/RitualDev-Lab/FinePrintAI-Core",
  },
  {
    npm: "@ritualdev-lab/mockforge",
    version: "0.1.8",
    category: "devtools",
    title: "MockForge",
    problem: "Generate FK-consistent synthetic SQL & Prisma seed rows deterministically offline.",
    runCmd: "npx -y @ritualdev-lab/mockforge --help",
    docsHref: "/mockforge",
    repoUrl: "https://github.com/RitualDev-Lab/MockForge-Core",
  },
  {
    npm: "@ritualdev-lab/promptshield",
    pypi: "promptshield-defense",
    version: "0.1.5",
    category: "security",
    title: "PromptShield",
    problem: "Detect and mask credentials and PII before prompts hit web LLMs or SDK pipelines.",
    runCmd: "npx -y @ritualdev-lab/promptshield --help",
    docsHref: "/promptshield",
    repoUrl: "https://github.com/RitualDev-Lab/PromptShield-Core",
  },
];

const CATEGORIES = [
  { id: "all", label: "All Packages (17)" },
  { id: "context", label: "Context & Token Cost" },
  { id: "security", label: "Agent Security & SQL" },
  { id: "observability", label: "DevPulse SDKs & CLI" },
  { id: "mcp", label: "MCP Servers & SDKs" },
  { id: "devtools", label: "Monorepo, Legal & Seed" },
] as const;

export default function PackagesClient() {
  const [filter, setFilter] = useState<(typeof CATEGORIES)[number]["id"]>("all");
  const [copied, setCopied] = useState<string | null>(null);

  const visible = filter === "all" ? PACKAGES : PACKAGES.filter((p) => p.category === filter);

  const copyCmd = (cmd: string, id: string) => {
    navigator.clipboard.writeText(cmd);
    setCopied(id);
    setTimeout(() => setCopied(null), 1800);
  };

  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-400 mb-8">
        <div className="flex items-center gap-2">
          <Link href="/" className="hover:text-brand-cyan">Home</Link>
          <span>/</span>
          <span className="text-brand-cyan">packages</span>
        </div>
        <Link href="/portal/" className="text-brand-neon hover:text-white inline-flex items-center gap-1.5">
          <KeyRound className="w-3.5 h-3.5" />
          <span>Customer License Portal &rarr;</span>
        </Link>
      </div>

      <header className="border-b border-slate-800 pb-10 space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-brand-cyan text-xs font-mono">
          <Package className="w-3.5 h-3.5" />
          <span>Official @ritualdev-lab npm &amp; PyPI Registry Index</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
          Open-Source CLIs, MCP Servers &amp; SDKs
        </h1>
        <p className="text-slate-300 text-base sm:text-lg max-w-3xl leading-relaxed">
          Every live package maintained under <code className="text-brand-cyan">@ritualdev-lab</code> — copy a zero-install{" "}
          <code className="text-brand-neon">npx</code> command or add directly to CI pipelines and MCP client configs.
        </p>

        {/* Marketplace & Interactive Sandbox Strip */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono">
          <a
            href="https://marketplace.visualstudio.com/items?itemName=ritualdev.agentshield-defense"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-xl bg-blue-950/40 border border-blue-500/40 text-blue-300 hover:text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <span>VS Code Marketplace</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href="https://open-vsx.org/extension/ritualdev-lab/agentshield-defense"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-xl bg-purple-950/40 border border-purple-500/40 text-purple-300 hover:text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Cursor / Windsurf (Open VSX)</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href="https://github.com/marketplace/actions/setup-agentshield"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 hover:border-brand-neon inline-flex items-center gap-1.5 transition-colors"
          >
            <span>GitHub Actions Marketplace</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <Link
            href="/playground/"
            className="px-3 py-1.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-brand-neon hover:text-white transition-colors"
          >
            Live Playground &rarr;
          </Link>
          <a
            href="https://devpulse.ritualdev.in/dashboard?demo=1"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-xl bg-indigo-950/40 border border-indigo-500/40 text-indigo-300 hover:text-white transition-colors"
          >
            DevPulse Live Demo &rarr;
          </a>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFilter(c.id)}
              className={`px-3.5 py-1.5 rounded-xl font-mono text-xs border transition-colors ${
                filter === c.id
                  ? "bg-brand-cyan/20 border-brand-cyan text-brand-cyan"
                  : "bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </header>

      <section className="py-10 grid grid-cols-1 md:grid-cols-2 gap-5">
        {visible.map((pkg) => {
          const isExternalDocs = pkg.docsHref.startsWith("http");
          return (
            <div key={pkg.npm} className="glass-panel rounded-2xl p-6 border border-slate-800 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                      {pkg.category === "security" ? (
                        <Shield className="w-4 h-4 text-brand-neon" />
                      ) : pkg.category === "context" ? (
                        <Cpu className="w-4 h-4 text-brand-cyan" />
                      ) : pkg.category === "observability" ? (
                        <Activity className="w-4 h-4 text-indigo-400" />
                      ) : (
                        <Layers className="w-4 h-4 text-purple-400" />
                      )}
                      <span>{pkg.title}</span>
                    </h2>
                    <div className="text-xs font-mono text-slate-400 mt-0.5">{pkg.npm}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-xs font-mono text-slate-300">
                    v{pkg.version}
                  </span>
                </div>

                <p className="text-sm text-slate-300 leading-relaxed">{pkg.problem}</p>

                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-slate-200">
                  <div className="truncate">
                    <span className="text-brand-cyan mr-2">$</span>
                    <span>{pkg.runCmd}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyCmd(pkg.runCmd, pkg.npm)}
                    className="text-slate-400 hover:text-white shrink-0"
                    aria-label={`Copy command for ${pkg.title}`}
                  >
                    {copied === pkg.npm ? <CheckCircle2 className="w-4 h-4 text-brand-neon" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-800/80 text-xs font-mono">
                <a
                  href={`https://www.npmjs.com/package/${pkg.npm}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-red-300 hover:text-red-200 inline-flex items-center gap-1"
                >
                  <Terminal className="w-3.5 h-3.5" />
                  <span>npm</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                {pkg.pypi && (
                  <a
                    href={`https://pypi.org/project/${pkg.pypi}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-300 hover:text-sky-200 inline-flex items-center gap-1"
                  >
                    <span>PyPI ({pkg.pypi})</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                <a
                  href={pkg.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-300 hover:text-white inline-flex items-center gap-1"
                >
                  <span>GitHub</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                {isExternalDocs ? (
                  <a
                    href={pkg.docsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-auto text-brand-cyan hover:underline"
                  >
                    Docs &rarr;
                  </a>
                ) : (
                  <Link href={pkg.docsHref} className="ml-auto text-brand-cyan hover:underline">
                    Docs &rarr;
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
