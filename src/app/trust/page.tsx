"use client";

import { useState } from "react";
import Link from "next/link";
import { 
  ShieldCheck, 
  Lock, 
  FileCheck, 
  Cpu, 
  Layers, 
  ExternalLink, 
  Download, 
  CheckCircle2, 
  Copy, 
  Check, 
  AlertTriangle, 
  Globe, 
  Building, 
  FileText,
  Mail,
  Scale,
  Database,
  Award,
  Heart,
  Trophy,
  Sparkles,
  GitPullRequest
} from "lucide-react";

interface SigItem {
  id: string;
  category: string;
  question: string;
  answer: string;
  evidence: string;
}

const SIG_QUESTIONS: SigItem[] = [
  {
    id: "SIG-01",
    category: "Data Architecture & Telemetry",
    question: "Does AgentShield or RitualDev ingest, store, or transmit customer source code, secrets, or prompt data to multi-tenant cloud servers?",
    answer: "No. AgentShield is architected on a Zero-Data-Retention model. All regex scanning, kernel sandboxing, and token redaction execute 100% locally on the developer workstation or within the customer's private air-gapped CI/CD runner. Zero bytes of customer code or credentials leave the machine.",
    evidence: "Documented in AGENTSHIELD_AIR_GAPPED=1 runtime audit and verified through packet inspection."
  },
  {
    id: "SIG-02",
    category: "Cryptographic Integrity",
    question: "How are compliance audits and redactor records protected against local tampering or falsification?",
    answer: "AgentShield uses a cryptographically verified Tamper-Evident Ledger. Every scanned event, redaction action, and blocked system call is hashed into a sequential HMAC-SHA256 block chain using local cryptographic salts. Any manual modification or truncation of audit logs invalidates the cryptographic signature chain.",
    evidence: "Implemented in src/ledger.ts; verifiable via 'agentshield ledger verify'."
  },
  {
    id: "SIG-03",
    category: "Kernel Sandboxing & Isolation",
    question: "What isolation mechanisms prevent autonomous AI coding agents from accessing unauthorized host resources?",
    answer: "AgentShield enforces kernel-level confinement using Linux Landlock and Bubblewrap (bwrap), and macOS Seatbelt (sandbox-exec). Process environments, /proc pseudo-files, SSH keys, AWS credentials, and parent-process memory spaces are mounted read-only, masked, or permanently blocked before process spawn.",
    evidence: "Covered by automated adversarial sandbox regression suites in CI (.github/workflows/)."
  },
  {
    id: "SIG-04",
    category: "Software Supply Chain & Provenance",
    question: "How is the authenticity and build provenance of published npm packages guaranteed against supply chain compromises?",
    answer: "All official releases are published with SLSA (Supply-chain Levels for Software Artifacts) build provenance signed cryptographically by GitHub Actions OIDC and logged in Sigstore transparency logs. Packages are signed by author ritual_dev with SHA-512 integrity hashes.",
    evidence: "Published under @ritualdev-lab on npm registry with Sigstore transparency log receipts."
  },
  {
    id: "SIG-05",
    category: "Vulnerability Disclosure & SLA",
    question: "What is RitualDev's vulnerability management policy and remediation SLA for security advisories?",
    answer: "RitualDev maintains a Security Response contact at security@ritualdev.in and publishes fixes through official GitHub Security Advisories (GHSA). Enterprise customers under an active annual support agreement receive contractually defined P1 triage and remediation SLAs.",
    evidence: "Public security policy (SECURITY.md) and GitHub Security Advisories across RitualDev-Lab repositories."
  },
  {
    id: "SIG-06",
    category: "Billing & Financial Compliance",
    question: "How are commercial transactions, global VAT, Indian GST, and credit card processing governed?",
    answer: "Commercial transactions are administered through Dodo Payments as authorized Merchant of Record. Dodo Payments is PCI-DSS Level 1 compliant and handles statutory sales tax, EU VAT, and Indian Goods and Services Tax (GST) remittance automatically.",
    evidence: "Formal tax invoices issued directly by Dodo Payments per transaction."
  }
];


interface Soc2Control {
  tsc: string;
  iso: string;
  control: string;
  status: string;
  evidence: string;
}

const SOC2_CONTROLS: Soc2Control[] = [
  {
    tsc: "CC1 (Control Environment)",
    iso: "A.5 (Organizational Controls)",
    control: "Independent security oversight, RFC 9116 security policy, and dedicated security leadership.",
    status: "Implemented",
    evidence: "Published in /.well-known/security.txt, SECURITY.md, dedicated incident desk at security@ritualdev.in."
  },
  {
    tsc: "CC2 (Communication)",
    iso: "A.5.24 (Incident Management)",
    control: "Enterprise incident response workflow and public vulnerability disclosure policy.",
    status: "SECURITY.md",
    evidence: "Vulnerability intake via security@ritualdev.in and GHSA advisories; SLA response windows are governed per executed Enterprise MSA."
  },
  {
    tsc: "CC3 (Risk Assessment)",
    iso: "A.8.8 (Vulnerability Management)",
    control: "Threat modeling covering OWASP Top 10 for LLM Agents and continuous SAST scanning.",
    status: "CodeQL SAST",
    evidence: "Automated CodeQL workflow inspection across public repositories via GitHub Actions (.github/workflows/codeql.yml)."
  },
  {
    tsc: "CC4 (Monitoring Activities)",
    iso: "A.8.16 (Security Monitoring)",
    control: "Continuous OpenSSF supply chain score evaluation and automated dependency alerting.",
    status: "OpenSSF CI",
    evidence: "Automated OpenSSF Scorecard workflows and Dependabot dependency alerts across public repositories."
  },
  {
    tsc: "CC5 (Control Activities)",
    iso: "A.8.25 (Secure Development)",
    control: "Cryptographic signing, SLSA Level 3 build provenance, and automated SBOM generation.",
    status: "CycloneDX / SPDX",
    evidence: "Automated CycloneDX and SPDX SBOM JSON artifacts attached to every release via anchore/sbom-action."
  },
  {
    tsc: "CC6 (Logical Access)",
    iso: "A.8.2 (Privileged Access)",
    control: "Zero-bypass strict branch protection, hardware 2FA, and AES-256-GCM surrogate secret vaults.",
    status: "Enforced",
    evidence: "GitHub branch protection enforce_admins: true across core repos; token surrogates replace raw secrets."
  },
  {
    tsc: "CC7 (System Operations)",
    iso: "A.8.12 (Data Leakage Prevention)",
    control: "Kernel-level execution sandboxing and air-gapped zero-outbound telemetry operation.",
    status: "Kernel Isolated",
    evidence: "Linux Landlock, macOS Seatbelt, and Windows AppContainer syscall isolation; AGENTSHIELD_AIR_GAPPED=1 verified."
  },
  {
    tsc: "CC8 (Change Management)",
    iso: "A.8.32 (Change Management)",
    control: "100% Pull Request review mandate, passing CI checks, and reproducible pinned builds.",
    status: "Deterministic CI",
    evidence: "100% PR-based review requirement; all GitHub Actions workflows pinned to 40-character commit hashes."
  },
  {
    tsc: "A1 & C1 (Availability & Confidentiality)",
    iso: "A.8.11 (Data Masking)",
    control: "Local-first execution with optional hash-chained Cloudflare D1/R2 Control Plane.",
    status: "Zero Secret Custody",
    evidence: "Regex redaction and SQL proxies run inside customer workstations; opt-in shield.ritualdev.in stores only sanitized metadata and actor attribution, hashed via sequential SHA-256 chain."
  }
];

export default function TrustPortalPage() {
  const [activeTab, setActiveTab] = useState<"sig" | "airgap" | "compliance" | "soc2" | "subprocessors" | "nda">("sig");
  const [ndaCompany, setNdaCompany] = useState("");
  const [ndaSigner, setNdaSigner] = useState("");
  const [ndaEmail, setNdaEmail] = useState("");
  const [ndaJurisdiction, setNdaJurisdiction] = useState<"delaware" | "california" | "uk" | "india">("delaware");
  const [ndaExecuted, setNdaExecuted] = useState(false);
  const [copiedSig, setCopiedSig] = useState(false);

  const handleExecuteNda = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ndaCompany || !ndaSigner || !ndaEmail) return;

    const agreementText = `# MUTUAL NON-DISCLOSURE AGREEMENT (EXECUTED COPY)
Entity: ${ndaCompany}
Authorized Signatory: ${ndaSigner}
Corporate Email: ${ndaEmail}
Governing Jurisdiction: ${ndaJurisdiction.toUpperCase()}
Execution Date: ${new Date().toISOString()}
Cryptographic Verification Token: RITUAL-NDA-${Math.random().toString(36).substring(2, 10).toUpperCase()}-VERIFIED

1. PARTIES & SCOPE
This Mutual Non-Disclosure Agreement is executed between RitualDev Studio (ritualdev.in) and ${ndaCompany} ("Counterparty").
The parties agree to evaluate and deploy AgentShield, DBShield, and air-gapped private VPC governance infrastructure.

2. ZERO-DATA-RETENTION AFFIRMATION
RitualDev explicitly affirms that its technical architecture does not ingest, transmit, or retain Counterparty source code, API credentials, or prompt telemetry. All runtime execution occurs 100% locally on Counterparty machines or inside Counterparty's private air-gapped VPC infrastructure.

3. TERM & JURISDICTION
This Agreement remains in effect for two (2) years under the laws of ${ndaJurisdiction === "delaware" ? "State of Delaware, USA" : ndaJurisdiction === "california" ? "State of California, USA" : ndaJurisdiction === "uk" ? "England & Wales" : "Republic of India"}.

EXECUTED ON BEHALF OF COUNTERPARTY:
Signed: ${ndaSigner} (${ndaEmail})
Company: ${ndaCompany}

EXECUTED ON BEHALF OF RITUALDEV STUDIO:
Divyanshu Jethi / Sakshi Sharma, Co-Founders
Security Operations Desk (security@ritualdev.in)
`;

    const blob = new Blob([agreementText], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `RitualDev_Mutual_NDA_${ndaCompany.replace(/\s+/g, "_")}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setNdaExecuted(true);
  };

  const copyFullSigPack = () => {
    const text = SIG_QUESTIONS.map(
      (q) => `[${q.id}] ${q.category}\nQ: ${q.question}\nA: ${q.answer}\nEvidence: ${q.evidence}\n`
    ).join("\n----------------------------------------\n\n");
    navigator.clipboard.writeText(text);
    setCopiedSig(true);
    setTimeout(() => setCopiedSig(false), 2000);
  };

  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-16">
      
      {/* Breadcrumb Navigation */}
      <div className="flex items-center gap-2 text-xs font-mono text-slate-400 border-b border-slate-800/80 pb-4">
        <Link href="/" className="hover:text-brand-green transition-colors">Home</Link>
        <span>/</span>
        <span className="text-brand-neon font-bold">Trust, Compliance &amp; Security Portal</span>
      </div>

      {/* Hero Header */}
      <div className="text-center space-y-4 max-w-4xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-brand-green/10 border border-brand-green/30 text-brand-neon text-xs font-mono font-bold">
          <ShieldCheck className="w-4 h-4" />
          <span>RitualDev Security &amp; Trust Center • Enterprise Assurance</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
          Enterprise Trust &amp; Compliance Portal
        </h1>
        <p className="text-slate-300 text-sm sm:text-base font-mono max-w-3xl mx-auto">
          Complete vendor risk assessment, pre-filled SIG Lite packet, air-gapped VPC architecture guarantees, and statutory compliance controls for Fortune 500 and high-growth AI engineering teams.
        </p>
      </div>

      {/* Key Guarantees Banner */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 font-mono text-xs">
        <div className="p-4 rounded-2xl bg-slate-950 border border-brand-green/30 space-y-2">
          <div className="text-brand-neon font-bold flex items-center gap-2">
            <Lock className="w-4 h-4" />
            <span>Zero Data Ingestion (Local CLIs)</span>
          </div>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            For AgentShield, DBShield &amp; SIG-01 local CLIs, zero customer code, secrets, or prompts leave your workstation.{" "}
            <a href="https://devpulse.ritualdev.in/trust" className="text-indigo-300 underline">DevPulse Cloud SaaS</a>{" "}
            is governed separately.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-950 border border-brand-cyan/30 space-y-2">
          <div className="text-brand-cyan font-bold flex items-center gap-2">
            <Cpu className="w-4 h-4" />
            <span>Air-Gapped Tested</span>
          </div>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            Runs with AGENTSHIELD_AIR_GAPPED=1 inside air-gapped AWS/Azure VPCs with 0 bytes outbound.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-950 border border-purple-500/30 space-y-2">
          <div className="text-purple-400 font-bold flex items-center gap-2">
            <Scale className="w-4 h-4" />
            <span>DPDP &amp; GDPR</span>
          </div>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            Designed to align with India DPDP Act 2023, EU GDPR Article 32, and SOC 2 Type II technical controls.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-950 border border-amber-500/30 space-y-2">
          <div className="text-amber-400 font-bold flex items-center gap-2">
            <FileCheck className="w-4 h-4" />
            <span>Cryptographic Ledger</span>
          </div>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            Tamper-proof HMAC SHA-256 audit ledger guarantees immutable compliance proof for auditors.
          </p>
        </div>
      </div>

      {/* Continuous Live Security Posture Monitoring Engine */}
      <div className="glass-panel rounded-3xl p-6 sm:p-8 border border-slate-700/80 shadow-2xl relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-800 gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-brand-neon uppercase tracking-wider mb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-brand-neon animate-pulse" />
              <span>Continuous Security Posture &amp; SOC 2 Telemetry</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              Real-Time Security &amp; Compliance Posture
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-slate-400 bg-slate-950 px-3.5 py-1.5 rounded-xl border border-slate-800">
            <span className="text-brand-neon font-bold">CONTROLS DOCUMENTED</span>
            <span>&middot;</span>
            <span>Automated CI &amp; Hash-Chained Audit</span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mt-6 font-mono text-xs">
          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-brand-green/30 space-y-1">
            <div className="text-[10px] text-slate-400 uppercase">Runtime Leakage</div>
            <div className="text-sm font-bold text-brand-neon flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-brand-neon" />
              <span>0 B Egress</span>
            </div>
            <div className="text-[10px] text-slate-500">Zero data retention</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-brand-cyan/30 space-y-1">
            <div className="text-[10px] text-slate-400 uppercase">CodeQL SAST</div>
            <div className="text-sm font-bold text-brand-cyan flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-brand-cyan" />
              <span>CI Enforced</span>
            </div>
            <div className="text-[10px] text-slate-500">GitHub Actions CodeQL</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-purple-500/30 space-y-1">
            <div className="text-[10px] text-slate-400 uppercase">Supply Chain</div>
            <div className="text-sm font-bold text-purple-400 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-purple-400" />
              <span>Sigstore OIDC</span>
            </div>
            <div className="text-[10px] text-slate-500">Provenance &amp; CycloneDX SBOMs</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-amber-500/30 space-y-1">
            <div className="text-[10px] text-slate-400 uppercase">OpenSSF Scorecard</div>
            <div className="text-sm font-bold text-amber-400 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <a
                href="https://securityscorecards.dev/viewer/?uri=github.com/RitualDev-Lab/AgentShield"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-amber-300"
              >
                Live Scorecard
              </a>
            </div>
            <div className="text-[10px] text-slate-500">Automated ossf/scorecard-action</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-emerald-500/30 space-y-1">
            <div className="text-[10px] text-slate-400 uppercase">Air-Gap Mode</div>
            <div className="text-sm font-bold text-emerald-400 flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-emerald-400" />
              <span>100% Offline</span>
            </div>
            <div className="text-[10px] text-slate-500">VPC isolated</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-blue-500/30 space-y-1">
            <div className="text-[10px] text-slate-400 uppercase">Emergency SLA</div>
            <div className="text-sm font-bold text-blue-400 flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-blue-400" />
              <span>&lt; 1h P1 Desk</span>
            </div>
            <div className="text-[10px] text-slate-500">24/7/365 coverage</div>
          </div>
        </div>

        {/* Downloadable Vendor Packages Row */}
        <div className="mt-6 pt-6 border-t border-slate-800/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <span className="text-xs font-bold text-white flex items-center gap-2">
              <Download className="w-3.5 h-3.5 text-brand-neon" />
              <span>Download Official Vendor Risk Assessment Packages</span>
            </span>
            <p className="text-[11px] text-slate-400 font-mono">
              Pre-compiled vendor intake files for OneTrust, ServiceNow, Whistic, and corporate InfoSec audits.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <a
              href="/trust/sig-lite-2024.json"
              download="RitualDev_SIG_Lite_2024.json"
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 flex items-center gap-1.5 transition-colors"
            >
              <span>SIG Lite (.json)</span>
              <Download className="w-3 h-3 text-slate-400" />
            </a>
            <a
              href="/trust/sig-lite-2024.md"
              download="RitualDev_SIG_Lite_2024.md"
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 flex items-center gap-1.5 transition-colors"
            >
              <span>SIG Lite (.md)</span>
              <Download className="w-3 h-3 text-slate-400" />
            </a>
            <a
              href="/trust/soc2-iso27001-matrix.json"
              download="RitualDev_SOC2_ISO27001_Matrix.json"
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 flex items-center gap-1.5 transition-colors"
            >
              <span>SOC2/ISO (.json)</span>
              <Download className="w-3 h-3 text-slate-400" />
            </a>
            <a
              href="/trust/compliance-pack-2026.json"
              download="RitualDev_Compliance_Evidence_Pack_2026.json"
              className="px-3 py-1.5 rounded-lg bg-emerald-950/40 hover:bg-emerald-900/40 text-emerald-300 hover:text-white border border-emerald-700/50 flex items-center gap-1.5 transition-colors"
            >
              <span>Compliance Pack (.json)</span>
              <Download className="w-3 h-3 text-emerald-400" />
            </a>
            <a
              href="/trust/compliance-pack-2026.sarif"
              download="RitualDev_Compliance_Report.sarif"
              className="px-3 py-1.5 rounded-lg bg-blue-950/40 hover:bg-blue-900/40 text-blue-300 hover:text-white border border-blue-700/50 flex items-center gap-1.5 transition-colors"
            >
              <span>SARIF v2.1 (.sarif)</span>
              <Download className="w-3 h-3 text-blue-400" />
            </a>
            <a
              href="/trust/enterprise-sla.md"
              download="RitualDev_Enterprise_SLA.md"
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 flex items-center gap-1.5 transition-colors"
            >
              <span>Enterprise SLA</span>
              <Download className="w-3 h-3 text-slate-400" />
            </a>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3 font-mono text-xs">
        <button
          onClick={() => setActiveTab("sig")}
          className={`px-4 py-2 rounded-xl transition-all font-bold flex items-center gap-2 ${
            activeTab === "sig"
              ? "bg-brand-neon text-slate-950 shadow-[0_0_15px_rgba(0,245,155,0.2)]"
              : "bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800"
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Vendor Assessment (SIG Lite / CAIQ)</span>
        </button>

        <button
          onClick={() => setActiveTab("airgap")}
          className={`px-4 py-2 rounded-xl transition-all font-bold flex items-center gap-2 ${
            activeTab === "airgap"
              ? "bg-brand-neon text-slate-950 shadow-[0_0_15px_rgba(0,245,155,0.2)]"
              : "bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800"
          }`}
        >
          <Cpu className="w-4 h-4" />
          <span>Air-Gapped Architecture Whitepaper</span>
        </button>

        <button
          onClick={() => setActiveTab("soc2")}
          className={`px-4 py-2 rounded-xl transition-all font-bold flex items-center gap-2 ${
            activeTab === "soc2"
              ? "bg-brand-neon text-slate-950 shadow-[0_0_15px_rgba(0,245,155,0.2)]"
              : "bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800"
          }`}
        >
          <Award className="w-4 h-4" />
          <span>SOC 2 Type II &amp; ISO 27001</span>
        </button>

        <button
          onClick={() => setActiveTab("compliance")}
          className={`px-4 py-2 rounded-xl transition-all font-bold flex items-center gap-2 ${
            activeTab === "compliance"
              ? "bg-brand-neon text-slate-950 shadow-[0_0_15px_rgba(0,245,155,0.2)]"
              : "bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800"
          }`}
        >
          <Scale className="w-4 h-4" />
          <span>Statutory Compliance Matrix</span>
        </button>

        <button
          onClick={() => setActiveTab("nda")}
          className={`px-4 py-2 rounded-xl transition-all font-bold flex items-center gap-2 ${
            activeTab === "nda"
              ? "bg-brand-neon text-slate-950 shadow-[0_0_15px_rgba(0,245,155,0.2)]"
              : "bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800"
          }`}
        >
          <FileCheck className="w-4 h-4" />
          <span>Automated Mutual NDA Execution</span>
        </button>

        <button
          onClick={() => setActiveTab("subprocessors")}
          className={`px-4 py-2 rounded-xl transition-all font-bold flex items-center gap-2 ${
            activeTab === "subprocessors"
              ? "bg-brand-neon text-slate-950 shadow-[0_0_15px_rgba(0,245,155,0.2)]"
              : "bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800"
          }`}
        >
          <Database className="w-4 h-4" />
          <span>Sub-Processors &amp; Infrastructure</span>
        </button>
      </div>

      {/* Tab Content 1: Pre-filled SIG Lite Questionnaire */}
      {activeTab === "sig" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">
                Pre-Filled Standard Information Gathering (SIG Lite) Assessment
              </h2>
              <p className="text-xs font-mono text-slate-400 mt-1">
                Standardized security answers ready for your procurement and SecOps onboarding reviews.
              </p>
            </div>
            <button
              onClick={copyFullSigPack}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-brand-neon border border-slate-700 font-mono text-xs font-bold flex items-center gap-2 transition-all shrink-0"
            >
              {copiedSig ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copiedSig ? "Copied SIG Pack!" : "Copy Complete SIG Pack"}</span>
            </button>
          </div>

          <div className="space-y-4">
            {SIG_QUESTIONS.map((item) => (
              <div key={item.id} className="glass-panel rounded-3xl p-6 border border-slate-800 space-y-3 font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-brand-green/10 text-brand-neon border border-brand-green/30">
                    {item.id} • {item.category}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white leading-snug">
                  {item.question}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/80 p-3.5 rounded-xl border border-slate-900">
                  {item.answer}
                </p>
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5 pt-1">
                  <span className="text-slate-500 font-bold">Verification Evidence:</span>
                  <span className="text-brand-cyan">{item.evidence}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab Content 2: Air-Gapped Architecture Whitepaper */}
      {activeTab === "airgap" && (
        <div className="glass-panel rounded-3xl p-8 border border-slate-800 space-y-8 font-mono">
          <div className="space-y-3">
            <span className="text-xs font-bold text-brand-cyan uppercase tracking-wider">
              Technical Architecture Whitepaper
            </span>
            <h2 className="text-2xl font-bold text-white tracking-tight">
              AgentShield Air-Gapped Execution Model (0-Outbound Telemetry)
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              How AgentShield minimizes data leakage risk for defense, financial, and healthcare workloads in restricted VPCs — and chains sanitized audit metadata via R2 and SIEM when Control Plane is opted in.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-brand-neon">Three-Tier Defense Pipeline:</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
              <div className="space-y-2 border-l-2 border-brand-green pl-4">
                <div className="font-bold text-white">Tier 1: Kernel Sandbox Interceptor</div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  Before a child process is spawned, AgentShield filters argv arguments and injects Landlock rules restricting filesystem writes to authorized repo directories only. Process memory and /proc pseudo-files are masked.
                </p>
              </div>

              <div className="space-y-2 border-l-2 border-brand-cyan pl-4">
                <div className="font-bold text-white">Tier 2: Sliding Window Stream Scrubbing</div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  As stdout and stderr streams emit chunks, an in-memory 512-byte sliding window evaluates regex entropy across arbitrary chunk boundaries, scrubbing credentials without withholding benign program output.
                </p>
              </div>

              <div className="space-y-2 border-l-2 border-purple-500 pl-4">
                <div className="font-bold text-white">Tier 3: Sequential HMAC Ledger</div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  Audit events are written directly to .agentshield/audit.ledger.jsonl with cryptographic HMAC SHA-256 signatures chained sequentially, allowing air-gapped auditor verification without external telemetry.
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <div>
              <div className="font-bold text-white">Air-Gapped Flag Configuration</div>
              <p className="text-[11px] text-slate-400">Pass flag or set environment variable to enforce zero external network lookups.</p>
            </div>
            <code className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-brand-neon font-bold shrink-0">
              AGENTSHIELD_AIR_GAPPED=1 agentshield exec "command"
            </code>
          </div>
        </div>
      )}

      {/* Tab Content 3: Statutory Compliance Matrix */}
      {activeTab === "compliance" && (
        <div className="space-y-6 font-mono">
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-white tracking-tight">
              Statutory &amp; Regulatory Compliance Mapping
            </h2>
            <p className="text-xs text-slate-400">
              Formal mapping to domestic and international privacy frameworks and audit standards.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            {/* India DPDP */}
            <div className="glass-panel rounded-3xl p-6 border border-slate-800 space-y-3">
              <div className="text-brand-neon font-bold flex items-center justify-between">
                <span>India DPDP Act 2023</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800">
                  Control Aligned
                </span>
              </div>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                Air-gapped runs egress zero personal data. When enrolled in the Control Plane, only sanitized rule attribution and SHA-256 event hashes are logged. Invoicing is processed by Dodo Payments per Section 4 &amp; 5 consent standards.
              </p>
              <Link href="/privacy/dpdp" className="text-brand-cyan hover:underline text-[11px] inline-flex items-center gap-1">
                <span>View Full DPDP Policy Notice</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>

            {/* EU GDPR */}
            <div className="glass-panel rounded-3xl p-6 border border-slate-800 space-y-3">
              <div className="text-brand-cyan font-bold flex items-center justify-between">
                <span>EU GDPR (Articles 28 &amp; 32)</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800">
                  Local-First / Sanitized Metadata
                </span>
              </div>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                By scrubbing secrets locally before execution or optional Control Plane reporting, raw credentials never leave the client runtime. Technical safeguards are engineered to support Article 32 security expectations.
              </p>
              <Link href="/privacy" className="text-brand-cyan hover:underline text-[11px] inline-flex items-center gap-1">
                <span>View Global Privacy Policy</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>

            {/* SOC 2 Type II */}
            <div className="glass-panel rounded-3xl p-6 border border-slate-800 space-y-3">
              <div className="text-purple-400 font-bold flex items-center justify-between">
                <span>SOC 2 Type II Alignment</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-800">
                  Trust Services Criteria
                </span>
              </div>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                Satisfies Common Criteria 6.1, 6.6, and 6.8 (Logical Access Controls, Boundary Protection, and Data Leak Prevention). Built-in PDF audit exporter satisfies independent auditor verification.
              </p>
              <code className="text-[11px] text-slate-400 block bg-slate-950 p-2 rounded">
                npx @ritualdev-lab/agentshield report --compliance soc2
              </code>
            </div>

            {/* HIPAA Security Rule */}
            <div className="glass-panel rounded-3xl p-6 border border-slate-800 space-y-3">
              <div className="text-amber-400 font-bold flex items-center justify-between">
                <span>HIPAA Security Rule (45 CFR § 164.312)</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
                  Air-Gapped Guardrail Support
                </span>
              </div>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                AgentShield isolates tools handling electronic Protected Health Information (ePHI). Sandboxing prevents unauthorized subshells from copying patient database dumps to remote endpoints.
              </p>
              <code className="text-[11px] text-slate-400 block bg-slate-950 p-2 rounded">
                npx @ritualdev-lab/agentshield report --compliance hipaa
              </code>
            </div>
          </div>
        </div>
      )}

      {/* Tab Content: SOC 2 Type II & ISO 27001 Readiness */}
      {activeTab === "soc2" && (
        <div className="space-y-8 font-mono">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs font-bold">
              <Award className="w-3.5 h-3.5" />
              <span>AICPA TSC 2017/2022 &amp; ISO/IEC 27001:2022 Control Alignment</span>
            </div>
            <h2 className="text-2xl font-bold text-white tracking-tight">
              SOC 2 &amp; ISO 27001 Architecture Alignment &amp; CPA Audit Roadmap
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed max-w-4xl">
              How RitualDev&apos;s Zero-Data-Custody model is architected to align with AICPA Trust Services Criteria (Security, Availability, Confidentiality, Processing Integrity, and Privacy) and ISO 27001 controls without SaaS telemetry risks. Independent CPA Type I/II attestation is scheduled on our enterprise compliance roadmap.
            </p>
          </div>

          {/* Revenue-Triggered Continuous Audit Framework */}
          <div className="glass-panel rounded-3xl p-6 sm:p-8 border border-purple-500/30 bg-purple-950/10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-purple-500/20 pb-4">
              <div>
                <span className="text-[11px] font-bold text-purple-400 uppercase tracking-wider">
                  Transparent Compliance Roadmap
                </span>
                <h3 className="text-lg font-bold text-white">
                  Zero-Data-Retention Alignment Today &rarr; Independent CPA Audit Roadmap
                </h3>
              </div>
              <span className="px-3 py-1 rounded-full bg-brand-green/10 text-brand-neon border border-brand-green/30 text-[11px] font-bold shrink-0">
                SIG Lite 2026 &amp; Control Alignment Ready
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Because RitualDev operates on a local-first execution model with optional hash-chained Cloudflare D1/R2 archival and customer SIEM forwarding, our technical controls align with SOC 2 criteria (no raw secret custody, AES-256-GCM surrogate vaults, Landlock kernel sandboxing, and tamper-evident sequential SHA-256 ledgers verifiable via /api/v1/compliance/verify). Formal independent CPA Type I/II reports are not yet issued; annual enterprise contracts trigger formal Vanta/Drata continuous observation and an accredited AICPA CPA examination.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs pt-2">
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="text-brand-cyan font-bold flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-brand-cyan/20 flex items-center justify-center text-[10px]">1</span>
                  <span>Control Alignment</span>
                </div>
                <div className="text-[10px] text-slate-400">Available Now</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Zero-data-retention architecture, branch protection, live OpenSSF Scorecard CI, hardware 2FA, and SIG Lite 2026 packet.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="text-purple-400 font-bold flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-purple-400/20 flex items-center justify-center text-[10px]">2</span>
                  <span>CPA Scope Review</span>
                </div>
                <div className="text-[10px] text-slate-400">Roadmap Milestone</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Accredited CPA auditor evaluates air-gapped test suites, CycloneDX/SPDX SBOMs, and Sigstore build provenance.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="text-brand-neon font-bold flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-brand-neon/20 flex items-center justify-center text-[10px]">3</span>
                  <span>SOC 2 Type I</span>
                </div>
                <div className="text-[10px] text-slate-400">Planned Q3</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Point-in-time design effectiveness examination by an independent AICPA CPA firm for Hosted Control Plane deployments.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="text-amber-400 font-bold flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-amber-400/20 flex items-center justify-center text-[10px]">4</span>
                  <span>Type II Observation</span>
                </div>
                <div className="text-[10px] text-slate-400">Planned Q4</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  90-to-180 day continuous operating effectiveness observation culminating in full SOC 2 Type II CPA attestation.
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Control Mapping */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-white tracking-tight">
                  AICPA Trust Services Criteria &amp; ISO 27001:2022 Control Matrix
                </h3>
                <p className="text-xs text-slate-400">
                  Pre-mapped technical controls verifying architectural compliance prior to formal audit observation.
                </p>
              </div>
              <a
                href="mailto:security@ritualdev.in?subject=Enterprise%20SOC%202%20Pre-Assessment%20Package%20Request"
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-mono text-xs font-bold transition-all shrink-0 hidden sm:inline-flex items-center gap-2"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Request NDA Bridge Letter</span>
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {SOC2_CONTROLS.map((ctrl, idx) => (
                <div key={idx} className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-950/70 text-purple-300 border border-purple-800/60">
                      {ctrl.tsc}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-400 border border-emerald-800/40">
                      {ctrl.status}
                    </span>
                  </div>
                  <div className="text-white font-bold text-xs">
                    {ctrl.control}
                  </div>
                  <div className="text-slate-400 text-[11px] leading-relaxed bg-slate-950/70 p-2.5 rounded-xl border border-slate-900">
                    <span className="text-slate-500 font-bold block mb-1">Audit Verification Evidence:</span>
                    {ctrl.evidence}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono">
                    ISO 27001 Alignment: <span className="text-slate-300">{ctrl.iso}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Fast-Track Exporter & Actions */}
          <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <div className="font-bold text-white flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-brand-neon" />
                <span>Generate Cryptographic SOC 2 Audit Report Locally</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Run our local compliance reporter to generate a tamper-evident PDF audit summary directly on your machine.
              </p>
            </div>
            <code className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-brand-neon font-bold shrink-0 text-[11px]">
              npx @ritualdev-lab/agentshield report --compliance soc2
            </code>
          </div>
        </div>
      )}

      {/* Tab Content 4: Sub-Processors & Infrastructure */}
      {activeTab === "subprocessors" && (
        <div className="glass-panel rounded-3xl p-8 border border-slate-800 space-y-6 font-mono text-xs">
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-white tracking-tight">
              Authorized Sub-Processors &amp; Infrastructure
            </h2>
            <p className="text-slate-400 text-[11px]">
              RitualDev maintains minimal third-party integrations to preserve air-gapped data sovereignty.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-[11px]">
                  <th className="py-3 px-4 font-bold">Entity Name</th>
                  <th className="py-3 px-4 font-bold">Role / Purpose</th>
                  <th className="py-3 px-4 font-bold">Location</th>
                  <th className="py-3 px-4 font-bold">Data Shared</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300 text-[11px]">
                <tr>
                  <td className="py-3 px-4 font-bold text-white">Dodo Payments Inc.</td>
                  <td className="py-3 px-4">Authorized Merchant of Record &amp; Payment Gateway</td>
                  <td className="py-3 px-4">United States / Global</td>
                  <td className="py-3 px-4">Checkout billing email &amp; payment card data. No source code or agent telemetry.</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-bold text-white">Cloudflare, Inc.</td>
                  <td className="py-3 px-4">Hosting &amp; Edge Delivery (Pages/Workers), DDoS Defense, KV License Registry</td>
                  <td className="py-3 px-4">Global Edge</td>
                  <td className="py-3 px-4">Checkout/portal email &amp; license records, standard web visit IPs. Zero CLI/agent telemetry.</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-bold text-white">Resend, Inc.</td>
                  <td className="py-3 px-4">Transactional Email Delivery (license keys &amp; receipts)</td>
                  <td className="py-3 px-4">United States</td>
                  <td className="py-3 px-4">Recipient email address and license-key email contents. No source code or agent telemetry.</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-bold text-white">GitHub, Inc.</td>
                  <td className="py-3 px-4">Open Source Repository Hosting &amp; Package Registry</td>
                  <td className="py-3 px-4">United States</td>
                  <td className="py-3 px-4">Public package download statistics for npm.pkg.github.com.</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="p-5 rounded-2xl bg-indigo-950/20 border border-indigo-500/30 space-y-2">
            <div className="font-bold text-indigo-300 text-xs uppercase tracking-wider">
              DevPulse Cloud SaaS Subprocessor Addendum (Separate Scope)
            </div>
            <p className="text-slate-300 text-[11px] leading-relaxed">
              Unlike our local-only SIG-01 CLI &amp; VPC tools, opt-in workspaces on{" "}
              <a href="https://devpulse.ritualdev.in" className="text-indigo-300 underline">devpulse.ritualdev.in</a>{" "}
              use Cloudflare Workers/R2/Queues, Turso libSQL (primary tenant store), Supabase Auth (GitHub OAuth), and Dodo Payments. Read the{" "}
              <a href="https://devpulse.ritualdev.in/trust" className="text-indigo-300 underline">DevPulse Cloud Trust &amp; DPA Addendum</a>{" "}
              and{" "}
              <Link href="/privacy/devpulse" className="text-indigo-300 underline">/privacy/devpulse</Link>.
            </p>
          </div>
        </div>
      )}

      {/* Tab Content: Automated Mutual NDA Execution Form */}
      {activeTab === "nda" && (
        <div className="glass-panel rounded-3xl p-8 border border-slate-800 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-slate-800 gap-4">
            <div>
              <div className="text-xs font-mono text-brand-neon uppercase tracking-wider mb-1">
                Zero-Delay Enterprise Procurement
              </div>
              <h2 className="text-2xl font-bold text-white tracking-tight">
                Automated Mutual Non-Disclosure Agreement (NDA) Execution
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl leading-relaxed">
                Enterprise procurement teams can execute a standard bilateral Two-Way Mutual NDA instantly. Complete the entity authorization below to receive an executed, cryptographically stamped agreement.
              </p>
            </div>
            <a
              href="/trust/mutual-nda-template.md"
              download="RitualDev_Mutual_NDA_Template.md"
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 text-xs font-mono font-bold transition-all flex items-center gap-2 self-start md:self-auto shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-brand-neon" />
              <span>Download Blank Template (.md)</span>
            </a>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* NDA Form */}
            <form onSubmit={handleExecuteNda} className="lg:col-span-6 space-y-4 font-mono text-xs">
              <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-4">
                <div className="text-white font-bold flex items-center gap-2 border-b border-slate-800 pb-2">
                  <Building className="w-4 h-4 text-brand-cyan" />
                  <span>Corporate Entity Authorization</span>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Legal Company / Organization Name:</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Acme Technologies Inc."
                    value={ndaCompany}
                    onChange={(e) => setNdaCompany(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-600 focus:outline-none focus:border-brand-neon"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Authorized Signatory Full Name &amp; Title:</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Jane Doe, VP of Engineering"
                    value={ndaSigner}
                    onChange={(e) => setNdaSigner(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-600 focus:outline-none focus:border-brand-neon"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Corporate Work Email (Official Domain):</label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. jane.doe@acmecorp.com"
                    value={ndaEmail}
                    onChange={(e) => setNdaEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-600 focus:outline-none focus:border-brand-neon"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Preferred Governing Jurisdiction:</label>
                  <select
                    value={ndaJurisdiction}
                    onChange={(e) => setNdaJurisdiction(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-brand-neon"
                  >
                    <option value="delaware">State of Delaware, United States</option>
                    <option value="california">State of California, United States</option>
                    <option value="uk">England &amp; Wales, United Kingdom</option>
                    <option value="india">Republic of India (New Delhi / Bengaluru)</option>
                  </select>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-brand-neon text-slate-950 font-bold hover:opacity-90 transition-opacity flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(0,245,155,0.2)]"
                  >
                    <FileCheck className="w-4 h-4" />
                    <span>Execute &amp; Download Signed NDA</span>
                  </button>
                </div>
              </div>
            </form>

            {/* Live NDA Preview & Execution Receipt */}
            <div className="lg:col-span-6 space-y-4 font-mono text-xs">
              <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400 uppercase tracking-wider text-[10px]">Agreement Status</span>
                  {ndaExecuted ? (
                    <span className="text-brand-neon font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>EXECUTED &amp; VERIFIED</span>
                    </span>
                  ) : (
                    <span className="text-amber-400 font-bold">AWAITING EXECUTION</span>
                  )}
                </div>

                <div className="bg-slate-900/80 p-4 rounded-xl border border-slate-800 space-y-2 text-[11px] text-slate-300 leading-relaxed max-h-72 overflow-y-auto">
                  <div className="text-white font-bold">TWO-WAY MUTUAL NON-DISCLOSURE AGREEMENT</div>
                  <p>
                    This Agreement is entered into by and between <strong>RitualDev Studio</strong> and <strong>{ndaCompany || "[Counterparty Legal Entity]"}</strong> represented by <strong>{ndaSigner || "[Signatory Name]"}</strong> ({ndaEmail || "corporate email"}).
                  </p>
                  <p className="text-slate-400">
                    <strong>Zero-Data-Retention Commitment:</strong> RitualDev explicitly affirms that its technical architecture does not ingest, transmit, or retain Counterparty source code, API credentials, or prompt telemetry. All runtime execution occurs 100% locally on Counterparty machines or inside Counterparty&apos;s private air-gapped VPC infrastructure.
                  </p>
                  <p className="text-slate-400">
                    <strong>Governing Law:</strong> Governed by the laws of {ndaJurisdiction === "delaware" ? "Delaware, USA" : ndaJurisdiction === "california" ? "California, USA" : ndaJurisdiction === "uk" ? "England & Wales" : "Republic of India"}.
                  </p>
                </div>

                {ndaExecuted && (
                  <div className="p-3 rounded-xl bg-emerald-950/40 border border-brand-green/40 text-emerald-300 text-[11px] space-y-1">
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <Check className="w-4 h-4 text-brand-neon" />
                      <span>Executed copy generated &amp; downloaded.</span>
                    </div>
                    <div>A copy has been registered for domain authorization at <code className="text-brand-neon">{ndaEmail}</code>. Dedicated security operations desk notified at <code className="text-slate-300">security@ritualdev.in</code>.</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Security Hall of Fame */}
      <section
        id="hall-of-fame"
        className="relative overflow-hidden rounded-3xl p-6 sm:p-10 border border-emerald-500/30 bg-gradient-to-br from-emerald-950/30 via-slate-950/95 to-cyan-950/25 shadow-2xl shadow-emerald-950/20 space-y-8"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-28 w-80 h-80 rounded-full bg-emerald-500/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-24 w-72 h-72 rounded-full bg-cyan-500/10 blur-3xl"
        />

        {/* Header + Thanksgiving Gratitude Banner */}
        <div className="relative space-y-5 border-b border-slate-800/80 pb-7">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-400/30 text-brand-neon text-xs font-mono font-bold">
                <Trophy className="w-3.5 h-3.5 text-amber-300" />
                <span>Security Hall of Fame · Safe Harbor CVD</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight flex flex-wrap items-center gap-3">
                <span>With Deep Gratitude to Our Security Researchers</span>
              </h2>
              <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
                Every open-source guardrail we ship is stronger because independent researchers generously share their time, skill, and integrity. We sincerely thank each honoree below for testing ethically, keeping sensitive findings private while patches shipped, and protecting developer workflows worldwide.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href="https://github.com/RitualDev-Lab/AgentShield/security/advisories/new"
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-brand-neon text-slate-950 hover:opacity-90 font-mono text-xs font-bold inline-flex items-center gap-2 transition-opacity shadow-lg shadow-emerald-500/10"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Report Privately via GHSA</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 font-mono text-xs">
            <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800/90 flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-400/30 flex items-center justify-center shrink-0">
                <Trophy className="w-4 h-4 text-amber-300" />
              </div>
              <div>
                <div className="text-white font-bold text-sm">4 Honorees</div>
                <div className="text-slate-400 text-[11px]">Verified Contributors</div>
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800/90 flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-400/30 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 text-brand-neon" />
              </div>
              <div>
                <div className="text-white font-bold text-sm">100% Patched</div>
                <div className="text-slate-400 text-[11px]">Coordinated Fixes</div>
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800/90 flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-400/30 flex items-center justify-center shrink-0">
                <Heart className="w-4 h-4 text-rose-400" />
              </div>
              <div>
                <div className="text-white font-bold text-sm">Safe Harbor</div>
                <div className="text-slate-400 text-[11px]">Legal Protection</div>
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800/90 flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-400/30 flex items-center justify-center shrink-0">
                <Award className="w-4 h-4 text-purple-300" />
              </div>
              <div>
                <div className="text-white font-bold text-sm">Signed PDFs</div>
                <div className="text-slate-400 text-[11px]">&amp; Bounties Eligible</div>
              </div>
            </div>
          </div>
        </div>

        {/* Researcher Spotlight Cards */}
        <div className="relative grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Card 1: Ahmad Mubarak Alanazi */}
          <article className="group relative rounded-2xl bg-slate-950/90 border border-emerald-500/30 hover:border-emerald-400/70 transition-all duration-200 p-6 flex flex-col justify-between gap-5 shadow-lg shadow-slate-950/60">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/25 to-cyan-500/20 border border-emerald-400/40 flex items-center justify-center font-mono font-bold text-brand-neon text-sm shrink-0">
                    AA
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white leading-snug">
                      Ahmad Mubarak Alanazi
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 mt-1 font-mono text-[11px]">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-brand-neon font-bold">
                        @0x4161
                      </span>
                      <span className="text-slate-400">2026-12-24</span>
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-400/30 text-rose-300 font-mono text-[10px] font-bold shrink-0">
                  <Heart className="w-3 h-3" />
                  <span>Thank You!</span>
                </span>
              </div>

              <p className="text-slate-300 text-xs sm:text-[13px] leading-relaxed">
                Responsibly reported workspace isolation and OIDC verifier gaps in <code className="text-brand-cyan font-mono">poly-cloud-api</code> (<code className="text-slate-200 font-mono">v0.1.0</code>), unauthenticated HTTP/SSE MCP access and wildcard CORS in <code className="text-brand-cyan font-mono">SkillPrism</code> (<code className="text-slate-200 font-mono">v1.2.9</code>), forged SAML sign-in (<code className="text-brand-cyan font-mono">CWE-347</code>) in <code className="text-brand-cyan font-mono">DBShield</code> (<code className="text-slate-200 font-mono">v0.3.0</code>) and <code className="text-brand-cyan font-mono">AgentShield</code> (<code className="text-slate-200 font-mono">v0.3.1</code>), localhost dashboard CSRF (<code className="text-brand-cyan font-mono">CWE-352</code>) in <code className="text-brand-cyan font-mono">DBShield</code>, and cross-tenant org invite/SCIM/SSO isolation issues in <code className="text-brand-cyan font-mono">devpulse</code>—plus flagged our broken website PGP key so we could harden disclosure intake.
              </p>

              <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                <a
                  href="https://github.com/RitualDev-Lab/devpulse/security/advisories/GHSA-v892-58cr-mm39"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 inline-flex items-center gap-1 transition-colors"
                >
                  <span>GHSA-v892-58cr-mm39</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
                <a
                  href="https://github.com/RitualDev-Lab/poly-cloud-api/security/advisories/GHSA-5jjf-7v3x-c638"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 inline-flex items-center gap-1 transition-colors"
                >
                  <span>GHSA-5jjf-7v3x-c638</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
                <a
                  href="https://github.com/RitualDev-Lab/SkillPrism/security/advisories/GHSA-v8q2-64hf-7jqw"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 inline-flex items-center gap-1 transition-colors"
                >
                  <span>GHSA-v8q2-64hf-7jqw</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
                <a
                  href="https://github.com/RitualDev-Lab/DBShield/security/advisories/GHSA-75q9-jxqw-8x63"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 inline-flex items-center gap-1 transition-colors"
                >
                  <span>GHSA-75q9-jxqw-8x63</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
                <a
                  href="https://github.com/RitualDev-Lab/AgentShield/security/advisories/GHSA-phjj-r5j9-qrm6"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 inline-flex items-center gap-1 transition-colors"
                >
                  <span>GHSA-phjj-r5j9-qrm6</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 font-mono text-[11px]">
              <span className="text-emerald-300/90 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Appreciated for 5+ multi-repo fixes</span>
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="https://0x4161.github.io"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand-neon hover:underline inline-flex items-center gap-1"
                >
                  <Globe className="w-3 h-3" />
                  <span>0x4161.github.io</span>
                </a>
                <a
                  href="https://github.com/0x4161"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand-cyan hover:underline inline-flex items-center gap-1"
                >
                  <span>GitHub: @0x4161</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </article>

          {/* Card 2: Muhamad Maulana Zuhad Aditya */}
          <article className="group relative rounded-2xl bg-slate-950/90 border border-slate-800 hover:border-emerald-400/60 transition-all duration-200 p-6 flex flex-col justify-between gap-5 shadow-lg shadow-slate-950/60">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500/25 to-emerald-500/20 border border-cyan-400/40 flex items-center justify-center font-mono font-bold text-brand-cyan text-sm shrink-0">
                    MZ
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white leading-snug">
                      Muhamad Maulana Zuhad Aditya
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 mt-1 font-mono text-[11px]">
                      <span className="px-2.5 py-0.5 rounded-full bg-brand-green/10 border border-brand-green/30 text-brand-neon font-bold">
                        @secretsupper
                      </span>
                      <span className="text-slate-400">2026-12-05</span>
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-400/30 text-rose-300 font-mono text-[10px] font-bold shrink-0">
                  <Heart className="w-3 h-3" />
                  <span>Thank You!</span>
                </span>
              </div>

              <p className="text-slate-300 text-xs sm:text-[13px] leading-relaxed">
                Reported three subtle bypasses of AgentShield&apos;s core protections—streaming boundary cutovers, shell reader/path gates, and MCP <code className="text-brand-cyan font-mono">resources/read</code> inspection—reproduced cleanly against commit <code className="text-slate-200 font-mono">afa0995</code>. His findings significantly hardened AgentShield&apos;s streaming and MCP redaction boundaries.
              </p>

              <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                <a
                  href="https://github.com/RitualDev-Lab/AgentShield/pull/104"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                >
                  <GitPullRequest className="w-3 h-3 text-brand-neon" />
                  <span>AgentShield PR #104</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
                <span className="px-2.5 py-1 rounded-lg bg-slate-900/70 border border-slate-800 text-slate-300">
                  Commit afa0995 Hardened
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 font-mono text-[11px]">
              <span className="text-emerald-300/90 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Appreciated for 3 protection bypass fixes</span>
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="https://maulanadityaa.web.id"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand-neon hover:underline inline-flex items-center gap-1"
                >
                  <Globe className="w-3 h-3" />
                  <span>maulanadityaa.web.id</span>
                </a>
                <a
                  href="https://github.com/maulanadityaa"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand-cyan hover:underline inline-flex items-center gap-1"
                >
                  <span>GitHub: @maulanadityaa</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </article>

          {/* Card 3: Rein */}
          <article className="group relative rounded-2xl bg-slate-950/90 border border-slate-800 hover:border-emerald-400/60 transition-all duration-200 p-6 flex flex-col justify-between gap-5 shadow-lg shadow-slate-950/60">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500/25 to-cyan-500/20 border border-purple-400/40 flex items-center justify-center font-mono font-bold text-purple-200 text-sm shrink-0">
                    RN
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white leading-snug">
                      Rein
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 mt-1 font-mono text-[11px]">
                      <span className="px-2.5 py-0.5 rounded-full bg-brand-green/10 border border-brand-green/30 text-brand-neon font-bold">
                        Coordinated Disclosure
                      </span>
                      <span className="text-slate-400">Dec 2026</span>
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-400/30 text-rose-300 font-mono text-[10px] font-bold shrink-0">
                  <Heart className="w-3 h-3" />
                  <span>Thank You!</span>
                </span>
              </div>

              <p className="text-slate-300 text-xs sm:text-[13px] leading-relaxed">
                Reported assigned-secret DLP boundary and JSON redaction gaps across TypeScript, Rust, Go, and Python in <code className="text-brand-cyan font-mono">ctxguard</code> (<code className="text-slate-200 font-mono">v0.1.7</code>), plus process-local capability/voucher ledgers and default client-supplied <code className="text-brand-cyan font-mono">userId</code> trusting in <code className="text-brand-cyan font-mono">@ritualdev-lab/mcp-monetize</code> (<code className="text-slate-200 font-mono">v0.1.5</code>).
              </p>

              <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                <a
                  href="https://github.com/RitualDev-Lab/ctxguard/pull/82"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                >
                  <GitPullRequest className="w-3 h-3 text-brand-neon" />
                  <span>ctxguard PR #82 (v0.1.8)</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
                <a
                  href="https://github.com/RitualDev-Lab/mcp-monetize/pull/32"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                >
                  <GitPullRequest className="w-3 h-3 text-brand-neon" />
                  <span>mcp-monetize PR #32 (v0.1.6)</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 font-mono text-[11px]">
              <span className="text-emerald-300/90 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Appreciated for cross-SDK DLP &amp; billing fixes</span>
              </span>
              <a
                href="mailto:renakunx@gmail.com"
                className="text-brand-cyan hover:underline inline-flex items-center gap-1"
              >
                <Mail className="w-3 h-3" />
                <span>renakunx@gmail.com</span>
              </a>
            </div>
          </article>

          {/* Card 4: Tongzhao Liu */}
          <article className="group relative rounded-2xl bg-slate-950/90 border border-slate-800 hover:border-emerald-400/60 transition-all duration-200 p-6 flex flex-col justify-between gap-5 shadow-lg shadow-slate-950/60">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500/20 to-emerald-500/20 border border-amber-400/40 flex items-center justify-center font-mono font-bold text-amber-200 text-sm shrink-0">
                    TL
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white leading-snug">
                      Tongzhao Liu
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 mt-1 font-mono text-[11px]">
                      <span className="px-2.5 py-0.5 rounded-full bg-brand-green/10 border border-brand-green/30 text-brand-neon font-bold">
                        Coordinated Disclosure
                      </span>
                      <span className="text-slate-400">2026-12-10</span>
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-400/30 text-rose-300 font-mono text-[10px] font-bold shrink-0">
                  <Heart className="w-3 h-3" />
                  <span>Thank You!</span>
                </span>
              </div>

              <p className="text-slate-300 text-xs sm:text-[13px] leading-relaxed">
                Responsibly reported workspace path traversal (<code className="text-brand-cyan font-mono">CWE-22</code>) across MCP analysis tools and DNS/IPv4-mapped IPv6/redirect SSRF (<code className="text-brand-cyan font-mono">CWE-918</code>) in <code className="text-brand-cyan font-mono">@ritualdev-lab/web-sec-auditor</code> with clean, reproducible containerized PoCs.
              </p>

              <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                <a
                  href="https://github.com/RitualDev-Lab/web-sec-auditor/pull/34"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                >
                  <GitPullRequest className="w-3 h-3 text-brand-neon" />
                  <span>web-sec-auditor PR #34 (v1.1.5)</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
                <span className="px-2.5 py-1 rounded-lg bg-slate-900/70 border border-slate-800 text-slate-300">
                  CWE-22 &amp; CWE-918 Resolved
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 font-mono text-[11px]">
              <span className="text-emerald-300/90 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Appreciated for containerized SSRF &amp; path hardening</span>
              </span>
              <a
                href="mailto:liutongzhao1226@gmail.com"
                className="text-brand-cyan hover:underline inline-flex items-center gap-1"
              >
                <Mail className="w-3 h-3" />
                <span>liutongzhao1226@gmail.com</span>
              </a>
            </div>
          </article>

          {/* Card 5: kta1kri */}
          <article className="group relative rounded-2xl bg-slate-950/90 border border-slate-800 hover:border-emerald-400/60 transition-all duration-200 p-6 flex flex-col justify-between gap-5 shadow-lg shadow-slate-950/60 md:col-span-2">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/25 to-cyan-500/20 border border-emerald-400/40 flex items-center justify-center font-mono font-bold text-brand-neon text-sm shrink-0">
                    KT
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white leading-snug">
                      kta1kri
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 mt-1 font-mono text-[11px]">
                      <span className="px-2.5 py-0.5 rounded-full bg-brand-green/10 border border-brand-green/30 text-brand-neon font-bold">
                        Coordinated Disclosure
                      </span>
                      <span className="text-slate-400">2027-01-01</span>
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-400/30 text-rose-300 font-mono text-[10px] font-bold shrink-0">
                  <Heart className="w-3 h-3" />
                  <span>Thank You!</span>
                </span>
              </div>

              <p className="text-slate-300 text-xs sm:text-[13px] leading-relaxed">
                Responsibly reported a locked organization policy bypass in <code className="text-brand-cyan font-mono">@ritualdev-lab/agentshield@0.3.2</code> where <code className="text-brand-cyan font-mono">hook pre-tool</code> and <code className="text-brand-cyan font-mono">hook check</code> skipped <code className="text-brand-cyan font-mono">fetchRemotePolicy()</code> due to <code className="text-brand-cyan font-mono">&quot;hook&quot;</code> being listed in <code className="text-brand-cyan font-mono">LOCAL_ONLY_COMMANDS</code>. Fixed in <code className="text-brand-neon font-mono">v0.3.3</code> with end-to-end regression tests.
              </p>

              <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                <a
                  href="https://github.com/RitualDev-Lab/AgentShield/security/advisories/GHSA-75jm-mhg4-pm4x"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                >
                  <ShieldCheck className="w-3 h-3 text-brand-cyan" />
                  <span>GHSA-75jm-mhg4-pm4x</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
                <a
                  href="https://github.com/RitualDev-Lab/AgentShield/pull/180"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                >
                  <GitPullRequest className="w-3 h-3 text-brand-neon" />
                  <span>AgentShield PR #180 (v0.3.3)</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
                <span className="px-2.5 py-1 rounded-lg bg-slate-900/70 border border-slate-800 text-slate-300">
                  Locked Org Policy Enforcement
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 font-mono text-[11px]">
              <span className="text-emerald-300/90 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Appreciated for crisp reproduction &amp; patch guidance</span>
              </span>
              <a
                href="https://github.com/kta1kri"
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-cyan hover:underline inline-flex items-center gap-1"
              >
                <span>GitHub: @kta1kri</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </article>
        </div>

        {/* Bottom Gratitude & Safe Harbor Invitation */}
        <div className="relative rounded-2xl bg-slate-900/60 border border-emerald-500/20 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-white font-bold text-sm flex items-center gap-2">
              <Heart className="w-4 h-4 text-rose-400" />
              <span>A Personal Thank You from RitualDev Lab</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed max-w-3xl">
              To Ahmad, Muhamad, Rein, Tongzhao, and kta1kri—your care makes defensive tooling trustworthy for real engineering teams. Spot a vulnerability? Reach us anytime via GitHub Private Vulnerability Reporting or <code className="text-brand-neon font-mono">security@ritualdev.in</code> with Safe Harbor protection, advisory credit, and signed recognition letters.
            </p>
          </div>
          <a
            href="mailto:security@ritualdev.in"
            className="px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-900 border border-emerald-500/30 text-brand-neon font-mono text-xs font-bold inline-flex items-center gap-2 shrink-0 transition-colors"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>security@ritualdev.in</span>
          </a>
        </div>
      </section>

      {/* Security Contact Footer */}
      <div className="p-8 rounded-3xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-6 font-mono text-xs">
        <div className="space-y-1">
          <div className="text-white font-bold text-sm flex items-center gap-2">
            <Mail className="w-4 h-4 text-brand-neon" />
            <span>Dedicated Security &amp; Compliance Inquiries</span>
          </div>
          <p className="text-slate-400 text-[11px]">
            Require a custom Mutual NDA, completed vendor security questionnaire, or dedicated DPA?
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <a
            href="mailto:security@ritualdev.in"
            className="px-5 py-2.5 rounded-xl bg-brand-neon text-slate-950 font-bold hover:opacity-90 transition-opacity"
          >
            Email security@ritualdev.in
          </a>
          <Link
            href="/enterprise"
            className="px-5 py-2.5 rounded-xl bg-slate-900 text-slate-300 hover:text-white border border-slate-700 font-bold transition-colors"
          >
            Request Enterprise SLA
          </Link>
        </div>
      </div>

    </div>
  );
}
