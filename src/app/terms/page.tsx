import Link from "next/link";
import { ArrowLeft, FileText, Mail } from "lucide-react";

export const metadata = {
  title: "Terms of Service — RitualDev",
  description: "Official Terms of Service for RitualDev websites, software, and applications.",
  alternates: {
    canonical: "https://ritualdev.in/terms/",
  }
};

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
      
      {/* Back Link */}
      <div className="mb-8">
        <Link href="/" className="inline-flex items-center gap-2 text-xs font-mono text-slate-400 hover:text-white transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>BACK TO RITUALDEV STUDIO</span>
        </Link>
      </div>

      <div className="border-b border-slate-800 pb-8 mb-8">
        <div className="flex items-center gap-2 text-xs font-mono text-slate-400 uppercase tracking-wider mb-2">
          <span>LEGAL TERMS &middot; LAST REVISED: DECEMBER 12, 2026 (Phase 2/3 licensing)</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
          Terms of Service
        </h1>
        <div className="text-xs font-mono text-slate-400 mt-2">
          RitualDev Studio &middot; ritualdev.in
        </div>
      </div>

      <div className="space-y-8 text-sm text-slate-300 leading-relaxed font-sans">
        
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white">1. Agreement to Terms</h2>
          <p>
            By accessing RitualDev websites, downloading our Android applications from Google Play, or using our open-source software repositories, you agree to be bound by these Terms of Service.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white">2. Permitted Use</h2>
          <p>
            You are granted a non-exclusive license to use our software for personal and business calculation, security inspection, and productivity workflows in accordance with applicable laws.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white">3. Open-Source Software Licensing</h2>
          <p>
            Our open-source projects (AgentShield, DBShield, SkillPrism, DevShelf, WebSecAuditor, MCPBuilderKit) are distributed under their respective permissive open-source licenses (MIT and Apache 2.0). You are free to inspect, modify, and run the software locally in compliance with those license terms.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white">4. Commercial Subscriptions &amp; Instant Digital Product Delivery</h2>
          <p>
            When purchasing a commercial software subscription or audit service (such as AgentShield Pro or WebSecAuditor), digital delivery occurs instantly upon successful payment confirmation:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-slate-400 text-xs font-mono">
            <li>Immediate on-screen dispatch of software license keys, CLI login commands, and desktop application download links via our Pro Delivery Portal (<code className="text-brand-green">/pricing/success</code>).</li>
            <li>Automated dispatch of transaction receipt, license credentials, and tax invoice to your checkout email.</li>
            <li>Access to priority hosted MCP proxies and private security scan endpoints commences immediately upon key activation.</li>
          </ul>
          <p>
            <strong className="text-white">AgentShield Enterprise Edition (open-core model).</strong> The AgentShield core (secret scanning/redaction, MCP proxy, sandbox, CLI) remains free under Apache-2.0. Enterprise capabilities — control plane server, SIEM forwarding, remote fleet policy, SSO/RBAC, and the Public API — require a commercial license issued as an offline-verifiable signed key (<code className="text-brand-green">ASHIELD-LIC-…</code>), generated automatically after payment and verifiable without contacting our servers. License keys are seat-scoped to the plan purchased (Team $19/seat/mo, Enterprise $49/seat/mo) and expire one year after issuance unless renewed. You may re-retrieve and re-deliver your keys at any time from the <Link href="/portal" className="text-brand-green hover:underline">Customer Portal</Link> using the payment ID on your Dodo receipt. You agree not to resell license keys, share them beyond your licensed seats, or defeat the license verification mechanisms.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white">5. Refund &amp; Cancellation Policy</h2>
          <p>
            We stand behind our software and engineering quality. If you are unsatisfied with a recurring AgentShield, DBShield, or SkillPrism subscription:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-slate-400 text-xs">
            <li><strong className="text-white">7-Day Subscription Refund Window:</strong> For recurring SaaS subscriptions (Team Gate, Hosted Approval Relay, or SkillPrism Redis Hub), you may request a 100% refund within 7 days of initial purchase by emailing <a href="mailto:support@ritualdev.in" className="text-brand-green hover:underline">support@ritualdev.in</a> with your order reference. Upon refund issuance — or when Dodo reports cancellation, expiry, or failed payment — associated Ed25519 license keys (AgentShield <code>ASHIELD-LIC-…</code> keys and ecosystem license JWTs) are immediately revoked in our registry and their status is visible in the <Link href="/portal" className="text-brand-green hover:underline">Customer Portal</Link>.</li>
            <li><strong className="text-white">Digital Deliverables &amp; One-Time Packs Carve-Out:</strong> Because one-time downloadable Compliance Packs, Helm/Terraform Enterprise Kits, private source-code bundles, and completed Done-For-You (DFY) Security Audits or 48-hour MCP Server Builds provide immediate irreversible access to intellectual property or completed engineering labor, these items are non-refundable once delivered, downloaded, or accessed via repository/license provisioning, except where required by applicable consumer law or in the event of an unresolvable technical defect.</li>
            <li><strong className="text-white">Self-Service Cancellation:</strong> Recurring subscriptions can be cancelled at any time via the Dodo Payments customer billing portal link included in your confirmation receipt. No further recurring charges will be billed after cancellation.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white">6. Data Protection &amp; DPDP Act 2023 Compliance</h2>
          <p>
            We process personal information in strict accordance with the Digital Personal Data Protection Act, 2023 (India) and applicable global regulations (GDPR, CCPA). For detailed information regarding our Data Fiduciary obligations and your statutory rights under Sections 11–14 of the DPDP Act, review our <Link href="/privacy/dpdp" className="text-brand-neon hover:underline font-bold">DPDP Act Statutory Disclosure</Link>.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white">7. Merchant of Record &amp; Tax Compliance</h2>
          <p>
            Commercial transactions are processed by Dodo Payments as the authorized Merchant of Record. Dodo Payments handles applicable sales tax, value-added tax (VAT), and Indian Goods and Services Tax (GST) computation and invoicing.
          </p>
        </section>

        <section className="space-y-3 p-6 rounded-2xl glass-panel border border-slate-800">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Mail className="w-4 h-4 text-brand-green" />
            <span>8. Contact &amp; Grievance Redressal</span>
          </h2>
          <p className="text-xs text-slate-400">
            For technical support, billing inquiries, or statutory grievances:
          </p>
          <div className="text-xs font-mono text-slate-300 space-y-1">
            <div>Support: <a href="mailto:support@ritualdev.in" className="text-brand-neon hover:underline">support@ritualdev.in</a></div>
            <div>Grievance Officer: <a href="mailto:security@ritualdev.in" className="text-brand-green hover:underline">security@ritualdev.in</a></div>
            <div>Developer Studio: <a href="mailto:developer@ritualdev.in" className="text-brand-cyan hover:underline">developer@ritualdev.in</a></div>
          </div>
        </section>

      </div>

    </div>
  );
}
