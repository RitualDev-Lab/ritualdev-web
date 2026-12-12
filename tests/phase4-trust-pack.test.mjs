import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";

const read = (p) => readFileSync(resolve(p), "utf8");

describe("Phase 4 trust & procurement pack", () => {
  it("ships DPA and whitepaper pages with metadata and key clauses", () => {
    for (const page of ["src/app/dpa/page.tsx", "src/app/whitepaper/page.tsx"]) {
      assert.ok(existsSync(resolve(page)), `${page} exists`);
      const src = read(page);
      assert.match(src, /export const metadata/, `${page} exports metadata`);
      assert.match(src, /ritualdev\.in\/(dpa|whitepaper)\//, `${page} has canonical URL`);
    }
    const dpa = read("src/app/dpa/page.tsx");
    assert.match(dpa, /Art\. 28|GDPR/, "DPA references GDPR Art. 28");
    assert.match(dpa, /72 hours/, "DPA states 72h breach notification");
    assert.match(dpa, /Resend/, "DPA lists Resend as sub-processor");
    assert.match(dpa, /Dodo Payments/, "DPA lists Dodo Payments");
    assert.match(dpa, /does not apply to the local AgentShield CLI|local-first carve-out/i, "DPA has local-first carve-out");
  });

  it("whitepaper documents architecture, licensing, and honest limitations", () => {
    const wp = read("src/app/whitepaper/page.tsx");
    assert.match(wp, /local-first|Zero egress/i, "whitepaper states local-first design");
    assert.match(wp, /ASHIELD-LIC/, "whitepaper documents license key format");
    assert.match(wp, /offline/i, "whitepaper states offline verification");
    assert.match(wp, /Tamper-evident|tamper-evident/i, "whitepaper covers audit ledger");
    assert.match(wp, /SLSA|Sigstore/, "whitepaper addresses supply-chain provenance");
    assert.match(wp, /We do not claim SOC 2/, "whitepaper is honest about certifications");
    assert.match(wp, /residual risk/i, "whitepaper states residual risk");
  });

  it("Trust Center sub-processor table includes Resend and Phase 3 delivery roles", () => {
    const trust = read("src/app/trust/page.tsx");
    assert.match(trust, /Resend/, "trust page lists Resend");
    assert.match(trust, /KV License Registry/, "trust page mentions KV license registry");
  });

  it("PROCUREMENT.md is a complete reviewer hand-off doc", () => {
    const doc = read("PROCUREMENT.md");
    for (const needle of [
      "ritualdev.in/trust",
      "ritualdev.in/dpa",
      "ritualdev.in/whitepaper",
      "ritualdev.in/sla",
      "ritualdev.in/portal",
      "security@ritualdev.in",
      "$19",
      "$49",
    ]) {
      assert.ok(doc.includes(needle), `PROCUREMENT.md mentions ${needle}`);
    }
    assert.match(doc, /does not claim SOC 2/i, "honest about certifications");
    assert.match(doc, /Apache-2\.0/, "states open-core model");
  });

  it("terms page cross-links DPA-adjacent Phase 2/3 licensing clauses", () => {
    const terms = read("src/app/terms/page.tsx");
    assert.match(terms, /ASHIELD-LIC/, "terms mention ASHIELD-LIC keys");
    assert.match(terms, /\/portal/, "terms link the customer portal");
  });
});
