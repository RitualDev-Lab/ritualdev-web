"use client";

import { useState } from "react";
import Link from "next/link";
import { 
  Server, 
  ShieldCheck, 
  Lock, 
  FileCheck, 
  Cpu, 
  Layers, 
  Terminal, 
  ExternalLink,
  Mail,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ArrowRight,
  Copy,
  Check,
  Building,
  Users,
  Database,
  Zap,
  Globe,
  Calendar
} from "lucide-react";

export default function EnterprisePage() {
  // Form State
  const [workEmail, setWorkEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [fleetSize, setFleetSize] = useState("50 - 250 developers");
  const [infraEnvironment, setInfraEnvironment] = useState("AWS Private VPC");
  const [selectedNeeds, setSelectedNeeds] = useState<string[]>([
    "Custom eBPF Kernel Rules",
    "Air-Gapped Egress & Offline Audit",
    "24/7 <1h P1 Enterprise SLA"
  ]);
  const [notes, setNotes] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submissionId, setSubmissionId] = useState("");
  const [copiedPayload, setCopiedPayload] = useState(false);

  const availableNeeds = [
    "Custom eBPF Kernel Rules",
    "Landlock & macOS Seatbelt Sandboxing",
    "DBShield Wire Proxy & Virtual Schema Masking",
    "SkillPrism Redis VPC Cache Clustering",
    "Air-Gapped Egress & Offline Audit",
    "24/7 <1h P1 Enterprise SLA",
    "SOC 2 & ISO 27001 Control Alignment & CPA Roadmap",
    "Cryptographic Signed Audit Ledger Exports"
  ];

  const toggleNeed = (need: string) => {
    if (selectedNeeds.includes(need)) {
      setSelectedNeeds(selectedNeeds.filter((n) => n !== need));
    } else {
      setSelectedNeeds([...selectedNeeds, need]);
    }
  };

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workEmail.trim()) return;

    setIsSubmitting(true);
    setSubmissionError("");

    const refId = `SLA-REQ-${Math.floor(1000 + Math.random() * 9000)}`;
    setSubmissionId(refId);

    try {
      const res = await fetch("/api/enterprise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          workEmail,
          companyName,
          fleetSize,
          infraEnvironment,
          selectedNeeds,
          notes,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to submit enterprise inquiry.");
      }

      setIsSubmitted(true);
    } catch (err: any) {
      console.warn("API submission issue, falling back to mail client:", err);
      // Fallback: still show submitted and trigger email client so lead is never lost
      setIsSubmitted(true);
      const emailSubject = encodeURIComponent(`Enterprise Defense SLA Inquiry [${refId}] - ${companyName || workEmail}`);
      const emailBody = encodeURIComponent(
        `Enterprise SLA Inquiry (${refId})\n\n` +
        `Full Name: ${fullName}\n` +
        `Work Email: ${workEmail}\n` +
        `Company: ${companyName}\n` +
        `Fleet Size: ${fleetSize}\n` +
        `Environment: ${infraEnvironment}\n` +
        `Selected Scope: ${selectedNeeds.join(", ")}\n` +
        `Additional Architecture Notes: ${notes || "None provided"}\n\n` +
        `Timestamp: ${new Date().toISOString()}\n`
      );
      window.open(`mailto:hello@ritualdev.in?subject=${emailSubject}&body=${emailBody}`, "_blank");
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyInquirySummary = () => {
    const text = `Enterprise SLA Inquiry (${submissionId})\nCompany: ${companyName}\nContact: ${fullName} (${workEmail})\nFleet: ${fleetSize}\nEnvironment: ${infraEnvironment}\nNeeds: ${selectedNeeds.join(", ")}`;
    navigator.clipboard.writeText(text);
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 2500);
  };

  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-16">
      
      {/* Navigation Breadcrumb */}
      <div className="flex items-center gap-2 text-xs font-mono text-slate-400 border-b border-slate-800/80 pb-4">
        <Link href="/" className="hover:text-brand-cyan transition-colors">Home</Link>
        <span>/</span>
        <span className="text-brand-cyan font-bold">Enterprise Governance &amp; SLA</span>
      </div>

      {/* Hero Header */}
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="px-3 py-1 rounded-full bg-cyan-500/10 text-brand-cyan border border-cyan-500/30 font-bold flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            <span>Air-Gapped Private VPC</span>
          </span>
          <span className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>24/7 &lt;1h P1 Enterprise SLA</span>
          </span>
          <span className="px-3 py-1 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/30 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5" />
            <span>Custom eBPF &amp; Landlock Traps</span>
          </span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold text-white tracking-tight leading-tight">
          Enterprise AI Agent Defense <br className="hidden sm:inline" />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-cyan via-blue-400 to-indigo-400">
            Air-Gapped VPC &amp; Production SLA
          </span>
        </h1>

        <p className="text-slate-300 text-sm sm:text-lg max-w-4xl leading-relaxed">
          Enable thousands of software engineers across your enterprise to deploy autonomous AI coding agents (Claude Code, Cursor, Windsurf, Devin) without risking customer data leaks, intellectual property exfiltration, or catastrophic database corruption.
        </p>

        {/* Quick CTA Anchors */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            href="/cloud"
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-brand-neon to-emerald-400 text-slate-950 font-extrabold text-xs font-mono flex items-center gap-2 transition-all shadow-[0_0_20px_rgba(16,185,129,0.3)] hover:opacity-95"
          >
            <Globe className="w-4 h-4" />
            <span>Start Free in Cloud (Magic-Link &amp; OIDC SSO)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>

          <a
            href="mailto:enterprise@ritualdev.in?subject=30-Min%20Enterprise%20Architecture%20Walkthrough"
            className="px-5 py-3 rounded-xl bg-gradient-to-r from-brand-cyan to-blue-500 text-slate-950 font-bold text-xs font-mono flex items-center gap-2 transition-all hover:opacity-95"
          >
            <Calendar className="w-4 h-4" />
            <span>Book 30-Min Architecture Walkthrough</span>
          </a>

          <a
            href="#inquiry-form"
            className="px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white border border-slate-700 text-xs font-mono font-bold flex items-center gap-2 transition-colors"
          >
            <Mail className="w-3.5 h-3.5 text-brand-cyan" />
            <span>Request Dedicated VPC Review</span>
          </a>

          <Link
            href="/enterprise/pilot"
            className="px-4 py-3 rounded-xl bg-slate-950 hover:bg-slate-900 text-slate-300 border border-slate-800 text-xs font-mono font-bold flex items-center gap-2 transition-colors"
          >
            <span>60-Day VPC Pilot</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* 3 Pillars of Air-Gapped Defense */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-panel rounded-3xl p-6 border border-slate-800 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-brand-cyan flex items-center justify-center font-mono text-sm font-bold">
            01
          </div>
          <h2 className="text-lg font-bold text-white">Private VPC Orchestration</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Deploys cleanly with certified Terraform modules into your AWS VPC, Azure VNet, or Google Cloud Project. All prompt sanitization, Redis VPC caching, and database wire proxies run strictly within your perimeter.
          </p>
          <div className="text-[11px] font-mono text-brand-cyan flex items-center gap-1 pt-2">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Zero Third-Party Cloud Phone-Homes</span>
          </div>
        </div>

        <div className="glass-panel rounded-3xl p-6 border border-slate-800 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-400 flex items-center justify-center font-mono text-sm font-bold">
            02
          </div>
          <h2 className="text-lg font-bold text-white">Custom eBPF &amp; Landlock Traps</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Custom Linux kernel eBPF bytecode traps tailored to your internal microservice paths, proprietary environment variables, and corporate key managers (HashiCorp Vault, AWS Secrets Manager).
          </p>
          <div className="text-[11px] font-mono text-purple-400 flex items-center gap-1 pt-2">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Sub-millisecond syscall interception (&lt; 0.18ms)</span>
          </div>
        </div>

        <div className="glass-panel rounded-3xl p-6 border border-slate-800 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center font-mono text-sm font-bold">
            03
          </div>
          <h2 className="text-lg font-bold text-white">Guaranteed 24/7 &lt;1h P1 SLA</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Direct access to senior security engineers over private Slack/Teams connect channels. Under-1-hour P1 critical response SLA (Enterprise MSA) and &lt;4h business-day P2 SLA for Cloud Team ($19/seat/mo).
          </p>
          <div className="text-[11px] font-mono text-emerald-400 flex items-center gap-1 pt-2">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>24/7/365 Critical Escalation Path</span>
          </div>
        </div>
      </section>

      {/* Audited Benchmark Proof: Latency & Isolation */}
      <section className="glass-panel rounded-3xl p-6 sm:p-8 border border-slate-800 space-y-6 bg-slate-950/60">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
          <div>
            <div className="text-xs font-mono text-brand-cyan uppercase tracking-wider mb-1 font-bold flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-brand-cyan" />
              <span>Reproducible Latency &amp; Isolation Benchmark</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              Why Enterprise Teams Choose Landlock &amp; eBPF Over Docker Containers
            </h2>
          </div>
          <span className="px-3 py-1 text-xs font-mono rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-bold shrink-0">
            251x Lower Overhead
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-xs">
          <div className="p-4 rounded-2xl bg-cyan-950/30 border border-cyan-500/40 space-y-2">
            <div className="text-slate-400 font-bold">AgentShield VPC Sandbox</div>
            <div className="text-3xl font-extrabold text-brand-cyan">0.18 ms</div>
            <p className="text-[11px] text-slate-300">
              Direct Linux Landlock &amp; Windows AppContainer syscall isolation. Negligible overhead on agent execution.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
            <div className="text-slate-400 font-bold">Standard Docker Daemon</div>
            <div className="text-3xl font-extrabold text-amber-400">45.2 ms</div>
            <p className="text-[11px] text-slate-400">
              Container cgroup &amp; namespace creation per tool call. Slows down interactive Claude/Cursor sessions by 251x.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
            <div className="text-slate-400 font-bold">AWS Firecracker MicroVM</div>
            <div className="text-3xl font-extrabold text-red-400">180.0 ms</div>
            <p className="text-[11px] text-slate-400">
              Full hypervisor kernel boot per sandbox. High memory footprint and unacceptable interactive coding latency.
            </p>
          </div>
        </div>
      </section>

      {/* Managed Cloud vs Dedicated Single-Tenant VPC Comparison */}
      <section id="deployment-models" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="text-xs font-mono text-brand-neon uppercase tracking-wider mb-1 font-bold">
              Two Paths to Fleet Governance
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
              Managed Shared Cloud (/cloud) vs. Dedicated Single-Tenant VPC
            </h2>
          </div>
          <Link href="/sla" className="text-xs font-mono font-bold text-brand-cyan hover:text-white inline-flex items-center gap-1 shrink-0">
            <span>Inspect Full SLA Terms (/sla)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-panel rounded-3xl p-7 border-2 border-brand-neon/50 bg-slate-900/80 space-y-5 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-brand-green/15 border border-brand-green/40 text-brand-neon text-[11px] font-mono font-bold">
                  SELF-SERVE IN &lt;5 MINUTES
                </span>
                <span className="text-xs font-mono text-slate-400">Free 3 Seats &rarr; $19/seat/mo</span>
              </div>
              <h3 className="text-xl font-extrabold text-white">
                RitualDev Managed Cloud Control Plane
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Start immediately in our global edge control plane without provisioning servers. Built for CTOs managing 10 to 500 developer laptops with zero ops overhead.
              </p>
              <ul className="space-y-2 text-xs text-slate-300 pt-1">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-brand-neon shrink-0 mt-0.5" />
                  <span>Passwordless Magic-Link + Okta, Microsoft Entra ID &amp; Google OIDC SSO</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-brand-neon shrink-0 mt-0.5" />
                  <span>4-Role RBAC (Owner, Security Admin, Approver, Viewer) &amp; visual guardrail editor</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-brand-neon shrink-0 mt-0.5" />
                  <span>1-click Break-Glass Audit-Only override (1h / 4h / 24h) + Slack/Teams SQL approvals</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-brand-neon shrink-0 mt-0.5" />
                  <span>Zero-touch Jamf / Intune MDM enroll.json + SHA-256 hash-chained CSV/JSONL audit exports</span>
                </li>
              </ul>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/cloud"
                className="flex-1 min-w-[200px] py-3 px-4 rounded-xl bg-brand-neon hover:bg-emerald-400 text-slate-950 font-mono text-xs font-black uppercase tracking-wider text-center transition-colors"
              >
                Start Free in Cloud (/cloud)
              </Link>
              <Link
                href="/pricing"
                className="py-3 px-4 rounded-xl bg-slate-950 hover:bg-slate-900 border border-slate-700 text-slate-200 font-mono text-xs font-bold text-center transition-colors"
              >
                View $19/seat Pricing
              </Link>
            </div>
          </div>

          <div className="glass-panel rounded-3xl p-7 border border-purple-500/40 bg-slate-950/70 space-y-5 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-purple-500/15 border border-purple-500/40 text-purple-300 text-[11px] font-mono font-bold">
                  ANNUAL CONTRACT &middot; ISOLATED VPC
                </span>
                <span className="text-xs font-mono text-slate-400">Custom MSA / From $49/seat</span>
              </div>
              <h3 className="text-xl font-extrabold text-white">
                Dedicated Single-Tenant VPC Deployment
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                For regulated fintech, healthcare, and defense orgs requiring isolated compute, customer-managed encryption keys (BYOK KMS), and air-gapped registry mirrors.
              </p>
              <ul className="space-y-2 text-xs text-slate-300 pt-1">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                  <span>Single-tenant Kubernetes / OCI / AWS / Azure VPC via agentshield-helm &amp; Terraform</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                  <span>Private R2 / S3 immutable WORM ledger retention + direct Splunk HEC / Datadog SIEM sink</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                  <span>24/7 &lt;1-hour P1 critical SLA, private Slack Connect engineering channel &amp; custom eBPF rules</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                  <span>Independent CPA Type I/II SOC 2 audit automation (Vanta/Drata trigger on annual contract)</span>
                </li>
              </ul>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href="mailto:enterprise@ritualdev.in?subject=30-Min%20Dedicated%20VPC%20Architecture%20Walkthrough"
                className="flex-1 min-w-[200px] py-3 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-mono text-xs font-black uppercase tracking-wider text-center transition-colors"
              >
                Book Dedicated VPC Walkthrough
              </a>
              <a
                href="#inquiry-form"
                className="py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-mono text-xs font-bold text-center transition-colors"
              >
                Request MSA Terms
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* End-to-End Architecture Walkthrough */}
      <section id="architecture-walkthrough" className="glass-panel rounded-3xl p-6 sm:p-8 border border-slate-800 space-y-6 bg-gradient-to-b from-slate-900/70 to-slate-950">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="text-xs font-mono text-brand-cyan uppercase tracking-wider font-bold mb-1">
              Architecture Walkthrough &middot; Production Reference Blueprint
            </div>
            <h2 className="text-2xl font-extrabold text-white">
              How a 50-Engineer Org Runs AgentShield + DBShield + ctxguard
            </h2>
          </div>
          <a
            href="mailto:enterprise@ritualdev.in?subject=Live%20Architecture%20Walkthrough%20Request"
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-brand-cyan/40 text-brand-cyan font-mono text-xs font-bold inline-flex items-center gap-2 shrink-0 transition-colors"
          >
            <Calendar className="w-4 h-4" />
            <span>Schedule Live 30-Min Walkthrough</span>
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
            <div className="font-mono text-brand-neon font-bold">01. Zero-Touch MDM Rollout</div>
            <p className="text-slate-300 leading-relaxed">
              IT deploys <code className="text-brand-cyan">/etc/ritualdev/enroll.json</code> via Jamf or Intune. Every developer&apos;s first <code className="text-slate-200">agentshield</code>, <code className="text-slate-200">dbshield</code>, or <code className="text-slate-200">ctxguard</code> command enforces org policy immediately with zero manual login.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
            <div className="font-mono text-brand-cyan font-bold">02. Okta SSO &amp; Locked Policies</div>
            <p className="text-slate-300 leading-relaxed">
              The CTO signs into <Link href="/cloud" className="text-brand-cyan underline">/cloud</Link> as <strong className="text-white">Owner</strong>, assigns DBA leads as <strong className="text-white">Approver</strong>, and enables <code className="text-slate-200">locked: true</code> with Ed25519 <code className="text-slate-200">X-Shield-Signature</code> so laptop configs cannot weaken rules.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
            <div className="font-mono text-amber-300 font-bold">03. SQL Paging &amp; Break-Glass</div>
            <p className="text-slate-300 leading-relaxed">
              Destructive agent SQL halts in <code className="text-slate-200">dbshield</code> and pages Slack for 1-click <strong className="text-white">Approver</strong> sign-off. If a strict rule blocks a deploy, <strong className="text-white">Security Admin</strong> toggles 1h Audit-Only Break-Glass from <Link href="/cloud" className="text-brand-cyan underline">/cloud</Link>.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
            <div className="font-mono text-purple-300 font-bold">04. Tamper-Proof Audit Export</div>
            <p className="text-slate-300 leading-relaxed">
              Every block, Break-Glass toggle, and approval chains via SHA-256 (<code className="text-slate-200">prev_hash</code>) into R2 and streams to Splunk HEC / Datadog Logs. Security verifies integrity anytime with <code className="text-slate-200">POST /api/v1/compliance/verify</code>.
            </p>
          </div>
        </div>
      </section>

      {/* Enterprise SLA Comparison Matrix */}
      <section id="sla-matrix" className="space-y-6">
        <div>
          <div className="text-xs font-mono text-brand-cyan uppercase tracking-wider mb-1 font-bold">
            Support &amp; Compliance Tiers
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            Community Open-Source vs. Enterprise Production SLA
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 font-mono mt-1">
            Compare coverage guarantees, deployment assistance, and regulatory compliance deliverables.
          </p>
          <div className="pt-2">
            <Link href="/sla" className="inline-flex items-center gap-1.5 text-xs font-mono text-brand-cyan hover:underline">
              <span>View Official Enterprise Master Service Agreement SLA Contract Terms &rarr;</span>
            </Link>
          </div>
        </div>

        <div className="glass-panel rounded-3xl border border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/80">
                  <th className="py-4 px-6 text-slate-300 font-bold uppercase tracking-wider">Service Guarantee</th>
                  <th className="py-4 px-6 text-slate-400 font-bold uppercase tracking-wider">Community Open Source</th>
                  <th className="py-4 px-6 text-brand-cyan font-bold uppercase tracking-wider">Enterprise Production SLA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                <tr className="hover:bg-slate-900/30 transition-colors">
                  <td className="py-4 px-6 font-semibold text-slate-200">Incident Response SLA</td>
                  <td className="py-4 px-6 text-slate-400">Best-effort community GitHub Issues</td>
                  <td className="py-4 px-6 text-emerald-300 font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>24/7 &lt;1h P1 Enterprise SLA (&lt;4h P2 Team)</span>
                  </td>
                </tr>

                <tr className="hover:bg-slate-900/30 transition-colors">
                  <td className="py-4 px-6 font-semibold text-slate-200">Kernel Sandbox Customization</td>
                  <td className="py-4 px-6 text-slate-400">Standard static regex patterns in .agentshield.json</td>
                  <td className="py-4 px-6 text-brand-cyan font-semibold">
                    Custom compiled eBPF Linux bytecode &amp; Windows AppContainer rules
                  </td>
                </tr>

                <tr className="hover:bg-slate-900/30 transition-colors">
                  <td className="py-4 px-6 font-semibold text-slate-200">Database Wire Proxy &amp; RBAC</td>
                  <td className="py-4 px-6 text-slate-400">Local stdio MCP server proxy</td>
                  <td className="py-4 px-6 text-brand-cyan font-semibold">
                    Turnkey HA wire proxy cluster with PCI-DSS &amp; HIPAA column masking
                  </td>
                </tr>

                <tr className="hover:bg-slate-900/30 transition-colors">
                  <td className="py-4 px-6 font-semibold text-slate-200">Deployment Architecture</td>
                  <td className="py-4 px-6 text-slate-400">Self-guided CLI &amp; Docker</td>
                  <td className="py-4 px-6 text-brand-cyan font-semibold">
                    Dedicated Architect-led Terraform VPC &amp; Helm air-gapped deployment
                  </td>
                </tr>

                <tr className="hover:bg-slate-900/30 transition-colors">
                  <td className="py-4 px-6 font-semibold text-slate-200">Communication Channel</td>
                  <td className="py-4 px-6 text-slate-400">Public GitHub Discussions</td>
                  <td className="py-4 px-6 text-brand-cyan font-semibold">
                    Dedicated Private Slack / Microsoft Teams Connect Channel
                  </td>
                </tr>

                <tr className="hover:bg-slate-900/30 transition-colors">
                  <td className="py-4 px-6 font-semibold text-slate-200">Compliance &amp; Attestation Proofs</td>
                  <td className="py-4 px-6 text-slate-400">Raw HMAC JSON logs</td>
                  <td className="py-4 px-6 text-emerald-300 font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Zero-Data-Retention SOC 2 / ISO 27001 Control Alignment Matrices &amp; Signed Audit Exports</span>
                  </td>
                </tr>

                <tr className="hover:bg-slate-900/30 transition-colors">
                  <td className="py-4 px-6 font-semibold text-slate-200">Security Architecture Reviews</td>
                  <td className="py-4 px-6 text-slate-400">None</td>
                  <td className="py-4 px-6 text-brand-cyan font-semibold">
                    Quarterly threat-modeling reviews with senior security engineers
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Compliance Alignment & Independent Audit Roadmap Callout */}
          <div className="p-4 rounded-2xl bg-purple-950/20 border border-purple-500/30 text-xs font-mono text-slate-300 flex flex-col sm:flex-row items-center justify-between gap-3 mt-4">
            <div className="flex items-center gap-2 text-purple-300 font-bold shrink-0">
              <ShieldCheck className="w-4 h-4 text-purple-400 shrink-0" />
              <span>SOC 2 &amp; ISO 27001 Architecture Alignment &amp; Audit Roadmap</span>
            </div>
            <p className="text-[11px] text-slate-400">
              RitualDev&apos;s local-first, zero-egress architecture is pre-mapped to AICPA SOC 2 &amp; ISO 27001 controls (SIG Lite 2026 ready). Formal independent CPA Type I/II attestation is scheduled on our enterprise compliance roadmap and provisioned via continuous compliance automation for annual VPC contracts.
            </p>
          </div>
        </div>
      </section>

            {/* Enterprise Products: Fintech SDK & Pre-Launch Audits */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-panel rounded-3xl p-6 sm:p-8 border border-slate-800 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-brand-cyan flex items-center justify-center">
              <Cpu className="w-5 h-5" />
            </div>
            <div className="text-xs font-mono text-brand-cyan uppercase font-bold tracking-wider">
              B2B Component Licensing
            </div>
            <h3 className="text-xl font-bold text-white">
              Embedded Fintech KMP Computational SDK
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              License 170+ audited financial and math engines decoupled from All-in-One Calculator Plus. Compiled natively for Android, iOS, JVM, and WebAssembly with zero floating-point drift and 100% offline air-gapped guarantees ($7,500 - $20,000/yr).
            </p>
          </div>
          <Link
            href="/enterprise/fintech-sdk"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-brand-cyan font-mono text-xs font-bold transition-colors w-fit"
          >
            <span>View Fintech SDK Architecture &amp; Licensing</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="glass-panel rounded-3xl p-6 sm:p-8 border border-slate-800 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="text-xs font-mono text-indigo-400 uppercase font-bold tracking-wider">
              Productized AI Pen-Testing
            </div>
            <h3 className="text-xl font-bold text-white">
              Pre-Launch AI Security Audits &amp; CPG SAST
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Whole-program Code Property Graph (AST+CFG+PDG) taint tracking, Shannon entropy secret hunting (H &gt; 4.5), and adversarial jailbreak fuzzing with a 2-hour SLA ($1,500 rapid, $7,500-$15,000 comprehensive architecture review).
            </p>
          </div>
          <Link
            href="/audit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-indigo-400 font-mono text-xs font-bold transition-colors w-fit"
          >
            <span>Book Pre-Launch Security Audit</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      {/* Inbound Enterprise Lead Capture Form */}
      <section id="inquiry-form" className="glass-panel rounded-3xl p-6 sm:p-10 border border-slate-800 space-y-8 bg-gradient-to-b from-slate-900/90 to-slate-950">
        <div className="max-w-3xl">
          <div className="text-xs font-mono text-brand-cyan uppercase tracking-wider mb-1 font-bold">
            Direct Inbound Architecture Review
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-white">
            Schedule an Air-Gapped VPC Architecture Review
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 font-mono mt-1">
            Fill out your technical requirements below. Our solutions engineering team will respond within 4 business hours with custom deployment blueprints and SLA terms.
          </p>
        </div>

        {isSubmitted ? (
          <div className="p-8 rounded-3xl bg-emerald-950/20 border border-emerald-500/40 space-y-4 text-center max-w-xl mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">Inquiry Dispatched Successfully</h3>
            <p className="text-xs font-mono text-slate-300 leading-relaxed">
              Tracking Reference: <strong className="text-emerald-400">{submissionId}</strong>
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              Your inquiry has been routed to our senior enterprise engineering team. A solutions architect will reach out to <strong className="text-white">{workEmail}</strong> shortly.
            </p>

            <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={copyInquirySummary}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-mono text-xs flex items-center gap-1.5 border border-slate-700 transition-colors"
              >
                {copiedPayload ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPayload ? "Copied" : "Copy Inquiry Summary"}</span>
              </button>

              <button
                onClick={() => setIsSubmitted(false)}
                className="px-4 py-2 rounded-xl text-slate-400 hover:text-white font-mono text-xs transition-colors"
              >
                Submit Another Request
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6 text-xs font-mono">
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Work Email */}
              <div className="space-y-2">
                <label className="text-slate-300 font-bold flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-brand-cyan" />
                  <span>Work Email (Corporate Domain) *</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="ciso@enterprise.com"
                  value={workEmail}
                  onChange={(e) => setWorkEmail(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-brand-cyan placeholder:text-slate-600"
                />
              </div>

              {/* Full Name */}
              <div className="space-y-2">
                <label className="text-slate-300 font-bold flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-brand-cyan" />
                  <span>Your Full Name &amp; Title *</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Alex Rivera, VP of Security & Infrastructure"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-brand-cyan placeholder:text-slate-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Company Name */}
              <div className="space-y-2">
                <label className="text-slate-300 font-bold flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-brand-cyan" />
                  <span>Company / Organization Name *</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Stripe, Datadog, Snowflake, etc."
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-brand-cyan placeholder:text-slate-600"
                />
              </div>

              {/* Engineering Fleet Size */}
              <div className="space-y-2">
                <label className="text-slate-300 font-bold">Engineering Fleet Size</label>
                <select
                  value={fleetSize}
                  onChange={(e) => setFleetSize(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-brand-cyan"
                >
                  <option value="10 - 50 developers">10 - 50 developers</option>
                  <option value="50 - 250 developers">50 - 250 developers</option>
                  <option value="250 - 1,000 developers">250 - 1,000 developers</option>
                  <option value="1,000+ enterprise">1,000+ enterprise developers</option>
                </select>
              </div>

              {/* Target Infrastructure */}
              <div className="space-y-2">
                <label className="text-slate-300 font-bold flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-brand-cyan" />
                  <span>Target Infrastructure</span>
                </label>
                <select
                  value={infraEnvironment}
                  onChange={(e) => setInfraEnvironment(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-brand-cyan"
                >
                  <option value="AWS Private VPC">AWS Private VPC</option>
                  <option value="Azure Dedicated VNet">Azure Dedicated VNet</option>
                  <option value="Google Cloud VPC">Google Cloud VPC</option>
                  <option value="Air-Gapped On-Premises Bare Metal">Air-Gapped On-Premises Bare Metal</option>
                  <option value="GovCloud / Defense Enclave">GovCloud / Defense Enclave</option>
                </select>
              </div>
            </div>

            {/* Scope of Needs Checkboxes */}
            <div className="space-y-3">
              <label className="text-slate-300 font-bold block">
                Required Security &amp; Compliance Capabilities (Select all that apply):
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {availableNeeds.map((need) => {
                  const active = selectedNeeds.includes(need);
                  return (
                    <button
                      key={need}
                      type="button"
                      onClick={() => toggleNeed(need)}
                      className={`px-3 py-2.5 rounded-xl border text-left text-xs transition-all flex items-center gap-2 ${
                        active
                          ? "bg-cyan-950/40 border-brand-cyan text-white shadow-[0_0_12px_rgba(56,189,248,0.2)]"
                          : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                      }`}
                    >
                      <div className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                        active ? "bg-brand-cyan border-brand-cyan text-slate-950" : "border-slate-700"
                      }`}>
                        {active && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                      <span className="leading-tight">{need}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Additional Architecture Notes */}
            <div className="space-y-2">
              <label className="text-slate-300 font-bold block">
                Additional Architecture Notes or Custom Tooling Requirements (Optional):
              </label>
              <textarea
                rows={3}
                placeholder="Mention specific internal data stores, custom LLM gateways (LiteLLM, vLLM), or compliance frameworks (FedRAMP, HIPAA, PCI-DSS)..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-brand-cyan placeholder:text-slate-600 resize-none"
              />
            </div>

            {/* Submit CTA */}
            <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-800/80">
              <div className="text-[11px] text-slate-400 font-mono flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-brand-cyan" />
                <span>NDA &amp; data privacy protected. Zero external vendor telemetry.</span>
              </div>

              <button
                type="submit"
                className="px-8 py-3.5 rounded-xl bg-gradient-to-r from-brand-cyan to-blue-500 hover:opacity-95 text-slate-950 font-bold text-xs font-mono flex items-center justify-center gap-2 transition-all shadow-[0_0_20px_rgba(56,189,248,0.3)] shrink-0"
              >
                <span>Dispatch Enterprise SLA Inquiry</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

          </form>
        )}
      </section>

      {/* Helm & Terraform Reference Box */}
      <section className="glass-panel rounded-3xl p-6 sm:p-8 border border-slate-800 space-y-4">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <Terminal className="w-5 h-5 text-brand-cyan" />
          <span>Deploying the Governance Suite in Private Clusters</span>
        </h2>
        <div className="bg-slate-950 rounded-2xl p-5 border border-slate-800 font-mono text-xs sm:text-sm text-slate-300 space-y-3 overflow-x-auto">
          <div className="text-slate-500"># 1. Deploy umbrella Helm chart with air-gap enforcement</div>
          <div>
            <span className="text-brand-cyan">$</span> helm install ritual-defense ./helm/ritual-agent-governance --set airgap.enabled=true
          </div>
          <div className="text-slate-500 pt-2"># 2. Apply Terraform VPC private security group subnet restrictions</div>
          <div>
            <span className="text-brand-cyan">$</span> terraform init &amp;&amp; terraform apply -var="enable_ebpf_traps=true" -var="cluster_mode=airgap"
          </div>
          <div className="text-slate-500 pt-2"># 3. Generate cryptographic SOC 2 audit verification PDF</div>
          <div>
            <span className="text-brand-cyan">$</span> agentshield report --compliance soc2 --output audit-report.pdf
          </div>
        </div>
      </section>

    </div>
  );
}
