import Link from "next/link";
import { ArrowLeft, Scale, Database, Lock, Globe, Trash2, Mail, FileText, ShieldCheck, AlertTriangle } from "lucide-react";

export const metadata = {
  title: "Data Processing Agreement (DPA) — RitualDev",
  description: "GDPR/DPDP Data Processing Addendum for RitualDev enterprise products: roles, personal data categories, sub-processors, international transfers, retention, and breach notification.",
  alternates: {
    canonical: "https://ritualdev.in/dpa/",
  },
};

const SUBPROCESSORS = [
  {
    name: "Dodo Payments Inc.",
    role: "Merchant of Record & payment processing",
    location: "United States / Global",
    data: "Billing name, email, payment card data (PCI-DSS Level 1), tax identifiers. No source code or agent telemetry.",
  },
  {
    name: "Cloudflare, Inc.",
    role: "Hosting & edge delivery (Pages/Workers), DDoS defense, KV license registry",
    location: "Global edge network",
    data: "Checkout/portal email + license records (email, payment ID, license keys). Standard web-visit IPs. Zero CLI/agent telemetry.",
  },
  {
    name: "Resend, Inc.",
    role: "Transactional email delivery (license keys, receipts)",
    location: "United States",
    data: "Recipient email address and license-key email contents. No source code or agent telemetry.",
  },
  {
    name: "GitHub, Inc.",
    role: "Source hosting, CI, private-repo collaborator invites for gated tiers",
    location: "United States",
    data: "GitHub usernames for invited collaborators; public package download statistics.",
  },
];

export default function DpaPage() {
  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
      <div className="mb-8">
        <Link href="/" className="inline-flex items-center gap-2 text-xs font-mono text-slate-400 hover:text-white transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>BACK TO RITUALDEV STUDIO</span>
        </Link>
      </div>

      <div className="border-b border-slate-800 pb-8 mb-8">
        <div className="flex items-center gap-2 text-xs font-mono text-brand-cyan uppercase tracking-wider mb-2">
          <Scale className="w-4 h-4 text-brand-cyan" />
          <span>DATA PROCESSING ADDENDUM &middot; GDPR ART. 28 / DPDP ACT 2023</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
          Data Processing Agreement
        </h1>
        <p className="text-slate-400 text-sm mt-3 max-w-3xl leading-relaxed">
          This Data Processing Addendum (&ldquo;DPA&rdquo;) forms part of the agreement between RitualDev Lab
          (&ldquo;Processor&rdquo;) and the enterprise customer (&ldquo;Controller&rdquo;) when RitualDev provides
          hosted or cloud-connected services (billing portal, license registry, hosted relays). It does not apply to
          the local AgentShield CLI, which processes all code and secrets on the customer&rsquo;s own machines and
          transmits nothing.
        </p>
        <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-400 mt-4">
          <span className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-800 text-slate-300">
            Effective: December 12, 2026
          </span>
          <span className="px-2.5 py-1 rounded-md bg-emerald-950/60 border border-emerald-800/40 text-emerald-300">
            Status: Executable on request
          </span>
          <span className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-800 text-slate-300">
            Contact: security@ritualdev.in
          </span>
        </div>
      </div>

      <div className="space-y-10 text-sm text-slate-300 leading-relaxed font-sans">
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Database className="w-5 h-5 text-brand-cyan" /> 1. Roles &amp; scope
          </h2>
          <p>
            For personal data processed by RitualDev&rsquo;s hosted services, the Customer is the Controller and
            RitualDev is the Processor. Processing is limited to: (a) account and billing administration, (b) license
            issuance, storage, and delivery, (c) security and fraud prevention, and (d) support communications.
            RitualDev processes personal data only on documented instructions from the Controller (these Terms, the
            order form, and Customer settings), except where required by law, in which case RitualDev will notify
            the Controller unless legally prohibited.
          </p>
          <p>
            <strong className="text-white">Local-first carve-out.</strong> AgentShield, DBShield, and SkillPrism CLIs
            execute entirely on Customer-controlled workstations/CI runners. Customer source code, secrets, prompts,
            and tool outputs are never transmitted to RitualDev in this mode. The only outbound connections are those
            the Customer explicitly configures (e.g. SIEM forwarding to the Customer&rsquo;s own endpoints, or the
            license-status check performed locally against an offline public key).
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-brand-cyan" /> 2. Categories of personal data
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-slate-400">
            <li><strong className="text-white">Identifiers:</strong> full name, work email, organization name/domain, GitHub username (where provided for gated-repo access).</li>
            <li><strong className="text-white">Billing data:</strong> payment ID, plan, seats, transaction amounts/tax records (card data itself is handled solely by Dodo Payments).</li>
            <li><strong className="text-white">License data:</strong> license ID, plan, seat count, issue/expiry timestamps, delivery status.</li>
            <li><strong className="text-white">Technical data:</strong> IP addresses in web/CDN logs, user-agent strings, and security-audit logs of portal/API access.</li>
          </ul>
          <p>
            Categories of data subjects: Customer&rsquo;s authorized users (administrators and licensed developers).
            Special-category data is not intentionally processed; Customers must not submit it through hosted
            services.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Lock className="w-5 h-5 text-brand-cyan" /> 3. Technical &amp; organizational measures
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-slate-400">
            <li><strong className="text-white">Encryption in transit:</strong> TLS 1.2+ (TLS 1.3 where supported) on all hosted endpoints via Cloudflare.</li>
            <li><strong className="text-white">Encryption at rest:</strong> Cloudflare KV and managed storage encrypt data at rest with AES-256.</li>
            <li><strong className="text-white">Signed licenses:</strong> license keys are Ed25519-signed; verification is offline against an embedded public key. Private signing keys live only in the billing service secret store, never in source code.</li>
            <li><strong className="text-white">Webhook integrity:</strong> Dodo webhooks are verified with Standard Webhooks HMAC-SHA256 signatures and timestamp tolerance before any state change.</li>
            <li><strong className="text-white">Access control:</strong> production secrets are restricted to the billing service runtime; administrative access is logged. The customer portal requires knowledge of the payment ID (a high-entropy credential printed only on the Customer&rsquo;s receipt).</li>
            <li><strong className="text-white">Vulnerability management:</strong> continuous SAST (CodeQL) across repositories, dependency auditing, and a public disclosure policy at <code className="text-brand-green">/.well-known/security.txt</code>.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Globe className="w-5 h-5 text-brand-cyan" /> 4. Sub-processors &amp; international transfers
          </h2>
          <p>
            RitualDev engages the sub-processors below. We will give Controllers at least 30 days&rsquo; notice of new
            sub-processors materially affecting hosted processing; Controllers may object within that window, and
            RitualDev will work in good faith to resolve objections or, failing that, either party may terminate the
            affected hosted service.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-[11px]">
                  <th className="py-3 px-4 font-bold">Sub-processor</th>
                  <th className="py-3 px-4 font-bold">Role</th>
                  <th className="py-3 px-4 font-bold">Location</th>
                  <th className="py-3 px-4 font-bold">Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300 text-[11px]">
                {SUBPROCESSORS.map((sp) => (
                  <tr key={sp.name}>
                    <td className="py-3 px-4 font-bold text-white">{sp.name}</td>
                    <td className="py-3 px-4">{sp.role}</td>
                    <td className="py-3 px-4">{sp.location}</td>
                    <td className="py-3 px-4">{sp.data}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Where personal data is transferred internationally, RitualDev relies on the sub-processor&rsquo;s standard
            contractual clauses / UK addendum mechanisms and equivalent safeguards under applicable law (GDPR Chapter V,
            DPDP Act cross-border provisions).
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Trash2 className="w-5 h-5 text-brand-cyan" /> 5. Retention &amp; deletion
          </h2>
          <p>
            License and billing records are retained for the subscription term plus the statutory accounting period
            (generally 8 years for Indian tax records), after which personal data is deleted or anonymized. On
            termination of hosted services, Controllers may request export of license/billing records within 30 days;
            RitualDev will then delete remaining personal data except where retention is legally required.
            Revoked/cancelled license records are kept in revoked state (keys suppressed) to evidence status.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-400" /> 6. Breach notification
          </h2>
          <p>
            RitualDev will notify Controllers without undue delay, and in any event within 72 hours of becoming aware
            of a personal data breach affecting hosted services, with the information available at that time. Notice
            is sent to the security contact in the order form (default: the billing email) and to
            <code className="text-brand-green"> security@ritualdev.in</code> handling. Controllers remain responsible
            for their own regulator/data-subject notifications.
          </p>
        </section>

        <section className="space-y-3 p-6 rounded-2xl border border-slate-800 bg-slate-900/60">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-brand-green" /> 7. Execution &amp; contact
          </h2>
          <p>
            This DPA is incorporated by reference into enterprise orders. For countersignature (your paper, DocuSign,
            or wet-ink), email <a href="mailto:security@ritualdev.in" className="text-brand-green hover:underline">security@ritualdev.in</a> with
            your entity details — we return executed copies within one business day. Related documents:{" "}
            <Link href="/terms" className="text-brand-green hover:underline">Terms of Service</Link>,{" "}
            <Link href="/sla" className="text-brand-green hover:underline">SLA</Link>,{" "}
            <Link href="/trust" className="text-brand-green hover:underline">Trust Center</Link>,{" "}
            <Link href="/whitepaper" className="text-brand-green hover:underline">Security Whitepaper</Link>.
          </p>
          <p className="text-xs text-slate-500 flex items-center gap-2">
            <Mail className="w-3.5 h-3.5" /> RitualDev Lab &middot; security@ritualdev.in &middot; grievance officer services
          </p>
        </section>
      </div>
    </div>
  );
}
