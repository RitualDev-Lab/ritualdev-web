# RitualDev Lab — Procurement & Security Review Pack

Everything a security/procurement reviewer needs, in one page. All links on
`ritualdev.in`.

## Products & pricing

| Product | Model | Price |
|---|---|---|
| AgentShield Core CLI (scan/redact/MCP/sandbox) | Apache-2.0, free | $0 |
| AgentShield Team (SIEM forwarding, remote fleet policy) | Per seat / month | $19 |
| AgentShield Enterprise (control plane, SSO/RBAC, Public API) | Per seat / month | $49 |
| Turnkey Team Rollout (org-wide setup + SOC 2-ready evidence) | One-time | $299–$999 |
| Pre-launch Security Audit (Starter / Deep Pro) | One-time service | $199 / $399 |
| 60-Day Private VPC Pilot | Annual contract | $25k–$50k/yr |

_checkout & details: <https://ritualdev.in/pricing/>_

## How purchase works

1. Checkout via **Dodo Payments** (Merchant of Record; PCI-DSS Level 1;
   handles global VAT / Indian GST invoicing).
2. A signed webhook triggers automatic issuance of offline-verifiable
   **Ed25519 license keys** (`ASHIELD-LIC-…`), emailed to the buyer with
   activation instructions.
3. Keys can be re-fetched anytime at <https://ritualdev.in/portal> using
   the payment ID on the Dodo receipt.
4. Subscriptions renew/cancel via Dodo's billing portal; cancellation,
   expiry, or failed payment revokes licenses automatically.

## Security & trust documents

- **Trust Center** (SIG Lite answers, SOC 2/ISO control matrix,
  downloadable evidence packs, instant mutual NDA):
  <https://ritualdev.in/trust>
- **Security whitepaper** (architecture, threat model, SDLC):
  <https://ritualdev.in/whitepaper>
- **Data Processing Agreement** (GDPR Art. 28 / DPDP Act, sub-processors,
  breach notification ≤72h): <https://ritualdev.in/dpa>
- **SLA** (severity matrix, response targets):
  <https://ritualdev.in/sla>
- **Terms of Service** (incl. commercial licensing, refunds):
  <https://ritualdev.in/terms>
- **Privacy**: <https://ritualdev.in/privacy> · DPDP disclosure:
  <https://ritualdev.in/privacy/dpdp>
- **Vulnerability disclosure policy**: `/.well-known/security.txt` (RFC 9116),
  security@ritualdev.in.

## Key facts for reviewers

- **Local-first:** the AgentShield CLI processes code/secrets 100% on the
  customer's machines. No customer code or credentials are transmitted to
  RitualDev. Hosted pieces (billing portal, license registry) handle only
  email/payment/license records.
- **Sub-processors:** Dodo Payments (payments), Cloudflare (hosting/KV),
  Resend (email), GitHub (source/CI). Full table in the DPA.
- **No false certifications:** RitualDev does not claim SOC 2 / ISO 27001
  certification. We provide engineering controls and evidence mapped to
  those frameworks (Trust Center matrix), plus OpenSSF Scorecard and
  CodeQL status on flagship repos.
- **Open core:** the scanner/redactor/sandbox core is Apache-2.0 and
  remains free for solo/internal use; enterprise capabilities require a
  commercial license. Previously contributed Apache-2.0 code is not
  relicensed.
- **Signing-key hygiene:** license signing keys live only in the billing
  service secret store (never in source). A previously committed
  ecosystem root key was removed from source in Dec 2026 and rotated;
  details available on request under NDA.

## Contacts

- Security reviews / DPA countersignature: **security@ritualdev.in**
- Procurement / invoicing: **security@ritualdev.in** (Dodo issues tax invoices)
- Enterprise pilot: <https://ritualdev.in/enterprise/pilot>

Response targets: initial reply within 1 business day; P1 security issues
within 1 hour, 24/7 (see SLA).
