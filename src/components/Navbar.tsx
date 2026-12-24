"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { 
  Shield, 
  Database, 
  Zap, 
  Terminal, 
  Code2, 
  Layers, 
  Heart, 
  ChevronDown, 
  Menu, 
  X, 
  ExternalLink,
  Cpu,
  Lock,
  Download,
  ShieldAlert,
  FileText,
  Activity
} from "lucide-react";

export default function Navbar() {
  const [suiteOpen, setSuiteOpen] = useState(false);
  const [ecosystemOpen, setEcosystemOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLElement>(null);

  // Close dropdown on outside click or Escape key
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setSuiteOpen(false);
        setEcosystemOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSuiteOpen(false);
        setEcosystemOpen(false);
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const runtimeTools = [
    {
      name: "AgentShield",
      desc: "Zero-leak secret defense & kernel sandbox",
      href: "/agentshield",
      icon: Shield,
      badge: "Core"
    },
    {
      name: "ctxguard",
      desc: "Rust AST skeletons, secret redaction & prompt-cache proxy",
      href: "/ctxguard",
      icon: Cpu,
      badge: "70%+ Cut"
    },
    {
      name: "DBShield",
      desc: "Database guardrail proxy & Slack approval bot",
      href: "/dbshield",
      icon: Database,
      badge: "Proxy"
    },
    {
      name: "PromptShield",
      desc: "In-browser AI DLP & prompt firewall (MV3)",
      href: "/promptshield",
      icon: ShieldAlert,
      badge: "DLP Firewall"
    },
    {
      name: "WebSecAuditor",
      desc: "AST taint analysis & GitHub PR security review bot",
      href: "/web-sec-auditor",
      icon: Lock,
      badge: "AST Bot"
    },
    {
      name: "MockForge AI",
      desc: "Deterministic Wasm relational data & PII masking",
      href: "/mockforge",
      icon: Terminal,
      badge: "Wasm DB"
    },
    {
      name: "FinePrint AI",
      desc: "Local AST/clause contract, SLA & NDA redline scanner",
      href: "/fineprint",
      icon: FileText,
      badge: "Redline"
    }
  ];

  const toolchainTools = [
    {
      name: "Poly CLI & MCP",
      desc: "Universal PURL orchestrator across 60 package ecosystems",
      href: "https://poly.ritualdev.in",
      icon: Code2,
      badge: "60 Eco ↗"
    },
    {
      name: "DevPulse",
      desc: "Multi-Git PRs, 41+ registries, OTLP traces, crash replay & MRR",
      href: "https://devpulse.ritualdev.in",
      icon: Activity,
      badge: "Cloud HQ ↗"
    },
    {
      name: "SkillPrism",
      desc: "JIT context compactor & Redis VPC cache",
      href: "/skillprism",
      icon: Zap,
      badge: "98%+ Cut"
    },
    {
      name: "DevShelf",
      desc: "650+ verified developer tools & MCP catalog",
      href: "https://devshelf.ritualdev.in",
      icon: Layers,
      badge: "Directory ↗"
    },
    {
      name: "MCPShelf",
      desc: "Open-source MCP registry, analytics & telemetry hub",
      href: "https://github.com/RitualDev-Lab/MCPShelf",
      icon: Layers,
      badge: "MCP Registry ↗"
    },
    {
      name: "MCP Builder Kit",
      desc: "OpenAPI 3.1 to Zod/FastMCP scaffolder + billing middleware",
      href: "/mcp-builder",
      icon: Code2,
      badge: "Scaffolder"
    },
    {
      name: "LocalRAG-Kit",
      desc: "100% offline SQLite FTS5 + local vector codebase RAG",
      href: "https://github.com/RitualDev-Lab/localrag-kit",
      icon: Terminal,
      badge: "Offline PyPI ↗"
    },
    {
      name: "Security Benchmarks",
      desc: "500-vector open-source agent firewall suite & Top 100 MCP",
      href: "/benchmarks",
      icon: Shield,
      badge: "500 Vectors"
    }
  ];

  const allSuiteTools = [...runtimeTools, ...toolchainTools];

  return (
    <header className="sticky top-0 z-50 w-full bg-[#080d19]/90 border-b border-slate-800/90 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="relative w-9 h-9 rounded-xl bg-white border border-brand-green/40 flex items-center justify-center overflow-hidden transition-all duration-300 group-hover:border-brand-neon group-hover:shadow-[0_0_15px_rgba(0,245,155,0.3)] p-0.5 shrink-0">
              <img
                src="/favicon-96x96.png"
                alt="RitualDev Lab logo"
                width={36}
                height={36}
                className="w-full h-full object-contain rounded-lg"
              />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-base tracking-tight text-white group-hover:text-brand-neon transition-colors">
                  RitualDev
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-brand-green/10 text-brand-neon border border-brand-green/30">
                  STUDIO
                </span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono tracking-wider -mt-0.5">
                ENTERPRISE AI AGENT SECURITY
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav ref={dropdownRef} className="hidden md:flex items-center gap-1">
            
            {/* Products Dropdown */}
            <div 
              className="relative"
              onMouseEnter={() => {
                setSuiteOpen(true);
                setEcosystemOpen(false);
              }}
              onMouseLeave={() => setSuiteOpen(false)}
            >
              <button 
                type="button"
                className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  suiteOpen 
                    ? 'text-white bg-slate-800/90' 
                    : 'text-slate-200 hover:text-white hover:bg-slate-800/50'
                }`}
                onClick={() => {
                  setSuiteOpen(!suiteOpen);
                  setEcosystemOpen(false);
                }}
                aria-expanded={suiteOpen}
                aria-haspopup="true"
              >
                <span>Products</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${suiteOpen ? 'rotate-180 text-brand-neon' : 'text-slate-400'}`} />
              </button>

              {suiteOpen && (
                <div className="absolute top-full left-0 pt-2 z-[100] w-[700px] max-w-[92vw]">
                  {/* High-contrast solid background card - zero background bleeding */}
                  <div className="bg-[#0b101e] rounded-2xl shadow-[0_25px_60px_-10px_rgba(0,0,0,0.98),0_0_20px_rgba(0,245,155,0.08)] border border-slate-700 p-4">
                    <div className="grid grid-cols-2 gap-4">
                      
                      {/* Column 1: Autonomous Runtime Defense */}
                      <div>
                        <div className="px-2 pb-2 text-[10px] font-mono uppercase tracking-wider text-brand-neon flex items-center gap-1.5 border-b border-slate-800 mb-2 font-bold">
                          <Shield className="w-3.5 h-3.5 text-brand-neon" />
                          <span>Runtime Defense</span>
                        </div>
                        <div className="space-y-1">
                          {runtimeTools.map((tool) => {
                            const Icon = tool.icon;
                            return (
                              <Link
                                key={tool.name}
                                href={tool.href}
                                onClick={() => setSuiteOpen(false)}
                                className="flex items-start gap-3 p-2 rounded-xl hover:bg-slate-800/80 border border-transparent hover:border-slate-700/80 transition-all group"
                              >
                                <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 group-hover:border-brand-neon/60 text-slate-300 group-hover:text-brand-neon transition-colors shrink-0 mt-0.5">
                                  <Icon className="w-4 h-4" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-xs font-bold text-slate-100 group-hover:text-brand-neon transition-colors">
                                      {tool.name}
                                    </span>
                                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700 shrink-0">
                                      {tool.badge}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-400 leading-tight mt-0.5 line-clamp-2">
                                    {tool.desc}
                                  </p>
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      </div>

                      {/* Column 2: Developer Toolchain & Directory */}
                      <div>
                        <div className="px-2 pb-2 text-[10px] font-mono uppercase tracking-wider text-brand-cyan flex items-center gap-1.5 border-b border-slate-800 mb-2 font-bold">
                          <Code2 className="w-3.5 h-3.5 text-brand-cyan" />
                          <span>Toolchain & Catalog</span>
                        </div>
                        <div className="space-y-1">
                          {toolchainTools.map((tool) => {
                            const Icon = tool.icon;
                            return (
                              <Link
                                key={tool.name}
                                href={tool.href}
                                onClick={() => setSuiteOpen(false)}
                                className="flex items-start gap-3 p-2 rounded-xl hover:bg-slate-800/80 border border-transparent hover:border-slate-700/80 transition-all group"
                              >
                                <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 group-hover:border-brand-cyan/60 text-slate-300 group-hover:text-brand-cyan transition-colors shrink-0 mt-0.5">
                                  <Icon className="w-4 h-4" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-xs font-bold text-slate-100 group-hover:text-brand-cyan transition-colors">
                                      {tool.name}
                                    </span>
                                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700 shrink-0">
                                      {tool.badge}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-400 leading-tight mt-0.5 line-clamp-2">
                                    {tool.desc}
                                  </p>
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      </div>

                    </div>

                    {/* Bottom Enterprise & Security Advisory Links */}
                    <div className="mt-3 pt-3 border-t border-slate-800/90 flex items-center justify-between px-2">
                      <Link
                        href="/advisories"
                        onClick={() => setSuiteOpen(false)}
                        className="text-red-400 hover:text-white font-mono text-[11px] font-semibold flex items-center gap-1 transition-colors"
                      >
                        <Shield className="w-3 h-3 text-red-400" />
                        <span>Security Advisories (CVEs)</span>
                      </Link>
                      <Link
                        href="/mcp-security"
                        onClick={() => setSuiteOpen(false)}
                        className="text-brand-cyan hover:text-white font-mono text-[11px] font-semibold flex items-center gap-1 transition-colors"
                      >
                        <Lock className="w-3 h-3 text-brand-cyan" />
                        <span>Top 100 MCP Report</span>
                      </Link>
                      <Link
                        href="/projects"
                        onClick={() => setSuiteOpen(false)}
                        className="text-slate-300 hover:text-white font-mono text-[11px] font-semibold flex items-center gap-1 transition-colors"
                      >
                        <span>All 15+ Repos</span>
                      </Link>
                      <Link
                        href="/enterprise"
                        onClick={() => setSuiteOpen(false)}
                        className="text-brand-neon hover:text-white font-mono text-[11px] font-semibold flex items-center gap-1 transition-colors"
                      >
                        <span>Enterprise Governance</span>
                        <span aria-hidden="true">&rarr;</span>
                      </Link>
                    </div>

                  </div>
                </div>
              )}
            </div>

            <Link
              href="/cloud"
              className="px-3 py-2 text-sm font-medium text-emerald-300 hover:text-white rounded-lg hover:bg-emerald-500/10 transition-colors whitespace-nowrap"
            >
              Cloud
            </Link>

            <Link
              href="/pricing"
              className="px-3 py-2 text-sm font-medium text-brand-neon hover:text-white rounded-lg hover:bg-brand-green/10 transition-colors whitespace-nowrap"
            >
              Pricing
            </Link>

            <Link
              href="/compare"
              className="px-3 py-2 text-sm font-medium text-slate-200 hover:text-white rounded-lg hover:bg-slate-800/50 transition-colors whitespace-nowrap"
            >
              Compare
            </Link>

            <Link
              href="/enterprise"
              className="px-3 py-2 text-sm font-medium text-slate-200 hover:text-white rounded-lg hover:bg-slate-800/50 transition-colors whitespace-nowrap"
            >
              Enterprise
            </Link>

            <Link
              href="/trust"
              className="px-3 py-2 text-sm font-medium text-slate-200 hover:text-white rounded-lg hover:bg-slate-800/50 transition-colors whitespace-nowrap"
            >
              Trust
            </Link>

            <Link
              href="/docs"
              className="px-3 py-2 text-sm font-medium text-slate-200 hover:text-white rounded-lg hover:bg-slate-800/50 transition-colors whitespace-nowrap"
            >
              Docs
            </Link>

            <Link
              href="/about"
              className="px-3 py-2 text-sm font-medium text-slate-200 hover:text-white rounded-lg hover:bg-slate-800/50 transition-colors whitespace-nowrap"
            >
              About
            </Link>

            {/* Ecosystem & Resources Dropdown */}
            <div className="relative">
              <button
                onClick={() => {
                  setEcosystemOpen(!ecosystemOpen);
                  setSuiteOpen(false);
                }}
                aria-expanded={ecosystemOpen}
                aria-haspopup="true"
                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-200 hover:text-white rounded-lg hover:bg-slate-800/50 transition-colors whitespace-nowrap"
              >
                <span>Ecosystem</span>
                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${ecosystemOpen ? "rotate-180" : ""}`} />
              </button>

              {ecosystemOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-[#0c1222] border border-slate-700/80 shadow-2xl p-2 z-50 space-y-1">
                  <Link
                    href="/playground"
                    onClick={() => setEcosystemOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-800/80 text-sm text-emerald-300 hover:text-white transition-colors"
                  >
                    <span>Playground Simulator</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40">LIVE</span>
                  </Link>
                  <Link
                    href="/integrations"
                    onClick={() => setEcosystemOpen(false)}
                    className="block px-3 py-2 rounded-xl hover:bg-slate-800/80 text-sm text-slate-200 hover:text-white transition-colors"
                  >
                    IDE &amp; Framework Integrations
                  </Link>
                  <Link
                    href="/advisories"
                    onClick={() => setEcosystemOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-800/80 text-sm text-red-300 hover:text-white transition-colors"
                  >
                    <span>Security Advisories (CVEs)</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-red-500/20 border border-red-500/40">GHSA</span>
                  </Link>
                  <Link
                    href="/audit"
                    onClick={() => setEcosystemOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-800/80 text-sm text-slate-200 hover:text-white transition-colors"
                  >
                    <span>2h Security Audit Sprint</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">$199</span>
                  </Link>
                  <div className="border-t border-slate-800 my-1" />
                  <a
                    href="https://devshelf.ritualdev.in"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setEcosystemOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-800/80 text-sm text-slate-200 hover:text-white transition-colors"
                  >
                    <span>DevShelf Directory</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-brand-cyan/10 text-brand-cyan border border-brand-cyan/30">650+ ↗</span>
                  </a>
                  <Link
                    href="/ctxguard"
                    onClick={() => setEcosystemOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-800/80 text-sm text-cyan-300 hover:text-white transition-colors"
                  >
                    <span>ctxguard Context Gateway</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/40">Rust/Go</span>
                  </Link>
                  <a
                    href="https://poly.ritualdev.in"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setEcosystemOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-800/80 text-sm text-sky-300 hover:text-white transition-colors"
                  >
                    <span>Poly Package Orchestrator</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-500/40">60 Eco ↗</span>
                  </a>
                  <Link
                    href="/mcp-starter-kit"
                    onClick={() => setEcosystemOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-800/80 text-sm text-purple-300 hover:text-white transition-colors"
                  >
                    <span>MCP Monetize Kit</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-500/40">$49</span>
                  </Link>
                  <Link
                    href="/partners"
                    onClick={() => setEcosystemOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-800/80 text-sm text-sky-300 hover:text-white transition-colors"
                  >
                    <span>Partner Placements</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-500/40">Sponsor</span>
                  </Link>
                  <Link
                    href="/projects"
                    onClick={() => setEcosystemOpen(false)}
                    className="block px-3 py-2 rounded-xl hover:bg-slate-800/80 text-sm text-slate-200 hover:text-white transition-colors"
                  >
                    Active Repositories &amp; Projects
                  </Link>
                  <Link
                    href="/donate"
                    onClick={() => setEcosystemOpen(false)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-rose-950/30 text-sm text-rose-300 hover:text-rose-200 transition-colors"
                  >
                    <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400" />
                    <span>Sponsor Open Source</span>
                  </Link>
                </div>
              )}
            </div>
          </nav>

          {/* Right Action Buttons */}
          <div className="hidden sm:flex items-center gap-2.5">
            <Link
              href="/donate"
              className="px-3 py-1.5 text-xs font-mono font-bold rounded-lg bg-gradient-to-r from-rose-600/90 to-pink-600/90 hover:from-rose-500 hover:to-pink-500 text-white flex items-center gap-1.5 transition-all shadow-[0_0_14px_rgba(244,63,94,0.3)] border border-rose-400/40"
            >
              <Heart className="w-3.5 h-3.5 fill-white" />
              <span>Donate</span>
            </Link>

            <Link
              href="https://marketplace.visualstudio.com/items?itemName=ritualdev.agentshield-defense"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 text-xs font-mono rounded-lg bg-slate-900 border border-slate-700 hover:border-brand-neon text-slate-300 hover:text-white flex items-center gap-1.5 transition-all shadow-[0_0_10px_rgba(0,245,155,0.1)]"
            >
              <Download className="w-3.5 h-3.5 text-brand-neon" />
              <span>VS Code / Cursor</span>
            </Link>

            <Link
              href="https://github.com/RitualDev-Lab"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 text-xs font-mono rounded-lg bg-brand-green/10 border border-brand-green/40 hover:bg-brand-green/20 text-brand-neon hover:text-white flex items-center gap-1.5 transition-all"
            >
              <span>GitHub</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>

          {/* Mobile Menu Button + Quick Donate */}
          <div className="flex items-center gap-2 md:hidden">
            <Link
              href="/donate"
              className="px-2.5 py-1.5 text-[11px] font-mono font-bold rounded-lg bg-rose-600 hover:bg-rose-500 text-white flex items-center gap-1 sm:hidden"
            >
              <Heart className="w-3 h-3 fill-white" />
              <span>Donate</span>
            </Link>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Menu Dropdown - Solid background without bleeding */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#0b101e] border-b border-slate-800 px-4 pt-3 pb-6 space-y-3 shadow-2xl">
          <div className="text-xs font-mono text-brand-neon uppercase tracking-wider px-2 pt-1 font-bold flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" />
            <span>AI Defense Suite</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {allSuiteTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.name}
                  href={tool.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-200 hover:text-white rounded-xl bg-slate-900 border border-slate-800 hover:border-brand-neon/40 transition-colors"
                >
                  <Icon className="w-4 h-4 text-brand-neon shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-100">{tool.name}</span>
                      <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-slate-800 text-slate-400 border border-slate-700">{tool.badge}</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
          <div className="border-t border-slate-800 my-2 pt-2 space-y-1">
            <Link
              href="/playground"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-emerald-300 font-bold hover:text-white rounded-lg hover:bg-emerald-950/40 flex items-center justify-between"
            >
              <span>Playground (Interactive Demo)</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">LIVE</span>
            </Link>
            <Link
              href="/advisories"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-red-400 font-bold hover:text-white rounded-lg hover:bg-red-950/40 flex items-center justify-between"
            >
              <span>Security Advisories &amp; CVEs</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/40">3 Patched</span>
            </Link>
            <Link
              href="/docs"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-slate-200 hover:text-white rounded-lg hover:bg-slate-800"
            >
              Documentation & Quickstarts
            </Link>
            <Link
              href="/integrations"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-slate-200 hover:text-white rounded-lg hover:bg-slate-800"
            >
              Integrations (Claude, LangGraph, Cursor)
            </Link>
            <Link
              href="/trust"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-slate-200 hover:text-white rounded-lg hover:bg-slate-800"
            >
              Trust Center & Compliance
            </Link>
            <Link
              href="/mcp-starter-kit"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-purple-300 font-bold hover:text-white rounded-lg hover:bg-purple-950/40"
            >
              MCP Starter Kit ($49)
            </Link>
            <Link
              href="/audit"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-emerald-400 font-bold hover:text-white rounded-lg hover:bg-emerald-950/40"
            >
              Pre-Launch AI Security Audit (2h SLA)
            </Link>
            <a
              href="https://devshelf.ritualdev.in"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-slate-200 hover:text-white rounded-lg hover:bg-slate-800"
            >
              DevShelf (650+ Directory)
            </a>
            <a
              href="https://devpulse.ritualdev.in"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-indigo-300 font-bold hover:text-white rounded-lg hover:bg-indigo-950/40"
            >
              DevPulse (Telemetry &amp; Registry HQ)
            </a>
            <Link
              href="/compare"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-brand-cyan font-bold hover:text-white rounded-lg hover:bg-slate-800"
            >
              Compare AgentShield vs Alternatives
            </Link>
            <Link
              href="/about"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-slate-200 hover:text-white rounded-lg hover:bg-slate-800"
            >
              About RitualDev Studio
            </Link>
            <Link
              href="/cloud"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-emerald-300 font-bold hover:text-white rounded-lg hover:bg-slate-800"
            >
              Cloud Console (AgentShield + DBShield)
            </Link>
            <Link
              href="/pricing"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-brand-neon font-bold hover:text-white rounded-lg hover:bg-slate-800"
            >
              Pricing &amp; Fleet Plans
            </Link>
            <Link
              href="/partners"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-sky-400 font-bold hover:text-white rounded-lg hover:bg-sky-950/40 flex items-center justify-between"
            >
              <span>Verified Partner Placements</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/40">Sponsor</span>
            </Link>
            <Link
              href="/enterprise"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-slate-200 hover:text-white rounded-lg hover:bg-slate-800"
            >
              Enterprise Governance
            </Link>
            <Link
              href="/projects"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-slate-200 hover:text-white rounded-lg hover:bg-slate-800"
            >
              Active Repositories &amp; Projects
            </Link>
            <Link
              href="/donate"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-rose-300 hover:text-white rounded-lg bg-rose-950/30 border border-rose-800/40"
            >
              Donate & Support RitualDev
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
