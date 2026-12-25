/**
 * RitualDev License Registry (Phase 3 monetization)
 *
 * Issues, stores, revokes, and delivers licenses after a Dodo payment:
 * - Mints the AgentShield Phase 2 offline key format
 *   (`ASHIELD-LIC-<base64url(payloadJson)>.<base64url(ed25519 sig)>`)
 *   signed with the AgentShield license signing key
 *   (`AGENTSHIELD_LICENSE_PRIVATE_KEY` env, PEM) — the public half is
 *   embedded in AgentShield's `src/enterprise-license.ts`.
 * - Persists records in a pluggable store: Cloudflare KV
 *   (`env.LICENSES_KV`) in production, an in-memory map in tests/dev.
 * - Keeps the legacy ecosystem license JWT (mintLicenseJwt) working for
 *   device-flow approval and the /verify endpoint.
 * - Delivers the key by email (Resend HTTP API, `RESEND_API_KEY`) with a
 *   Discord ops notification (`DISCORD_WEBHOOK_URL`). Delivery failures
 *   never block issuance — customers can always re-fetch keys from the
 *   portal at /portal with their payment ID.
 *
 * Idempotency: a payment/subscription ID maps to exactly one license.
 * Re-delivered webhooks return the existing license (re-delivered to the
 * customer) instead of minting a second one.
 */

import crypto from "node:crypto";
import { mintLicenseJwt } from "./license-engine.js";
import { indexSubscriptionRecord, recordTelemetryEvent } from "./subscription-telemetry.js";

export const LICENSE_KV_PREFIX = "license:";
export const LICENSE_BY_PAYMENT_PREFIX = "pay:";
export const LICENSE_REVOKED_PREFIX = "revoked:";

const DAY_MS = 86_400_000;

// ---------------------------------------------------------------------------
// Key store helpers (KV-compatible: get/put/delete)
// ---------------------------------------------------------------------------

export function createMemoryLicenseStore() {
  const map = new Map();
  return {
    async get(key) {
      return map.has(key) ? map.get(key) : null;
    },
    async put(key, value) {
      map.set(key, value);
    },
    async delete(key) {
      map.delete(key);
    },
    // Test/debug introspection
    _map: map,
  };
}

function kvOf(env = {}) {
  return env?.LICENSES_KV || null;
}

// ---------------------------------------------------------------------------
// Plan resolution from Dodo product / tier metadata
// ---------------------------------------------------------------------------

const PRODUCT_PLAN_MAP = {
  pdt_0NpjONLXnMYR9e2SUlYJt: { plan: "team", seats: 5 }, // AgentShield Team $19
  pdt_0NrFSmrXT8zU2u5BKGJ7y: { plan: "team", seats: 10 }, // Ritual Team $99
  pdt_0NpjONNytUpW7gzjoDlYW: { plan: "enterprise", seats: 0 }, // AgentShield Enterprise $49
  pdt_0NrFWnRHHEI72iaB8AC9r: null, // Audit Starter — service, no license
  pdt_0NrFWnSQHfJhuHs4Y9Xmh: null, // Audit Pro — service, no license
  pdt_0NpjOJVkkh7Mryrzm6ro9: null, // Turnkey deposit — service, no license
  pdt_0NrFWlIkkreo5fOBIJWxI: { plan: "team", seats: 3 }, // MCP Starter project license
  pdt_0NpjONEJnu5OcWhncWF68: { plan: "team", seats: 5 }, // MCP Pack Flex project license
  pdt_0NpjONGugY5QkrFDUaPva: null, // Service Flex — service credit, no license
  pdt_0NrFSkF5XLgBppfQRxgXN: { plan: "team", seats: 1 }, // Ritual Pro project license
};

export function resolveLicensePlan({ productId = "", tier = "", metadata = {} } = {}) {
  const pid = String(productId || "").trim();
  if (Object.prototype.hasOwnProperty.call(PRODUCT_PLAN_MAP, pid)) {
    return PRODUCT_PLAN_MAP[pid];
  }
  const t = String(tier || metadata?.tier || metadata?.plan || "").toLowerCase();
  const metaSeats = Number(metadata?.seats);
  if (t.includes("enterprise")) {
    return { plan: "enterprise", seats: Number.isFinite(metaSeats) && metaSeats > 0 ? metaSeats : 0 };
  }
  if (t.includes("team") || t.includes("relay") || t.includes("hub")) {
    return { plan: "team", seats: Number.isFinite(metaSeats) && metaSeats > 0 ? metaSeats : 5 };
  }
  return null;
}

// ---------------------------------------------------------------------------
// ASHIELD-LIC minting (matches AgentShield src/enterprise-license.ts)
// ---------------------------------------------------------------------------

function agentshieldPrivateKeyPem(env = {}) {
  return env?.AGENTSHIELD_LICENSE_PRIVATE_KEY || process.env?.AGENTSHIELD_LICENSE_PRIVATE_KEY || "";
}

/** Mint a Phase 2 AgentShield license key. Throws if no signing key configured. */
export function mintAgentShieldLicenseKey(claims, env = {}) {
  const pem = agentshieldPrivateKeyPem(env);
  if (!pem) {
    throw new Error("AGENTSHIELD_LICENSE_PRIVATE_KEY is not configured");
  }
  const privateKey = crypto.createPrivateKey(pem);
  const payloadB64 = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const sig = crypto.sign(null, Buffer.from(payloadB64, "utf8"), privateKey);
  return `ASHIELD-LIC-${payloadB64}.${sig.toString("base64url")}`;
}

/**
 * Mint a Phase 6 DBShield license key (matches DBShield
 * `src/enterprise-license.ts`). Same RitualDev signing key as
 * AgentShield; product-scoped via the `product: "dbshield"` claim and
 * the `DBSHIELD-LIC-` prefix so keys never cross-validate.
 */
export function mintDbShieldLicenseKey(claims, env = {}) {
  const pem = agentshieldPrivateKeyPem(env);
  if (!pem) {
    throw new Error("AGENTSHIELD_LICENSE_PRIVATE_KEY is not configured");
  }
  const privateKey = crypto.createPrivateKey(pem);
  const payloadB64 = Buffer.from(JSON.stringify({ ...claims, product: "dbshield" }), "utf8").toString(
    "base64url",
  );
  const sig = crypto.sign(null, Buffer.from(payloadB64, "utf8"), privateKey);
  return `DBSHIELD-LIC-${payloadB64}.${sig.toString("base64url")}`;
}

/**
 * Decide whether a purchase targets DBShield (Phase 6). Signals, in
 * order: explicit `metadata.product`, a tier string naming dbshield,
 * or a configured `DBSHIELD_PRODUCT_ID` env product. All three are
 * optional — without any signal the purchase is treated as today
 * (AgentShield/ecosystem keys only).
 */
export function resolveWantsDbShield({ productId = "", tier = "", metadata = {}, env = {} } = {}) {
  const metaProduct = String(
    metadata?.product || metadata?.licenseProduct || metadata?.product_slug || "",
  )
    .trim()
    .toLowerCase();
  if (metaProduct === "dbshield" || metaProduct === "db_shield" || metaProduct === "db-shield") {
    return true;
  }
  const tierStr = String(tier || metadata?.tier || metadata?.plan || "")
    .trim()
    .toLowerCase();
  if (tierStr.includes("dbshield") || tierStr.includes("db_shield") || tierStr.includes("db-shield")) {
    return true;
  }
  const dbProductId = String(
    env?.DBSHIELD_PRODUCT_ID || process.env?.DBSHIELD_PRODUCT_ID || "",
  ).trim();
  if (dbProductId && String(productId || "").trim() === dbProductId) return true;
  return false;
}

function orgIdFromEmail(email, metadata = {}) {
  const explicit = metadata?.orgId || metadata?.organization || metadata?.org_id;
  if (explicit) return String(explicit);
  const domain = String(email || "").split("@")[1];
  return domain && domain !== "gmail.com" && domain !== "outlook.com" ? domain : "default-org";
}

// ---------------------------------------------------------------------------
// Issuance
// ---------------------------------------------------------------------------

/**
 * Issue (or idempotently return) a license for a paid order.
 *
 * @returns {{ issued: boolean, duplicate?: boolean, record?: object, reason?: string }}
 */
export async function issueLicenseForPayment({
  env = {},
  store,
  customerEmail,
  tier = "",
  productId = "",
  seats: seatsOverride,
  paymentId,
  subscriptionId = "",
  metadata = {},
  now = Date.now(),
  delivery = true,
} = {}) {
  const kv = store || kvOf(env) || createMemoryLicenseStore();
  const resolved = resolveLicensePlan({ productId, tier, metadata });
  if (!resolved) {
    return { issued: false, reason: "Product/tier does not map to a license plan" };
  }
  if (!paymentId) {
    return { issued: false, reason: "paymentId is required for idempotent issuance" };
  }

  // Idempotency: one payment -> one license, ever.
  const existingId = await kv.get(`${LICENSE_BY_PAYMENT_PREFIX}${paymentId}`);
  if (existingId) {
    const existing = await getLicenseById(env, existingId, kv);
    if (existing && existing.status !== "revoked") {
      if (delivery) {
        await deliverLicense(existing, env).catch(() => {});
      }
      return { issued: false, duplicate: true, record: existing };
    }
  }

  const licenseId = `lic_${crypto.randomUUID()}`;
  const seats = Number.isFinite(Number(seatsOverride)) && Number(seatsOverride) > 0 ? Number(seatsOverride) : resolved.seats;
  const claims = {
    licenseId,
    plan: resolved.plan,
    seats,
    orgId: orgIdFromEmail(customerEmail, metadata),
    customer: metadata?.customerName || metadata?.name || undefined,
    issuedAt: now,
    expiresAt: now + 365 * DAY_MS,
  };

  let agentShieldKey = null;
  let agentShieldError = null;
  try {
    agentShieldKey = mintAgentShieldLicenseKey(claims, env);
  } catch (err) {
    agentShieldError = err.message;
  }

  // Phase 6 follow-up: DBShield-intent purchases additionally receive a
  // product-scoped DBSHIELD-LIC key (same signing key). Intent signals:
  // explicit product metadata, a dbshield tier string, or a DBShield
  // Dodo product id when one is configured. AgentShield-intent purchases
  // keep today's behavior exactly (no dbshield key minted).
  const wantsDbShield = resolveWantsDbShield({ productId, tier, metadata });
  let dbshieldKey = null;
  let dbshieldError = null;
  if (wantsDbShield) {
    try {
      dbshieldKey = mintDbShieldLicenseKey(claims, env);
    } catch (err) {
      dbshieldError = err.message;
    }
  }

  let licenseJwt = null;
  try {
    licenseJwt = mintLicenseJwt({
      customerEmail,
      tier: resolved.plan,
      seats,
      paymentId: String(paymentId),
      subscriptionId: String(subscriptionId || ""),
      orgId: claims.orgId,
      env,
    });
  } catch {
    licenseJwt = null;
  }

  const githubUsername = String(
    metadata?.github_username || metadata?.githubHandle || metadata?.github || ""
  )
    .trim()
    .replace(/^@/, "")
    .toLowerCase();

  const record = {
    licenseId,
    kind: "agentshield",
    plan: resolved.plan,
    seats,
    orgId: claims.orgId,
    customerEmail: String(customerEmail || "").toLowerCase(),
    githubUsername,
    paymentId: String(paymentId),
    subscriptionId: String(subscriptionId || ""),
    tier: String(tier || resolved.plan),
    productId: String(productId || ""),
    amountUsd: metadata?.amountUsd,
    currency: metadata?.currency || "USD",
    status: "active",
    issuedAt: now,
    expiresAt: claims.expiresAt,
    agentShieldKey,
    agentShieldError,
    dbshieldKey,
    dbshieldError,
    licenseJwt,
    delivered: false,
  };

  await kv.put(`${LICENSE_KV_PREFIX}${licenseId}`, JSON.stringify(record));
  await kv.put(`${LICENSE_BY_PAYMENT_PREFIX}${paymentId}`, licenseId);

  let delivered = false;
  if (delivery) {
    delivered = await deliverLicense(record, env).catch(() => false);
    if (delivered) {
      const updated = { ...record, delivered: true, deliveredAt: Date.now() };
      await kv.put(`${LICENSE_KV_PREFIX}${licenseId}`, JSON.stringify(updated));
      record.delivered = true;
    }
  }

  await indexSubscriptionRecord({
    record,
    env,
    store: kv,
    extra: {
      githubUsername,
      amount: metadata?.totalAmount ?? metadata?.amountUsd,
      currency: metadata?.currency,
    },
  }).catch(() => {});

  await recordTelemetryEvent({
    env,
    store: kv,
    eventType: delivered ? "license.issued_and_emailed" : "license.issued",
    category: "license",
    actor: record.customerEmail || githubUsername || "checkout",
    status: "ok",
    tier: record.tier,
    paymentId: record.paymentId,
    summary: `Issued ${record.plan} license (${record.seats === 0 ? "unlimited" : record.seats} seats) to ${record.customerEmail || githubUsername || "customer"}`,
    metadata: {
      licenseId: record.licenseId,
      orgId: record.orgId,
      delivered,
      hasAgentShieldKey: Boolean(record.agentShieldKey),
      hasDbShieldKey: Boolean(record.dbshieldKey),
    },
  }).catch(() => {});

  return { issued: true, record };
}

// ---------------------------------------------------------------------------
// Lookup / revocation (portal)
// ---------------------------------------------------------------------------

export async function getLicenseById(env, licenseId, store) {
  const kv = store || kvOf(env);
  if (!kv || !licenseId) return null;
  const raw = await kv.get(`${LICENSE_KV_PREFIX}${licenseId}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function getLicenseByPaymentId(env, paymentId, store) {
  const kv = store || kvOf(env);
  if (!kv || !paymentId) return null;
  const licenseId = await kv.get(`${LICENSE_BY_PAYMENT_PREFIX}${paymentId}`);
  if (!licenseId) return null;
  return getLicenseById(env, licenseId, kv);
}

export async function revokeLicense(env, licenseId, { store, reason = "" } = {}) {
  const kv = store || kvOf(env);
  const record = await getLicenseById(env, licenseId, kv);
  if (!record) return { revoked: false, reason: "License not found" };
  const updated = { ...record, status: "revoked", revokedAt: Date.now(), revokeReason: reason };
  await kv.put(`${LICENSE_KV_PREFIX}${licenseId}`, JSON.stringify(updated));
  await kv.put(`${LICENSE_REVOKED_PREFIX}${licenseId}`, "1");
  await indexSubscriptionRecord({ record: updated, env, store: kv }).catch(() => {});
  await recordTelemetryEvent({
    env,
    store: kv,
    eventType: "license.revoked",
    category: "license",
    actor: updated.customerEmail || "system",
    status: "warn",
    tier: updated.tier,
    paymentId: updated.paymentId,
    summary: `Revoked ${updated.licenseId} (${reason || "subscription cancelled/expired"})`,
    metadata: { licenseId: updated.licenseId, reason },
  }).catch(() => {});
  return { revoked: true, record: updated };
}

export async function isLicenseRevoked(env, licenseId, store) {
  const kv = store || kvOf(env);
  if (!kv || !licenseId) return false;
  return (await kv.get(`${LICENSE_REVOKED_PREFIX}${licenseId}`)) != null;
}

// ---------------------------------------------------------------------------
// Delivery: email (Resend) + Discord ops notification
// ---------------------------------------------------------------------------

function licenseEmailText(record) {
  const lines = [
    "Thanks for your purchase from RitualDev.",
    "",
    `Plan: ${record.plan} (${record.seats === 0 ? "unlimited" : record.seats} seats)`,
    `License ID: ${record.licenseId}`,
    `Expires: ${new Date(record.expiresAt).toISOString()}`,
    "",
  ];
  if (record.agentShieldKey) {
    lines.push(
      "Your AgentShield license key:",
      "",
      record.agentShieldKey,
      "",
      "Activate it:",
      "  export AGENTSHIELD_LICENSE_KEY=\"<key above>\"",
      "  agentshield license status",
      "  agentshield login --license \"$AGENTSHIELD_LICENSE_KEY\"",
      "",
    );
  }
  if (record.dbshieldKey) {
    lines.push(
      "Your DBShield license key:",
      "",
      record.dbshieldKey,
      "",
      "Activate it:",
      "  export DBSHIELD_LICENSE_KEY=\"<key above>\"",
      "  dbshield license status",
      "",
    );
  }
  if (record.licenseJwt) {
    lines.push(
      "Your RitualDev ecosystem license (device flow / other tools):",
      "",
      record.licenseJwt,
      "",
    );
  }
  lines.push(
    "Lost the key? Re-deliver it any time at https://ritualdev.in/portal",
    "(enter your payment ID from the Dodo receipt).",
    "",
    "— RitualDev Lab",
  );
  return lines.join("\n");
}

export async function deliverLicense(record, env = {}, fetchImpl = fetch) {
  let delivered = false;

  const resendKey = env?.RESEND_API_KEY;
  const from = env?.LICENSE_EMAIL_FROM || "RitualDev Lab <billing@ritualdev.in>";
  if (resendKey && record.customerEmail && record.customerEmail.includes("@")) {
    try {
      const res = await fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [record.customerEmail],
          subject: `Your AgentShield ${record.plan} license key (${record.licenseId})`,
          text: licenseEmailText(record),
        }),
      });
      delivered = res.ok === true || (res.status >= 200 && res.status < 300);
    } catch {
      delivered = false;
    }
  }

  const discordUrl = env?.DISCORD_WEBHOOK_URL;
  if (discordUrl) {
    try {
      await fetchImpl(discordUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: [
            `💰 New license issued: **${record.plan}** (${record.seats === 0 ? "unlimited" : record.seats} seats)`,
            `• License: \`${record.licenseId}\``,
            `• Customer: ${record.customerEmail}`,
            `• Payment: \`${record.paymentId}\``,
            `• Expires: ${new Date(record.expiresAt).toISOString()}`,
            `• Emailed: ${delivered ? "yes" : "no (check portal lookup)"}`,
          ].join("\n"),
        }),
      });
    } catch {
      // Ops notification is best-effort.
    }
  }

  return delivered;
}
