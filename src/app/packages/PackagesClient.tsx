"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Copy, ExternalLink, Package, Terminal, Shield, Cpu, Layers } from "lucide-react";

interface RegistryPkg {
  npm: string;
  pypi?: string;
  version: string;
  category: "context" | "security" | "mcp" | "devtools";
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
    version: "0.1.4",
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
    version: "0.2.4",
    category: "security",
    title: "AgentShield",
    problem: "Block secret exfiltration, redact .env credentials pre-egress, and sandbox AI coding agent shell commands.",
    runCmd: "npx -y @ritualdev-lab/agentshield doctor",
    docsHref: "/agentshield",
    repoUrl: "https://github.com/RitualDev-Lab/AgentShield",
  },
  {
    npm: "@ritualdev-lab/dbshield",
    pypi: "dbshield-defense",
    version: "0.2.3",
    category: "security",
    title: "DBShield",
    problem: "Block destructive DROP/TRUNCATE queries and enforce SQL guardrails on AI database agents (Postgres, MySQL, SQLite).",
    runCmd: "npx -y @ritualdev-lab/dbshield --help",
    docsHref: "/dbshield",
    repoUrl: "https://github.com/RitualDev-Lab/DBShield",
  },
  {
    npm: "@ritualdev-lab/poly",
    pypi: "poly-pkg",
    version: "0.7.2",
    category: "devtools",
    title: "Poly",
    problem: "One polyglot CLI, task runner, composite lockfile, and OSV security audit across 60 ecosystems.",
    runCmd: "npx -y @ritualdev-lab/poly audit",
    docsHref: "/integrations",
    repoUrl: "https://github.com/RitualDev-Lab/poly",
  },
  {
    npm: "@ritualdev-lab/mcpshelf",
    version: "1.3.3",
    category: "mcp",
    title: "MCPShelf",
    problem: "Discover and audit 400+ Model Context Protocol servers with trust scores and client install snippets.",
    runCmd: "npx -y @ritualdev-lab/mcpshelf",
    docsHref: "/integrations/mcp",
    repoUrl: "https://github.com/RitualDev-Lab/MCPShelf",
  },
  {
    npm: "@ritualdev-lab/devshelf",
    version: "1.1.5",
    category: "mcp",
    title: "DevShelf",
    problem: "Search 650+ verified open-source developer tools, free APIs, and AI agents via CLI or MCP server.",
    runCmd: "npx -y @ritualdev-lab/devshelf mcp",
    docsHref: "/alternatives",
    repoUrl: "https://github.com/RitualDev-Lab/DevShelf",
  },
  {
    npm: "@ritualdev-lab/mcp-monetize",
    pypi: "mcp-monetize",
    version: "0.1.4",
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
    version: "1.2.5",
    category: "mcp",
    title: "MCPBuilderKit",
    problem: "Scaffold typed TypeScript or Python FastMCP servers directly from OpenAPI specs in one command.",
    runCmd: "npx -y @ritualdev-lab/mcp-builder-kit --help",
    docsHref: "/mcp-builder",
    repoUrl: "https://github.com/RitualDev-Lab/mcp-builder-kit",
  },
  {
    npm: "@ritualdev-lab/skillprism",
    version: "1.2.6",
    category: "context",
    title: "SkillPrism",
    problem: "Cut multi-tool agent schema bloat with progressive JIT disclosure and BPE token receipts.",
    runCmd: "npx -y @ritualdev-lab/skillprism --help",
    docsHref: "/skillprism",
    repoUrl: "https://github.com/RitualDev-Lab/SkillPrism",
  },
  {
    npm: "@ritualdev-lab/web-sec-auditor",
    version: "1.1.2",
    category: "security",
    title: "WebSecAuditor",
    problem: "Scan web apps, HTTP headers, SSL/TLS, CORS, and OWASP paths via CLI, SARIF, or MCP.",
    runCmd: "npx -y @ritualdev-lab/web-sec-auditor --help",
    docsHref: "/web-sec-auditor",
    repoUrl: "https://github.com/RitualDev-Lab/web-sec-auditor",
  },
  {
    npm: "@ritualdev-lab/fineprint",
    version: "1.1.1",
    category: "devtools",
    title: "FinePrintAI",
    problem: "Scan contracts, NDAs, and SaaS Terms of Service locally in-memory for high-risk clauses.",
    runCmd: "npx -y @ritualdev-lab/fineprint --help",
    docsHref: "/fineprint",
    repoUrl: "https://github.com/RitualDev-Lab/FinePrintAI-Core",
  },
  {
    npm: "@ritualdev-lab/mockforge",
    version: "0.1.5",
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
    version: "0.1.3",
    category: "security",
    title: "PromptShield",
    problem: "Detect and mask credentials and PII before prompts hit web LLMs or SDK pipelines.",
    runCmd: "npx -y @ritualdev-lab/promptshield --help",
    docsHref: "/promptshield",
    repoUrl: "https://github.com/RitualDev-Lab/PromptShield-Core",
  },
];

const CATEGORIES = [
  { id: "all", label: "All Packages (13)" },
  { id: "context", label: "Context & Token Cost" },
  { id: "security", label: "Agent Security & SQL" },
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
      <div className="flex items-center gap-2 text-xs font-mono text-slate-400 mb-8">
        <Link href="/" className="hover:text-brand-cyan">Home</Link>
        <span>/</span>
        <span className="text-brand-cyan">packages</span>
      </div>

      <header className="border-b border-slate-800 pb-10 space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-brand-cyan text-xs font-mono">
          <Package className="w-3.5 h-3.5" />
          <span>Official @ritualdev-lab npm &amp; PyPI Registry Index</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
          Open-Source CLIs, MCP Servers &amp; SDKs
        </h1>
        <p className="text-slate-300 text-base sm:text-lg max-w-3xl leading-relaxed">
          Every production package maintained under <code className="text-brand-cyan">@ritualdev-lab</code> — copy a zero-install{" "}
          <code className="text-brand-neon">npx</code> command or add directly to CI pipelines and MCP client configs.
        </p>

        <div className="flex flex-wrap gap-2 pt-3">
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
        {visible.map((pkg) => (
          <div key={pkg.npm} className="glass-panel rounded-2xl p-6 border border-slate-800 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    {pkg.category === "security" ? (
                      <Shield className="w-4 h-4 text-brand-neon" />
                    ) : pkg.category === "context" ? (
                      <Cpu className="w-4 h-4 text-brand-cyan" />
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
              <Link href={pkg.docsHref} className="ml-auto text-brand-cyan hover:underline">
                Docs →
              </Link>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
