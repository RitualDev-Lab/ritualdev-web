import assert from "node:assert/strict";
import { describe, it } from "node:test";
import crypto from "node:crypto";

import {
  createMemoryLicenseStore,
  deliverLicense,
  getLicenseByPaymentId,
  isLicenseRevoked,
  issueLicenseForPayment,
  mintAgentShieldLicenseKey,
  resolveLicensePlan,
  revokeLicense,
} from "../src/lib/license-registry.js";
import { handlePortalLookup } from "../src/lib/license-portal.js";
import { handleDodoWebhookEvent, verifyDodoWebhookSignature } from "../src/lib/dodo-webhook.js";
import {
  mintLicenseJwt,
  verifyLicenseJwt,
  RITUAL_ROOT_PRIVATE_KEY_PEM,
  RITUAL_ROOT_PUBLIC_KEY_PEM,
} from "../src/lib/license-engine.js";
import { onRequestPost as lookupPost } from "../functions/api/v1/license/lookup.js";

// Runtime-generated keypairs — no private keys committed to tests.
const asKeys = crypto.generateKeyPairSync("ed25519");
const AS_PRIV_PEM = asKeys.privateKey.export({ format: "pem", type: "pkcs8" });
const AS_PUB_DER_B64 = asKeys.publicKey.export({ format: "der", type: "spki" }).toString("base64");

const rootKeys = crypto.generateKeyPairSync("ed25519");
const ROOT_PRIV_PEM = rootKeys.privateKey.export({ format: "pem", type: "pkcs8" });
const ROOT_PUB_PEM = rootKeys.publicKey.export({ format: "pem", type: "spki" });

const TEAM_PRODUCT = "pdt_0NpjONLXnMYR9e2SUlYJt";
const ENTERPRISE_PRODUCT = "pdt_0NpjONNytUpW7gzjoDlYW";
const AUDIT_PRODUCT = "pdt_0NrFWnRHHEI72iaB8AC9r";

function baseEnv(overrides = {}) {
  return {
    AGENTSHIELD_LICENSE_PRIVATE_KEY: AS_PRIV_PEM,
    RITUAL_LICENSE_PRIVATE_KEY: ROOT_PRIV_PEM,
    ...overrides,
  };
}

/** Verify an ASHIELD-LIC key against the test public key (Phase 2 format). */
function verifyAgentShieldKey(key, pubDerB64 = AS_PUB_DER_B64) {
  const body = key.replace(/^ASHIELD-LIC-/, "");
  const dot = body.indexOf(".");
  const payloadB64 = body.slice(0, dot);
  const sigB64 = body.slice(dot + 1);
  const claims = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  const pub = crypto.createPublicKey({ key: Buffer.from(pubDerB64, "base64"), format: "der", type: "spki" });
  const ok = crypto.verify(null, Buffer.from(payloadB64, "utf8"), pub, Buffer.from(sigB64, "base64url"));
  return { ok, claims };
}

describe("Phase 3 license registry — plan resolution", () => {
  it("maps AgentShield Team/Enterprise products to plans", () => {
    assert.deepEqual(resolveLicensePlan({ productId: TEAM_PRODUCT }), { plan: "team", seats: 5 });
    assert.deepEqual(resolveLicensePlan({ productId: ENTERPRISE_PRODUCT }), { plan: "enterprise", seats: 0 });
  });

  it("returns null for service products (audit/turnkey/service-flex)", () => {
    assert.equal(resolveLicensePlan({ productId: AUDIT_PRODUCT }), null);
    assert.equal(resolveLicensePlan({ productId: "pdt_0NpjOJVkkh7Mryrzm6ro9" }), null);
    assert.equal(resolveLicensePlan({ productId: "pdt_0NpjONGugY5QkrFDUaPva" }), null);
  });

  it("falls back to tier strings for unknown products", () => {
    assert.equal(resolveLicensePlan({ tier: "enterprise" }).plan, "enterprise");
    assert.equal(resolveLicensePlan({ tier: "team_monthly" }).plan, "team");
    assert.equal(resolveLicensePlan({ tier: "starter" }), null);
  });
});

describe("Phase 3 license registry — issuance", () => {
  it("mints a verifiable ASHIELD-LIC key + ecosystem JWT and persists records", async () => {
    const store = createMemoryLicenseStore();
    const result = await issueLicenseForPayment({
      env: baseEnv(),
      store,
      customerEmail: "buyer@acme-corp.com",
      productId: TEAM_PRODUCT,
      paymentId: "pay_test_001",
      delivery: false,
    });
    assert.equal(result.issued, true);
    const record = result.record;
    assert.equal(record.plan, "team");
    assert.equal(record.seats, 5);
    assert.equal(record.orgId, "acme-corp.com");
    assert.equal(record.status, "active");
    assert.ok(record.agentShieldKey?.startsWith("ASHIELD-LIC-"));

    const { ok, claims } = verifyAgentShieldKey(record.agentShieldKey);
    assert.equal(ok, true);
    assert.equal(claims.plan, "team");
    assert.equal(claims.licenseId, record.licenseId);
    assert.equal(claims.expiresAt - claims.issuedAt, 365 * 86_400_000);

    // Ecosystem JWT verifies against the runtime root public key
    const jwtCheck = verifyLicenseJwt(record.licenseJwt, { publicKeyPem: ROOT_PUB_PEM });
    assert.equal(jwtCheck.valid, true);
    assert.equal(jwtCheck.payload.tier, "team");

    // Lookup by payment id
    const found = await getLicenseByPaymentId(baseEnv(), "pay_test_001", store);
    assert.equal(found.licenseId, record.licenseId);
  });

  it("enterprise product mints unlimited seats", async () => {
    const store = createMemoryLicenseStore();
    const result = await issueLicenseForPayment({
      env: baseEnv(),
      store,
      customerEmail: "cto@bigco.example",
      productId: ENTERPRISE_PRODUCT,
      paymentId: "pay_ent_001",
      delivery: false,
    });
    assert.equal(result.record.seats, 0);
    const { claims } = verifyAgentShieldKey(result.record.agentShieldKey);
    assert.equal(claims.plan, "enterprise");
    assert.equal(claims.seats, 0);
  });

  it("is idempotent per payment id: second call returns the same license", async () => {
    const store = createMemoryLicenseStore();
    const first = await issueLicenseForPayment({
      env: baseEnv(), store, customerEmail: "a@b.example", productId: TEAM_PRODUCT,
      paymentId: "pay_dup_001", delivery: false,
    });
    const second = await issueLicenseForPayment({
      env: baseEnv(), store, customerEmail: "a@b.example", productId: TEAM_PRODUCT,
      paymentId: "pay_dup_001", delivery: false,
    });
    assert.equal(second.issued, false);
    assert.equal(second.duplicate, true);
    assert.equal(second.record.licenseId, first.record.licenseId);
  });

  it("rejects service products and missing payment ids", async () => {
    const store = createMemoryLicenseStore();
    assert.equal(
      (await issueLicenseForPayment({ env: baseEnv(), store, customerEmail: "a@b.example", productId: AUDIT_PRODUCT, paymentId: "pay_svc", delivery: false })).issued,
      false,
    );
    assert.equal(
      (await issueLicenseForPayment({ env: baseEnv(), store, customerEmail: "a@b.example", productId: TEAM_PRODUCT, paymentId: "", delivery: false })).issued,
      false,
    );
  });

  it("records an error (not a crash) when the AgentShield signing key is absent", async () => {
    const store = createMemoryLicenseStore();
    const result = await issueLicenseForPayment({
      env: { RITUAL_LICENSE_PRIVATE_KEY: ROOT_PRIV_PEM },
      store,
      customerEmail: "a@b.example",
      productId: TEAM_PRODUCT,
      paymentId: "pay_nokey_001",
      delivery: false,
    });
    assert.equal(result.issued, true);
    assert.equal(result.record.agentShieldKey, null);
    assert.match(result.record.agentShieldError, /not configured/);
    // Ecosystem JWT still minted
    assert.ok(result.record.licenseJwt);
  });

  it("mintAgentShieldLicenseKey throws without a configured key", () => {
    assert.throws(() => mintAgentShieldLicenseKey({ plan: "team" }, {}), /not configured/);
  });
});

describe("Phase 3 delivery — email (Resend) + Discord", () => {
  it("posts to Resend with the ASHIELD-LIC key and notifies Discord", async () => {
    const calls = [];
    const fetchImpl = async (url, opts) => {
      calls.push({ url: String(url), opts });
      return { ok: true, status: 200 };
    };
    const record = {
      licenseId: "lic_test",
      plan: "enterprise",
      seats: 0,
      orgId: "acme",
      customerEmail: "buyer@acme.example",
      paymentId: "pay_deliver_001",
      expiresAt: Date.now() + 365 * 86_400_000,
      agentShieldKey: "ASHIELD-LIC-test.test",
      licenseJwt: "jwt.test",
    };
    const delivered = await deliverLicense(record, { RESEND_API_KEY: "re_test", DISCORD_WEBHOOK_URL: "https://discord.example/hook" }, fetchImpl);
    assert.equal(delivered, true);
    assert.equal(calls.length, 2);
    assert.match(calls[0].url, /api\.resend\.com/);
    const emailBody = JSON.parse(calls[0].opts.body);
    assert.match(emailBody.text, /ASHIELD-LIC-test\.test/);
    assert.match(emailBody.text, /ritualdev\.in\/portal/);
    assert.match(calls[1].url, /discord\.example/);
    const discordBody = JSON.parse(calls[1].opts.body);
    assert.match(discordBody.content, /lic_test/);
  });

  it("delivery failure (no Resend key) returns false without throwing", async () => {
    const record = {
      licenseId: "lic_x", plan: "team", seats: 5, orgId: "x",
      customerEmail: "a@b.example", paymentId: "pay_x",
      expiresAt: Date.now() + 1000, agentShieldKey: "ASHIELD-LIC-a.b", licenseJwt: null,
    };
    assert.equal(await deliverLicense(record, {}), false);
  });
});

describe("Phase 3 portal lookup", () => {
  async function seed() {
    const store = createMemoryLicenseStore();
    const env = baseEnv({ LICENSES_KV: store });
    const result = await issueLicenseForPayment({
      env, store, customerEmail: "buyer@acme.example", productId: ENTERPRISE_PRODUCT,
      paymentId: "pay_portal_001", delivery: false,
    });
    return { env, store, record: result.record };
  }

  it("finds a license by payment id and returns keys", async () => {
    const { env } = await seed();
    const res = await handlePortalLookup({ env, paymentId: "pay_portal_001" });
    assert.equal(res.status, 200);
    assert.equal(res.body.found, true);
    assert.equal(res.body.license.plan, "enterprise");
    assert.ok(res.body.license.agentShieldKey.startsWith("ASHIELD-LIC-"));
  });

  it("404s unknown payment ids and 400s missing ones", async () => {
    const { env } = await seed();
    assert.equal((await handlePortalLookup({ env, paymentId: "pay_nope" })).status, 404);
    assert.equal((await handlePortalLookup({ env, paymentId: "" })).status, 400);
  });

  it("403s when a supplied email does not match", async () => {
    const { env } = await seed();
    const res = await handlePortalLookup({ env, paymentId: "pay_portal_001", email: "wrong@example.com" });
    assert.equal(res.status, 403);
  });

  it("revoked licenses hide their keys in the portal", async () => {
    const { env, store, record } = await seed();
    await revokeLicense(env, record.licenseId, { store, reason: "test-revoke" });
    assert.equal(await isLicenseRevoked(env, record.licenseId, store), true);
    const res = await handlePortalLookup({ env, paymentId: "pay_portal_001" });
    assert.equal(res.body.license.status, "revoked");
    assert.equal(res.body.license.agentShieldKey, null);
    assert.equal(res.body.license.licenseJwt, null);
  });

  it("CF function handler returns JSON errors for malformed bodies", async () => {
    const req = new Request("https://ritualdev.in/api/v1/license/lookup", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "not-json",
    });
    const res = await lookupPost({ request: req, env: baseEnv() });
    assert.equal(res.status, 400);
  });
});

describe("Phase 3 webhook integration — Dodo event -> license issuance", () => {
  const WHSEC = Buffer.from("test-webhook-secret-bytes").toString("base64");

  async function signedRequest(eventObj, envOverrides = {}) {
    const rawBody = JSON.stringify(eventObj);
    const ts = String(Math.floor(Date.now() / 1000));
    const id = "msg_test_001";
    const key = await crypto.subtle.importKey("raw", Buffer.from(WHSEC, "base64"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = Buffer.from(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${ts}.${rawBody}`))).toString("base64");
    const headers = new Headers({
      "webhook-id": id,
      "webhook-timestamp": ts,
      "webhook-signature": `v1,${sig}`,
    });
    const env = { DODO_WEBHOOK_SECRET: WHSEC, ...baseEnv(), ...envOverrides };
    return { rawBody, headers, env };
  }

  function paymentEvent(productId, paymentId, extra = {}) {
    return {
      type: "payment.succeeded",
      data: {
        payment_id: paymentId,
        product_id: productId,
        currency: "USD",
        total_amount: 4900,
        customer: { email: "buyer@acme.example", name: "Acme Buyer" },
        metadata: { tier: "enterprise" },
        ...extra,
      },
    };
  }

  it("verifies Standard Webhooks signatures and rejects tampered bodies", async () => {
    const { rawBody, headers, env } = await signedRequest(paymentEvent(ENTERPRISE_PRODUCT, "pay_wh_001"));
    const ok = await verifyDodoWebhookSignature({
      rawBody,
      webhookId: headers.get("webhook-id"),
      webhookTimestamp: headers.get("webhook-timestamp"),
      webhookSignature: headers.get("webhook-signature"),
      secret: env.DODO_WEBHOOK_SECRET,
    });
    assert.equal(ok, true);
    const bad = await verifyDodoWebhookSignature({
      rawBody: rawBody.replace("pay_wh_001", "pay_evil_999"),
      webhookId: headers.get("webhook-id"),
      webhookTimestamp: headers.get("webhook-timestamp"),
      webhookSignature: headers.get("webhook-signature"),
      secret: env.DODO_WEBHOOK_SECRET,
    });
    assert.equal(bad, false);
  });

  it("payment.succeeded for AgentShield Enterprise issues a persisted license", async () => {
    const store = createMemoryLicenseStore();
    const { rawBody, headers } = await signedRequest(paymentEvent(ENTERPRISE_PRODUCT, "pay_wh_002"));
    const env = { DODO_WEBHOOK_SECRET: WHSEC, ...baseEnv(), LICENSES_KV: store };
    const result = await handleDodoWebhookEvent({ rawBody, headers, env });
    assert.equal(result.ok, true);
    assert.match(result.fulfillmentNote, /License lic_/);
    const found = await getLicenseByPaymentId(env, "pay_wh_002", store);
    assert.ok(found);
    assert.equal(found.plan, "enterprise");
    assert.ok(found.agentShieldKey?.startsWith("ASHIELD-LIC-"));
  });

  it("duplicate webhook delivery is idempotent (same license)", async () => {
    const store = createMemoryLicenseStore();
    const env = { DODO_WEBHOOK_SECRET: WHSEC, ...baseEnv(), LICENSES_KV: store };
    const event = paymentEvent(TEAM_PRODUCT, "pay_wh_dup");
    const first = await signedRequest(event);
    const r1 = await handleDodoWebhookEvent({ rawBody: first.rawBody, headers: first.headers, env });
    const second = await signedRequest(event);
    const r2 = await handleDodoWebhookEvent({ rawBody: second.rawBody, headers: second.headers, env });
    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);
    assert.match(r2.fulfillmentNote, /already issued/);
    const found = await getLicenseByPaymentId(env, "pay_wh_dup", store);
    assert.equal(found.plan, "team");
  });

  it("subscription.cancelled revokes the license", async () => {
    const store = createMemoryLicenseStore();
    const env = { DODO_WEBHOOK_SECRET: WHSEC, ...baseEnv(), LICENSES_KV: store };
    const paid = await signedRequest(paymentEvent(TEAM_PRODUCT, "pay_wh_cancel"));
    await handleDodoWebhookEvent({ rawBody: paid.rawBody, headers: paid.headers, env });
    const cancelled = paymentEvent(TEAM_PRODUCT, "pay_wh_cancel", {});
    cancelled.type = "subscription.cancelled";
    const c = await signedRequest(cancelled);
    const result = await handleDodoWebhookEvent({ rawBody: c.rawBody, headers: c.headers, env });
    assert.equal(result.ok, true);
    assert.match(result.fulfillmentNote, /revoked/);
    const found = await getLicenseByPaymentId(env, "pay_wh_cancel", store);
    assert.equal(found.status, "revoked");
  });

  it("audit-service payments do not mint licenses", async () => {
    const store = createMemoryLicenseStore();
    const env = { DODO_WEBHOOK_SECRET: WHSEC, ...baseEnv(), LICENSES_KV: store };
    const { rawBody, headers } = await signedRequest(paymentEvent(AUDIT_PRODUCT, "pay_wh_audit"));
    const result = await handleDodoWebhookEvent({ rawBody, headers, env });
    assert.equal(result.ok, true);
    assert.equal(await getLicenseByPaymentId(env, "pay_wh_audit", store), null);
  });
});

describe("Phase 3 security hardening — no hardcoded signing keys", () => {
  it("root private key export is empty (removed from source)", () => {
    assert.equal(RITUAL_ROOT_PRIVATE_KEY_PEM, "");
  });

  it("mintLicenseJwt fails closed without RITUAL_LICENSE_PRIVATE_KEY", () => {
    assert.throws(
      () => mintLicenseJwt({ customerEmail: "a@b.example", env: {} }),
      /not configured/,
    );
  });

  it("mintLicenseJwt works with an env-supplied key and verifies against its public key", () => {
    const jwt = mintLicenseJwt({
      customerEmail: "a@b.example",
      tier: "team",
      env: { RITUAL_LICENSE_PRIVATE_KEY: ROOT_PRIV_PEM },
    });
    const check = verifyLicenseJwt(jwt, { publicKeyPem: ROOT_PUB_PEM });
    assert.equal(check.valid, true);
    // And it must NOT verify against the embedded root public key
    const embedded = verifyLicenseJwt(jwt, { publicKeyPem: RITUAL_ROOT_PUBLIC_KEY_PEM });
    assert.equal(embedded.valid, false);
  });
});
