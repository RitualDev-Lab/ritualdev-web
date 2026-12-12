import assert from "node:assert/strict";
import { describe, it } from "node:test";
import crypto from "node:crypto";

import {
  createMemoryLicenseStore,
  deliverLicense,
  issueLicenseForPayment,
  mintDbShieldLicenseKey,
  resolveWantsDbShield,
} from "../src/lib/license-registry.js";
import { handlePortalLookup } from "../src/lib/license-portal.js";

// Runtime-generated keypair — no private keys committed to tests.
// Same RitualDev signing key issues both prefixes; DBShield keys carry
// product: "dbshield" so they never cross-validate with AgentShield.
const asKeys = crypto.generateKeyPairSync("ed25519");
const AS_PRIV_PEM = asKeys.privateKey.export({ format: "pem", type: "pkcs8" });
const AS_PUB_DER_B64 = asKeys.publicKey.export({ format: "der", type: "spki" }).toString("base64");

const rootKeys = crypto.generateKeyPairSync("ed25519");
const ROOT_PRIV_PEM = rootKeys.privateKey.export({ format: "pem", type: "pkcs8" });

const TEAM_PRODUCT = "pdt_0NpjONLXnMYR9e2SUlYJt";
const ENTERPRISE_PRODUCT = "pdt_0NpjONNytUpW7gzjoDlYW";

function baseEnv(overrides = {}) {
  return {
    AGENTSHIELD_LICENSE_PRIVATE_KEY: AS_PRIV_PEM,
    RITUAL_LICENSE_PRIVATE_KEY: ROOT_PRIV_PEM,
    ...overrides,
  };
}

/** Verify a DBSHIELD-LIC key against the test public key (Phase 6 format). */
function verifyDbShieldKey(key, pubDerB64 = AS_PUB_DER_B64) {
  const body = key.replace(/^DBSHIELD-LIC-/, "");
  const dot = body.indexOf(".");
  const payloadB64 = body.slice(0, dot);
  const sigB64 = body.slice(dot + 1);
  const claims = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  const pub = crypto.createPublicKey({ key: Buffer.from(pubDerB64, "base64"), format: "der", type: "spki" });
  const ok = crypto.verify(null, Buffer.from(payloadB64, "utf8"), pub, Buffer.from(sigB64, "base64url"));
  return { ok, claims };
}

describe("Phase 6 DBShield license minting (follow-up)", () => {
  it("resolveWantsDbShield: metadata product, tier string, configured product id", () => {
    assert.equal(resolveWantsDbShield({ metadata: { product: "dbshield" } }), true);
    assert.equal(resolveWantsDbShield({ metadata: { product: "db_shield" } }), true);
    assert.equal(resolveWantsDbShield({ tier: "dbshield-enterprise" }), true);
    assert.equal(
      resolveWantsDbShield({
        productId: "pdt_dbshield_test",
        env: { DBSHIELD_PRODUCT_ID: "pdt_dbshield_test" },
      }),
      true,
    );
    // AgentShield-intent purchases: no signal -> false (today's behavior).
    assert.equal(resolveWantsDbShield({ productId: TEAM_PRODUCT }), false);
    assert.equal(resolveWantsDbShield({ metadata: { product: "agentshield" } }), false);
    assert.equal(resolveWantsDbShield({}), false);
  });

  it("mintDbShieldLicenseKey produces a verifiable product-scoped key", () => {
    const key = mintDbShieldLicenseKey(
      {
        licenseId: "lic_test_db",
        plan: "enterprise",
        seats: 0,
        orgId: "acme.example",
        issuedAt: 1700000000000,
        expiresAt: 1893456000000,
      },
      baseEnv(),
    );
    assert.ok(key.startsWith("DBSHIELD-LIC-"));
    const { ok, claims } = verifyDbShieldKey(key);
    assert.equal(ok, true);
    assert.equal(claims.product, "dbshield");
    assert.equal(claims.plan, "enterprise");
    assert.equal(claims.licenseId, "lic_test_db");
  });

  it("DBShield-intent purchase also receives a DBSHIELD-LIC key; AgentShield-intent does not", async () => {
    const store = createMemoryLicenseStore();

    const dbResult = await issueLicenseForPayment({
      env: baseEnv(),
      store,
      customerEmail: "cto@acme.example",
      tier: "enterprise",
      productId: ENTERPRISE_PRODUCT,
      paymentId: "pay_phase6_dbshield_1",
      metadata: { product: "dbshield" },
      delivery: false,
    });
    assert.equal(dbResult.issued, true);
    assert.ok(dbResult.record.agentShieldKey, "AgentShield key still minted");
    assert.ok(dbResult.record.dbshieldKey, "DBShield key minted for DBShield intent");
    const verified = verifyDbShieldKey(dbResult.record.dbshieldKey);
    assert.equal(verified.ok, true);
    assert.equal(verified.claims.product, "dbshield");
    assert.equal(verified.claims.plan, "enterprise");

    const asResult = await issueLicenseForPayment({
      env: baseEnv(),
      store,
      customerEmail: "lead@startup.example",
      tier: "team",
      productId: TEAM_PRODUCT,
      paymentId: "pay_phase6_agentshield_1",
      delivery: false,
    });
    assert.equal(asResult.issued, true);
    assert.ok(asResult.record.agentShieldKey);
    assert.equal(asResult.record.dbshieldKey, null);
  });

  it("portal exposes dbshieldKey for active licenses and hides it when revoked", async () => {
    const store = createMemoryLicenseStore();
    const issued = await issueLicenseForPayment({
      env: baseEnv(),
      store,
      customerEmail: "cto@acme.example",
      tier: "enterprise",
      productId: TEAM_PRODUCT,
      paymentId: "pay_phase6_portal_1",
      metadata: { product: "dbshield" },
      delivery: false,
    });
    assert.equal(issued.issued, true);

    const lookup = await handlePortalLookup({
      env: { LICENSES_KV: store },
      paymentId: "pay_phase6_portal_1",
    });
    assert.equal(lookup.status, 200);
    assert.ok(lookup.body.license.dbshieldKey?.startsWith("DBSHIELD-LIC-"));

    const { revokeLicense } = await import("../src/lib/license-registry.js");
    const revoked = await revokeLicense(
      { LICENSES_KV: store },
      issued.record.licenseId,
      { store },
    );
    assert.equal(revoked.revoked, true);

    const lookup2 = await handlePortalLookup({
      env: { LICENSES_KV: store },
      paymentId: "pay_phase6_portal_1",
    });
    assert.equal(lookup2.status, 200);
    assert.equal(lookup2.body.license.dbshieldKey, null);
    assert.equal(lookup2.body.license.agentShieldKey, null);
  });

  it("delivery email includes the DBShield key and activation commands", async () => {
    const store = createMemoryLicenseStore();
    const issued = await issueLicenseForPayment({
      env: baseEnv(),
      store,
      customerEmail: "cto@acme.example",
      tier: "enterprise",
      productId: TEAM_PRODUCT,
      paymentId: "pay_phase6_email_1",
      metadata: { product: "dbshield" },
      delivery: false,
    });
    assert.equal(issued.issued, true);

    let capturedBody = null;
    const fakeFetch = async (_url, init) => {
      capturedBody = JSON.parse(init.body);
      return { ok: true, status: 200 };
    };
    const delivered = await deliverLicense(
      issued.record,
      { RESEND_API_KEY: "re_test_key_phase6", LICENSE_EMAIL_FROM: "RitualDev Lab <billing@ritualdev.in>" },
      fakeFetch,
    );
    assert.equal(delivered, true);
    assert.ok(capturedBody.text.includes("Your DBShield license key:"));
    assert.ok(capturedBody.text.includes(issued.record.dbshieldKey));
    assert.ok(capturedBody.text.includes("DBSHIELD_LICENSE_KEY"));
    assert.ok(capturedBody.text.includes("dbshield license status"));
  });

  it("missing signing key still records dbshieldError without crashing issuance", async () => {
    const store = createMemoryLicenseStore();
    const result = await issueLicenseForPayment({
      env: {},
      store,
      customerEmail: "cto@acme.example",
      tier: "team",
      productId: TEAM_PRODUCT,
      paymentId: "pay_phase6_nosign_1",
      metadata: { product: "dbshield" },
      delivery: false,
    });
    assert.equal(result.issued, true);
    assert.equal(result.record.dbshieldKey, null);
    assert.match(result.record.dbshieldError ?? "", /not configured/);
  });
});
