import Link from "next/link";
import { Shield, Heart, Terminal, ExternalLink, Cpu } from "lucide-react";

export default function Footer() {
  return (
    <footer className="w-full border-t border-slate-800/80 bg-slate-950/90 text-slate-400 py-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 mb-12">
          
          {/* Brand & Studio Mission */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-white border border-brand-green/40 flex items-center justify-center overflow-hidden p-0.5 shrink-0">
                <img
                  src="/favicon-96x96.png"
                  alt="RitualDev Lab logo"
                  width={32}
                  height={32}
                  className="w-full h-full object-contain rounded"
                />
              </div>
              <span className="font-bold text-lg text-white tracking-tight">RitualDev</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-brand-green/10 text-brand-neon border border-brand-green/30">
                100% OFFLINE-FIRST
              </span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              Independent engineering studio building air-gapped AI agent runtime defense, kernel sandboxing, database wire proxies, and offline Android applications with zero telemetry.
            </p>
            <div className="flex items-center gap-2 pt-2 text-xs font-mono text-slate-400">
              <span className="w-2 h-2 rounded-full bg-brand-neon animate-pulse"></span>
              <span>All nodes air-gapped · Cloudflare Pages secured</span>
            </div>
            <div className="pt-2 text-xs text-slate-400 font-mono">
              Founded by <span className="text-slate-300 font-medium">Divyanshu Jethi</span> &amp; <span className="text-slate-300 font-medium">Sakshi Sharma</span>.
            </div>

            {/* Gravatar Verified Profile & QR */}
            <div className="pt-2">
              <a
                href="https://gravatar.com/ritualdev"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3 p-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-900 border border-slate-800 hover:border-brand-cyan/50 transition-all max-w-xs"
              >
                <div className="w-12 h-12 rounded-lg bg-white p-1 shrink-0 overflow-hidden shadow-sm flex items-center justify-center">
                  <img
                    src="/ritual-dev.png"
                    alt="RitualDev Gravatar QR Code"
                    width={48}
                    height={48}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-slate-200 group-hover:text-brand-cyan transition-colors">
                    <span>Verified Gravatar</span>
                    <ExternalLink className="w-3 h-3 text-slate-500 group-hover:text-brand-cyan transition-colors" />
                  </div>
                  <p className="text-[11px] text-slate-400 leading-tight">
                    Scan or click to verify studio identity on gravatar.com/ritualdev
                  </p>
                </div>
              </a>
            </div>
          </div>

          {/* AI Defense Suite */}
          <div>
            <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-200 mb-4">
              AI Defense Suite
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/playground" className="hover:text-brand-neon transition-colors flex items-center gap-1.5 text-emerald-300">
                  <span>Interactive Playground Suite</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-emerald-950/60 text-emerald-300 border border-emerald-800/40 rounded">Live Demo</span>
                </Link>
              </li>
              <li>
                <Link href="/playground/mockforge" className="hover:text-brand-neon transition-colors flex items-center gap-1.5 text-slate-300">
                  <span>MockForge Playground</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-brand-neon/10 text-brand-neon border border-brand-neon/30 rounded">Wasm DB</span>
                </Link>
              </li>
              <li>
                <Link href="/playground/fineprint" className="hover:text-purple-400 transition-colors flex items-center gap-1.5 text-slate-300">
                  <span>FinePrint Clause Scanner</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-purple-500/10 text-purple-400 border border-purple-500/30 rounded">Redline</span>
                </Link>
              </li>
              <li>
                <Link href="/playground/promptshield" className="hover:text-cyan-400 transition-colors flex items-center gap-1.5 text-slate-300">
                  <span>PromptShield DLP Simulator</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 rounded">&lt;1ms</span>
                </Link>
              </li>
              <li>
                <Link href="/docs" className="hover:text-brand-neon transition-colors">
                  Documentation &amp; Guides
                </Link>
              </li>
              <li>
                <Link href="/agentshield" className="hover:text-brand-neon transition-colors">
                  AgentShield (Kernel Sandbox)
                </Link>
              </li>
              <li>
                <Link href="/promptshield" className="hover:text-brand-neon transition-colors flex items-center gap-1.5">
                  <span>PromptShield (In-Browser DLP)</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-emerald-950/60 text-emerald-300 border border-emerald-800/40 rounded">New</span>
                </Link>
              </li>
              <li>
                <Link href="/mockforge" className="hover:text-cyan-400 transition-colors flex items-center gap-1.5">
                  <span>MockForge AI (Relational DB)</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-cyan-950/60 text-cyan-300 border border-cyan-800/40 rounded">88k/s</span>
                </Link>
              </li>
              <li>
                <Link href="/fineprint" className="hover:text-amber-400 transition-colors flex items-center gap-1.5">
                  <span>FinePrint AI (Legal Scanner)</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-amber-950/60 text-amber-300 border border-amber-800/40 rounded">Redline</span>
                </Link>
              </li>

              <li>
                <Link href="/ctxguard" className="hover:text-brand-cyan transition-colors flex items-center gap-1.5">
                  <span>ctxguard (AST Context &amp; Cache Proxy)</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-cyan-950/60 text-brand-cyan border border-cyan-800/40 rounded">New</span>
                </Link>
              </li>
              <li>
                <Link href="/dbshield" className="hover:text-brand-neon transition-colors">
                  DBShield (Database Wire Proxy)
                </Link>
              </li>
              <li>
                <Link href="/skillprism" className="hover:text-brand-neon transition-colors">
                  SkillPrism (Token Compactor)
                </Link>
              </li>
              <li>
                <Link href="/web-sec-auditor" className="hover:text-brand-neon transition-colors">
                  WebSecAuditor (AST Security)
                </Link>
              </li>
              <li>
                <Link href="/audit" className="hover:text-brand-neon transition-colors flex items-center gap-1.5">
                  <span>Pre-Launch AI Security Audit</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-emerald-950/60 text-emerald-300 border border-emerald-800/40 rounded">2h SLA</span>
                </Link>
              </li>
              <li>
                <Link href="/mcp-builder" className="hover:text-brand-neon transition-colors">
                  MCPBuilderKit (Scaffolder &amp; Services)
                </Link>
              </li>
              <li>
                <Link href="/mcp-starter-kit" className="hover:text-purple-300 transition-colors flex items-center gap-1.5">
                  <span>MCP Monetization Starter Kit</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-purple-950/60 text-purple-300 border border-purple-800/40 rounded">$49</span>
                </Link>
              </li>
              <li>
                <Link href="/advisories" className="hover:text-red-300 transition-colors flex items-center gap-1.5 text-slate-200">
                  <span>Security Advisories</span>
                  <span className="text-[9px] font-mono px-1 py-0.2 bg-red-950/60 text-red-300 border border-red-800/40 rounded">RDSA</span>
                </Link>
              </li>
              <li>
                <Link href="/extension" className="hover:text-brand-neon transition-colors flex items-center gap-1.5">
                  <span>IDE Extension</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-slate-800 text-brand-cyan rounded">Open VSX</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Ecosystem & Platform */}
          <div>
            <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-200 mb-4">
              Ecosystem &amp; Platform
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a
                  href="https://devpulse.ritualdev.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-indigo-300 transition-colors flex items-center gap-1.5 text-indigo-300"
                >
                  <span>DevPulse Cloud HQ</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-indigo-950/60 text-indigo-300 border border-indigo-800/40 rounded">Observability ↗</span>
                </a>
              </li>
              <li>
                <a
                  href="https://devpulse.ritualdev.in/dashboard?demo=1"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-emerald-300 transition-colors"
                >
                  DevPulse Live Demo Sandbox
                </a>
              </li>
              <li>
                <a
                  href="https://devshelf.ritualdev.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-brand-cyan transition-colors flex items-center gap-1.5"
                >
                  <span>DevShelf Directory (650+ Tools &amp; MCPs)</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-purple-950/60 text-purple-300 border border-purple-800/40 rounded">Portal ↗</span>
                </a>
              </li>
              <li>
                <a
                  href="https://poly.ritualdev.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-sky-300 transition-colors flex items-center gap-1.5"
                >
                  <span>Poly (60 Ecosystems CLI)</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-sky-950/60 text-sky-300 border border-sky-800/40 rounded">v0.7 ↗</span>
                </a>
              </li>
              <li>
                <Link href="/packages" className="hover:text-brand-cyan transition-colors flex items-center gap-1.5 text-cyan-300">
                  <span>npm &amp; PyPI Package Hub</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-cyan-950/60 text-brand-cyan border border-cyan-800/40 rounded">13 pkgs</span>
                </Link>
              </li>
              <li>
                <Link href="/partners" className="hover:text-sky-400 transition-colors flex items-center gap-1.5">
                  <span>DevShelf Partner Placements</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-sky-950/60 text-sky-300 border border-sky-800/40 rounded">From $19/mo</span>
                </Link>
              </li>
              <li>
                <Link href="/alternatives" className="hover:text-purple-400 transition-colors flex items-center gap-1.5">
                  <span>Open-Source Alternatives</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-purple-950/60 text-purple-300 border border-purple-800/40 rounded">Matrix</span>
                </Link>
              </li>
              <li>
                <Link href="/feed.xml" className="hover:text-amber-400 transition-colors flex items-center gap-1.5" target="_blank">
                  <span>DevShelf RSS Feed</span>
                  <span className="text-[10px] font-mono px-1 py-0.2 bg-amber-950/60 text-amber-300 border border-amber-800/40 rounded">XML</span>
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-brand-cyan transition-colors">
                  Pricing &amp; Dodo Payments
                </Link>
              </li>
              <li>
                <Link href="/enterprise" className="hover:text-brand-cyan transition-colors">
                  Enterprise Private VPC
                </Link>
              </li>
              <li>
                <Link href="/benchmarks" className="hover:text-brand-neon transition-colors">
                  Agent Security Benchmarks (ASB)
                </Link>
              </li>
              <li>
                <Link href="/mcp-security" className="hover:text-brand-neon transition-colors">
                  Top 100 MCP Security Report
                </Link>
              </li>
              <li>
                <Link href="/projects" className="hover:text-brand-cyan transition-colors">
                  Active Repositories &amp; Projects
                </Link>
              </li>
              <li>
                <Link href="/donate" className="hover:text-rose-300 transition-colors flex items-center gap-1.5 text-rose-300 font-semibold">
                  <Heart className="w-3.5 h-3.5 fill-rose-400 text-rose-400" />
                  <span>Donate &amp; Backers</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal & Statutory Compliance */}
          <div>
            <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-200 mb-4">
              Compliance &amp; Legal
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/compare" className="hover:text-brand-neon transition-colors flex items-center gap-1.5 text-slate-200">
                  <span>AgentShield vs Alternatives</span>
                  <span className="text-[9px] font-mono px-1 py-0.2 bg-brand-green/10 text-brand-neon border border-brand-green/30 rounded">Compare</span>
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-brand-cyan transition-colors text-slate-200">
                  About RitualDev Studio &amp; Founders
                </Link>
              </li>
              <li>
                <Link href="/trust" className="hover:text-emerald-300 transition-colors flex items-center gap-1.5 text-slate-200">
                  <span>Trust &amp; SOC 2 Portal</span>
                  <span className="text-[9px] font-mono px-1 py-0.2 bg-emerald-950/60 text-emerald-300 border border-emerald-800/40 rounded">Audit Ready</span>
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-slate-200 transition-colors">
                  Privacy Policies Center
                </Link>
              </li>
              <li>
                <Link href="/privacy/devpulse" className="hover:text-indigo-300 transition-colors">
                  DevPulse Cloud Privacy &amp; DPA
                </Link>
              </li>
              <li>
                <Link href="/privacy/dpdp" className="hover:text-emerald-300 transition-colors flex items-center gap-1.5 text-slate-300">
                  <span>DPDP Act Notice (India)</span>
                  <span className="text-[9px] font-mono px-1 py-0.2 bg-emerald-950/60 text-emerald-300 border border-emerald-800/40 rounded">Statutory</span>
                </Link>
              </li>
              <li>
                <Link href="/privacy/all-in-one-calculator" className="hover:text-slate-200 transition-colors">
                  Calculator Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/privacy/cyberhub" className="hover:text-slate-200 transition-colors">
                  CyberHub Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/privacy/lifeos" className="hover:text-slate-200 transition-colors">
                  LifeOS Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/delete-account" className="hover:text-amber-400 transition-colors text-slate-300">
                  Account &amp; Data Deletion
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-slate-200 transition-colors">
                  Terms of Service &amp; Refunds
                </Link>
              </li>
              <li>
                <Link href="/sla" className="hover:text-brand-cyan transition-colors flex items-center gap-1.5 text-slate-300">
                  <span>Enterprise SLA Terms</span>
                  <span className="text-[9px] font-mono px-1 py-0.2 bg-cyan-950/60 text-brand-cyan border border-cyan-800/40 rounded">Contract</span>
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-slate-200 transition-colors">
                  Support &amp; Contact
                </Link>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="pt-8 mt-8 border-t border-slate-800/60 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-slate-400">
          <div>
            &copy; {new Date().getFullYear()} RitualDev Studio. Independent Engineering. All rights reserved.
          </div>
          <div className="flex items-center gap-4">
            <Link href="https://github.com/RitualDev-Lab" target="_blank" rel="noopener noreferrer" className="hover:text-slate-300 transition-colors">
              GitHub
            </Link>
            <span>&middot;</span>
            <Link href="https://gravatar.com/ritualdev" target="_blank" rel="noopener noreferrer" className="hover:text-slate-300 transition-colors">
              Gravatar
            </Link>
            <span>&middot;</span>
            <Link href="https://marketplace.visualstudio.com/items?itemName=ritualdev.agentshield-defense" target="_blank" rel="noopener noreferrer" className="hover:text-slate-300 transition-colors">
              VS Code
            </Link>
            <span>&middot;</span>
            <Link href="https://open-vsx.org/extension/ritualdev-lab/agentshield-defense" target="_blank" rel="noopener noreferrer" className="hover:text-slate-300 transition-colors">
              Open VSX
            </Link>
            <span>&middot;</span>
            <Link href="/api/v1/tools.json" className="hover:text-slate-300 transition-colors">
              API
            </Link>
            <span>&middot;</span>
            <span className="text-slate-400">developer@ritualdev.in</span>
            <Link
              href="/donate"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-200 hover:text-white text-xs font-mono font-bold transition-colors"
            >
              <Heart className="w-3 h-3 fill-rose-400 text-rose-400" />
              <span>Donate</span>
            </Link>
            <a
              href="https://github.com/sponsors/RitualDev-Lab"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-white text-xs font-mono font-semibold transition-colors"
            >
              <Heart className="w-3 h-3 text-pink-400" />
              <span>Sponsor on GitHub</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
