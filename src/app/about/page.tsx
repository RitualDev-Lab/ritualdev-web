import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  Shield,
  Package,
  ExternalLink,
  FileCheck,
  Lock,
  ArrowRight,
  GitBranch,
  Terminal,
  Mail,
  Building,
  Clock,
  ShieldCheck,
  MapPin,
} from "lucide-react";

export const metadata: Metadata = {
  title: "About RitualDev — Independent AI Agent Defense Engineering Studio",
  description:
    "Meet RitualDev Studio founders Divyanshu Jethi & Sakshi Sharma, verify our published npm, PyPI, GitHub, and IDE registry artifacts, and review our security & compliance standards.",
  alternates: {
    canonical: "https://ritualdev.in/about/",
  },
};

const REGISTRIES = [
  {
    name: "GitHub Organization",
    identifier: "github.com/RitualDev-Lab",
    href: "https://github.com/RitualDev-Lab",
    detail: "Source repositories, release tags, and security advisories (GHSA).",
  },
  {
    name: "npm Registry (@ritualdev-lab)",
    identifier: "@ritualdev-lab/agentshield, dbshield, skillprism",
    href: "https://www.npmjs.com/org/ritualdev-lab",
    detail: "Published CLI packages with Sigstore / SLSA OIDC build provenance.",
  },
  {
    name: "PyPI Package Index",
    identifier: "agentshield-defense",
    href: "https://pypi.org/project/agentshield-defense/",
    detail: "Python runtime hooks and sandbox SDK for LangChain, CrewAI & custom agents.",
  },
  {
    name: "VS Code & Open VSX Extensions",
    identifier: "ritualdev.agentshield-defense",
    href: "https://marketplace.visualstudio.com/items?itemName=ritualdev.agentshield-defense",
    detail: "Live IDE sidebar for VS Code, Cursor, and Windsurf editors.",
  },
  {
    name: "Verified Gravatar Profile",
    identifier: "gravatar.com/ritualdev",
    href: "https://gravatar.com/ritualdev",
    detail: "Cryptographic identity verification, verified public links, and official studio profile card.",
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-12">
      {/* Back Link */}
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-mono text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>BACK TO RITUALDEV STUDIO</span>
        </Link>
      </div>

      {/* Studio Header */}
      <section className="border-b border-slate-800 pb-10 space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-green/10 text-brand-neon border border-brand-green/30 text-xs font-mono">
          <span>INDEPENDENT ENGINEERING STUDIO</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
          About RitualDev
        </h1>
        <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-3xl">
          RitualDev is an independent systems software studio founded by{" "}
          <strong>Divyanshu Jethi</strong> and <strong>Sakshi Sharma</strong>. We build zero-egress AI agent runtime defense suites, OS kernel sandboxes, database wire proxies, and privacy-first developer tooling.
        </p>
      </section>

      {/* Engineering Manifesto & Architecture Principles */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-xs font-mono text-brand-neon uppercase tracking-wider">
            <Terminal className="w-4 h-4" />
            <span>Why We Built RitualDev</span>
          </div>
          <h2 className="text-xl font-bold text-white">Architectural Zero-Trust for AI Agents</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Autonomous coding agents need shell access, repository context, and local test databases to do real work—yet prompt injections or runaway migrations turn unrestricted access into immediate credential leaks and production outages.
          </p>
          <p className="text-sm text-slate-400 leading-relaxed">
            Rather than shipping prompts to third-party cloud guardrails, RitualDev enforces security locally at the OS and wire boundary: Linux Landlock / Bubblewrap, macOS Seatbelt, Windows AppContainer, DBShield dry-run SQL proxies, and SkillPrism token compaction.
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-xs font-mono text-brand-cyan uppercase tracking-wider">
            <Lock className="w-4 h-4" />
            <span>Verifiable Transparency</span>
          </div>
          <h2 className="text-xl font-bold text-white">Inspect Everything Before You Deploy</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Every core CLI engine is published on public package registries with inspectable code, HMAC-SHA256 tamper-evident audit ledgers (<code className="text-brand-neon">agentshield ledger verify</code>), and documented adversarial disclosures.
          </p>
          <div className="pt-2 flex flex-wrap gap-2.5 text-xs font-mono">
            <Link
              href="/trust/"
              className="px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 hover:text-white transition-colors flex items-center gap-1.5"
            >
              <FileCheck className="w-3.5 h-3.5" />
              <span>SOC 2 &amp; Trust Portal</span>
            </Link>
            <Link
              href="/advisories/"
              className="px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 hover:text-white transition-colors flex items-center gap-1.5"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Published CVEs</span>
            </Link>
            <Link
              href="/compare/"
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:text-white transition-colors flex items-center gap-1.5"
            >
              <span>Architecture Comparison</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Founders & Engineering Leadership */}
      <section className="space-y-4">
        <div>
          <div className="text-xs font-mono text-brand-neon uppercase tracking-wider mb-1">
            Leadership &amp; Engineering Ownership
          </div>
          <h2 className="text-2xl font-bold text-white">Founders &amp; Core Maintainers</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
            <div className="flex items-center gap-4">
              <img
                src="https://avatars.githubusercontent.com/u/67845323?v=4"
                alt="Divyanshu Jethi"
                width={64}
                height={64}
                className="w-16 h-16 rounded-2xl border border-brand-green/40 object-cover bg-slate-900 shrink-0"
              />
              <div>
                <h3 className="font-bold text-lg text-white">Divyanshu Jethi</h3>
                <div className="text-xs font-mono text-brand-neon mt-0.5">
                  Co-Founder &amp; Principal Systems Engineer
                </div>
                <div className="text-[11px] font-mono text-slate-400 mt-1 flex items-center gap-1.5">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  <span>India &middot; Kernel &amp; Wire-Proxy Architecture</span>
                </div>
              </div>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              Leads low-level systems architecture across AgentShield Linux Landlock / Bubblewrap / macOS Seatbelt / Windows AppContainer isolation, DBShield Postgres/MySQL wire-protocol proxies, SkillPrism context compaction, and CI/CD security tooling.
            </p>
            <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-3 text-xs font-mono">
              <a
                href="https://github.com/divyanshujethi"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-white inline-flex items-center gap-1.5 transition-colors"
              >
                <GitBranch className="w-3.5 h-3.5 text-brand-neon" />
                <span>GitHub (@divyanshujethi)</span>
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </a>
              <a
                href="https://gravatar.com/ritualdev"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-brand-cyan hover:text-white inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Verified Gravatar</span>
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </a>
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500/25 to-purple-500/25 border border-brand-cyan/40 flex items-center justify-center font-mono text-xl font-black text-brand-cyan shrink-0">
                SS
              </div>
              <div>
                <h3 className="font-bold text-lg text-white">Sakshi Sharma</h3>
                <div className="text-xs font-mono text-brand-cyan mt-0.5">
                  Co-Founder &amp; Product Architect
                </div>
                <div className="text-[11px] font-mono text-slate-400 mt-1 flex items-center gap-1.5">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  <span>India &middot; Product Design &amp; Governance</span>
                </div>
              </div>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              Leads product design, developer UX across IDE extensions and the DevShelf open-source ecosystem, DPDP/GDPR statutory compliance documentation, and offline-first developer tooling workflows.
            </p>
            <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-3 text-xs font-mono">
              <a
                href="https://github.com/RitualDev-Lab"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-white inline-flex items-center gap-1.5 transition-colors"
              >
                <GitBranch className="w-3.5 h-3.5 text-brand-cyan" />
                <span>GitHub (RitualDev-Lab)</span>
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </a>
              <a
                href="mailto:developer@ritualdev.in"
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-white inline-flex items-center gap-1.5 transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-brand-cyan" />
                <span>developer@ritualdev.in</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Studio Entity, Location & SLA Commitments */}
      <section className="glass-panel rounded-2xl p-6 sm:p-8 border border-slate-800 space-y-5">
        <div className="flex items-center gap-2 text-xs font-mono text-brand-cyan uppercase tracking-wider font-bold">
          <Building className="w-4 h-4" />
          <span>Operating Studio, Jurisdiction &amp; Support SLAs</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-sm">
          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1.5">
            <div className="text-xs font-mono text-brand-neon font-bold uppercase">Entity &amp; Operating Base</div>
            <p className="text-slate-300 leading-relaxed text-xs sm:text-sm">
              <strong>RitualDev Studio</strong> (<code className="text-slate-200">RitualDev-Lab</code>), operating from <strong>India</strong>. Compliant with India DPDP Act 2023 and GDPR Article 32 controls. Commercial billing &amp; VAT/GST run through Dodo Payments (Merchant of Record).
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1.5">
            <div className="text-xs font-mono text-red-300 font-bold uppercase flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Security Triage SLA (4h)</span>
            </div>
            <p className="text-slate-300 leading-relaxed text-xs sm:text-sm">
              Vulnerability reports to <code className="text-brand-neon">security@ritualdev.in</code> receive <strong>4-hour initial triage</strong> under Safe Harbor protection, public GHSA credit, and Hall of Fame recognition (<Link href="/trust#hall-of-fame" className="text-brand-cyan underline">/trust</Link>).
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1.5">
            <div className="text-xs font-mono text-purple-300 font-bold uppercase flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Team &amp; Enterprise SLA</span>
            </div>
            <p className="text-slate-300 leading-relaxed text-xs sm:text-sm">
              Cloud Team (<code className="text-slate-200">$19/seat/mo</code>) includes a <strong>&lt;4h P2 business-day SLA</strong>; Enterprise VPC (<code className="text-slate-200">$49/seat/mo</code>) includes a contractual <strong>24/7 &lt;1h P1 response SLA</strong> (<Link href="/sla/" className="text-brand-cyan underline">/sla</Link>).
            </p>
          </div>
        </div>
      </section>

      {/* Verifiable Public Registries */}
      <section className="space-y-4">
        <div>
          <div className="text-xs font-mono text-slate-400 uppercase tracking-wider mb-1">
            Independent Verification
          </div>
          <h2 className="text-2xl font-bold text-white">Public Package Registries &amp; Artifacts</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {REGISTRIES.map((reg) => (
            <a
              key={reg.name}
              href={reg.href}
              target="_blank"
              rel="noopener noreferrer"
              className="glass-panel rounded-2xl p-5 border border-slate-800 hover:border-brand-cyan/50 transition-colors group flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white group-hover:text-brand-cyan transition-colors flex items-center gap-2">
                    <Package className="w-4 h-4 text-brand-neon shrink-0" />
                    <span>{reg.name}</span>
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-white shrink-0" />
                </div>
                <div className="text-xs font-mono text-slate-400 mt-1 break-all">
                  {reg.identifier}
                </div>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">{reg.detail}</p>
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* Verified Gravatar Identity Anchor & QR */}
      <section className="glass-panel rounded-2xl p-6 sm:p-8 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div className="w-24 h-24 rounded-2xl bg-white p-2 shrink-0 shadow-lg flex items-center justify-center border border-brand-green/30">
            <img
              src="/ritual-dev.png"
              alt="RitualDev Gravatar QR Code"
              width={96}
              height={96}
              className="w-full h-full object-contain"
            />
          </div>
          <div className="space-y-2 text-center sm:text-left">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-brand-cyan/10 text-brand-cyan border border-brand-cyan/30 text-[10px] font-mono">
              <span>CRYPTOGRAPHIC IDENTITY ANCHOR</span>
            </div>
            <h3 className="text-xl font-bold text-white">Verified Gravatar Profile</h3>
            <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
              Scan the QR code with your mobile camera or visit our verified profile to confirm RitualDev Studio identity, verified PGP/email anchors, and open-source release signatures.
            </p>
          </div>
        </div>
        <a
          href="https://gravatar.com/ritualdev"
          target="_blank"
          rel="noopener noreferrer"
          className="px-5 py-3 rounded-xl bg-slate-900 border border-slate-700 hover:border-brand-cyan text-brand-cyan hover:text-white font-mono text-xs font-bold transition-all flex items-center gap-2 shrink-0 group"
        >
          <span>gravatar.com/ritualdev</span>
          <ExternalLink className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </a>
      </section>

      {/* Governance, Legal & Direct Contact */}
      <section className="glass-panel rounded-2xl p-6 sm:p-8 border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 uppercase tracking-wider">
            <GitBranch className="w-4 h-4" />
            <span>Direct Engineering &amp; Security Contact</span>
          </div>
          <h3 className="text-xl font-bold text-white">Procurement, Security Reports &amp; Support</h3>
          <p className="text-sm text-slate-300 leading-relaxed">
            Commercial billing and VAT/GST compliance run through Dodo Payments (Merchant of Record). For enterprise VPC reviews, reach us directly—never an unmonitored form.
          </p>
          <div className="flex flex-wrap gap-4 pt-1 text-xs font-mono">
            <a
              href="mailto:developer@ritualdev.in"
              className="inline-flex items-center gap-1.5 text-brand-green hover:underline"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>developer@ritualdev.in</span>
            </a>
            <a
              href="mailto:security@ritualdev.in"
              className="inline-flex items-center gap-1.5 text-red-300 hover:underline"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>security@ritualdev.in (4h triage SLA)</span>
            </a>
            <Link href="/sla/" className="text-slate-300 hover:text-white">
              Enterprise SLA Terms &rarr;
            </Link>
          </div>
        </div>

        <Link
          href="/pricing/"
          className="px-5 py-3 rounded-xl bg-gradient-to-r from-brand-green to-emerald-500 text-slate-950 font-bold text-xs font-mono hover:opacity-95 transition-opacity flex items-center gap-2 shrink-0"
        >
          <span>View Plans &amp; Checkout</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </section>
    </div>
  );
}
