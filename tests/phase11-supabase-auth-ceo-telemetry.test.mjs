import assert from "node:assert/strict";
import { describe, it } from "node:test";
import crypto from "node:crypto";

import {
  extractBearerToken,
  extractTrustedSupabaseIdentity,
  isCeoUser,
  verifySupabaseUserToken,
} from "../src/lib/supabase-auth.js";
import {
  createMemoryLicenseStore,
  issueLicenseForPayment,
  revokeLicense,
} from "../src/lib/license-registry.js";
import {
  handleAuthenticatedPortalList,
  handleAuthenticatedPortalRedeliver,
} from "../src/lib/license-portal.js";
import { handleCeoOverview, handleTelemetryTrack } from "../src/lib/ceo-console.js";
import { handleDodoWebhookEvent } from "../src/lib/dodo-webhook.js";

const asKeys = crypto.generateKeyPairSync("ed25519");
const AS_PRIV_PEM = asKeys.privateKey.export({ format: "pem", type: "pkcs8" });
const rootKeys = crypto.generateKeyPairSync("ed25519");
const ROOT_PRIV_PEM = rootKeys.privateKey.export({ format: "pem", type: "pkcs8" });

function mockSupabaseFetch(userMap) {
  return async (_url, init) => {
    const auth = init?.headers?.Authorization || init?.headers?.authorization || "";
    const token = String(auth).replace(/^Bearer\s+/i, "").trim();
    const payload = userMap[token];
    if (!payload) {
      return new Response(JSON.stringify({ error: "invalid token" }), { status: 401 });
    }
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
}

function signDodoWebhook({ webhookId, timestamp, rawBody, secret }) {
  const clean = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  const keyBytes = Buffer.from(clean, "base64");
  const signed = `${webhookId}.${timestamp}.${rawBody}`;
  const sig = crypto.createHmac("sha256", keyBytes).update(signed).digest("base64");
  return `v1,${sig}`;
}

describe("Phase 11: Supabase Auth, Customer Portal & CEO Telemetry Console", () => {
  it("extracts trusted OAuth identity and rejects user_metadata GitHub spoofing", () => {
    const spoofed = extractTrustedSupabaseIdentity({
      id: "usr_spoof",
      email: "attacker@example.com",
      email_confirmed_at: "2026-12-25T10:00:00Z",
      user_metadata: { user_name: "divyanshujethi" },
      app_metadata: { provider: "google", providers: ["google"] },
      identities: [{ provider: "google", identity_data: { email_verified: true } }],
    });

    assert.equal(spoofed.hasVerifiedGitHubIdentity, false);
    assert.equal(spoofed.githubUsername, "");
    assert.equal(isCeoUser(spoofed, { CEO_GITHUB_HANDLES: "divyanshujethi" }), false);

    const realFounder = extractTrustedSupabaseIdentity({
      id: "usr_founder",
      email: "divyanshu@ritualdev.in",
      email_confirmed_at: "2026-12-25T10:00:00Z",
      app_metadata: { provider: "github", providers: ["github"] },
      identities: [
        {
          provider: "github",
          identity_data: { user_name: "DivyanshuJethi", full_name: "Divyanshu Jethi" },
        },
      ],
    });

    assert.equal(realFounder.hasVerifiedGitHubIdentity, true);
    assert.equal(realFounder.githubUsername, "divyanshujethi");
    assert.equal(isCeoUser(realFounder, {}), true);
  });

  it("verifies Supabase bearer tokens and lists only subscriptions owned by the signed-in customer", async () => {
    const store = createMemoryLicenseStore();
    const env = {
      LICENSES_KV: store,
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_ANON_KEY: "anon_public_key",
      AGENTSHIELD_LICENSE_PRIVATE_KEY: AS_PRIV_PEM,
      RITUAL_LICENSE_PRIVATE_KEY: ROOT_PRIV_PEM,
    };

    await issueLicenseForPayment({
      env,
      store,
      customerEmail: "alice@acme.io",
      productId: "pdt_0NpjONLXnMYR9e2SUlYJt",
      paymentId: "pay_alice_1",
      metadata: { github_username: "alice-dev", totalAmount: 1900, currency: "USD" },
      delivery: false,
    });
    await issueLicenseForPayment({
      env,
      store,
      customerEmail: "bob@other.io",
      productId: "pdt_0NpjONNytUpW7gzjoDlYW",
      paymentId: "pay_bob_1",
      delivery: false,
    });

    const fetchImpl = mockSupabaseFetch({
      tok_alice: {
        id: "uid_alice",
        email: "alice@acme.io",
        email_confirmed_at: "2026-12-25T00:00:00Z",
        app_metadata: { provider: "google" },
        identities: [{ provider: "google", identity_data: { email_verified: true } }],
      },
    });

    assert.equal(extractBearerToken({ headers: { get: () => "Bearer tok_alice" } }), "tok_alice");

    const portalRes = await handleAuthenticatedPortalList({
      env,
      store,
      token: "tok_alice",
      fetchImpl,
    });
    assert.equal(portalRes.status, 200);
    assert.equal(portalRes.body.authenticated, true);
    assert.equal(portalRes.body.subscriptions.length, 1);
    assert.equal(portalRes.body.subscriptions[0].paymentId, "pay_alice_1");

    const unownedRedeliver = await handleAuthenticatedPortalRedeliver({
      env,
      store,
      token: "tok_alice",
      licenseId: portalRes.body.subscriptions[0].licenseId.replace(/^lic_/, "lic_nonexistent_"),
      fetchImpl,
    });
    assert.equal(unownedRedeliver.status, 404);
  });

  it("protects /api/v1/ceo/overview and aggregates live subscriptions, MRR, and telemetry logs", async () => {
    const store = createMemoryLicenseStore();
    const webhookSecret = `whsec_${Buffer.from("super-secret-dodo-webhook-key").toString("base64")}`;
    const env = {
      LICENSES_KV: store,
      DODO_WEBHOOK_SECRET: webhookSecret,
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_ANON_KEY: "anon_public_key",
      CEO_EMAILS: "ceo@ritualdev.in",
      CEO_GITHUB_HANDLES: "divyanshujethi",
      AGENTSHIELD_LICENSE_PRIVATE_KEY: AS_PRIV_PEM,
      RITUAL_LICENSE_PRIVATE_KEY: ROOT_PRIV_PEM,
    };

    const rawBody = JSON.stringify({
      type: "subscription.active",
      data: {
        payment_id: "pay_dodo_live_1",
        subscription_id: "sub_dodo_live_1",
        product_id: "pdt_0NpjONLXnMYR9e2SUlYJt",
        total_amount: 1900,
        currency: "USD",
        customer: { email: "buyer@enterprise.com", name: "Enterprise Buyer" },
        metadata: { tier: "agentshield_team_19", github_username: "enterprise-buyer" },
      },
    });
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = signDodoWebhook({ webhookId: "msg_1", timestamp: ts, rawBody, secret: webhookSecret });

    const webhookResult = await handleDodoWebhookEvent({
      rawBody,
      env,
      headers: new Headers({
        "webhook-id": "msg_1",
        "webhook-timestamp": ts,
        "webhook-signature": sig,
      }),
    });
    assert.equal(webhookResult.ok, true);

    await handleTelemetryTrack({
      env,
      store,
      country: "IN",
      body: { eventType: "checkout.initiated", tier: "ctxguard_team_29", email: "lead@startup.io" },
    });

    const fetchImpl = mockSupabaseFetch({
      tok_customer: {
        id: "uid_cust",
        email: "buyer@enterprise.com",
        email_confirmed_at: "2026-12-25T00:00:00Z",
        app_metadata: { provider: "google" },
        identities: [{ provider: "google", identity_data: { email_verified: true } }],
      },
      tok_ceo: {
        id: "uid_ceo",
        email: "ceo@ritualdev.in",
        email_confirmed_at: "2026-12-25T00:00:00Z",
        app_metadata: { provider: "github" },
        identities: [{ provider: "github", identity_data: { user_name: "divyanshujethi" } }],
      },
    });

    // Unauthenticated -> 401
    const unauth = await handleCeoOverview({ env, store, token: "", fetchImpl });
    assert.equal(unauth.status, 401);

    // Non-CEO user -> 403
    const forbidden = await handleCeoOverview({ env, store, token: "tok_customer", fetchImpl });
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.body.authorized, false);

    // CEO user -> 200 with MRR + events
    const ceoRes = await handleCeoOverview({ env, store, token: "tok_ceo", fetchImpl });
    assert.equal(ceoRes.status, 200);
    assert.equal(ceoRes.body.authorized, true);
    assert.equal(ceoRes.body.summary.activeCount, 1);
    assert.equal(ceoRes.body.summary.estimatedMrrUsd, 19);
    assert.ok(ceoRes.body.events.some((e) => e.eventType === "webhook.subscription.active"));
    assert.ok(ceoRes.body.events.some((e) => e.eventType === "checkout.initiated"));

    // Reject unknown client telemetry event types
    const badBeacon = await handleTelemetryTrack({
      env,
      store,
      body: { eventType: "arbitrary.hack" },
    });
    assert.equal(badBeacon.status, 400);

    // Verify license revocation updates CEO ledger cleanly
    const licId = ceoRes.body.subscriptions[0].licenseId;
    await revokeLicense(env, licId, { store, reason: "subscription.cancelled" });
    const afterRevoke = await handleCeoOverview({ env, store, token: "tok_ceo", fetchImpl });
    assert.equal(afterRevoke.body.summary.activeCount, 0);
    assert.equal(afterRevoke.body.summary.revokedCount, 1);
    assert.equal(afterRevoke.body.summary.estimatedMrrUsd, 0);
  });
});
