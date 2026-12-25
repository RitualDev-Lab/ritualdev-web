/**
 * Subscription Index & CEO Telemetry / Audit Log Store
 *
 * Persists:
 * 1. Customer lookup indexes by verified email (`sub_email:<email>`) and GitHub handle (`sub_gh:<handle>`)
 *    inside Cloudflare KV (`LICENSES_KV`) so signed-in users see all their active/revoked subscriptions
 *    without digging up Dodo payment IDs.
 * 2. A structured CEO subscription ledger (`ceo_subs_index_v1`) + chronological telemetry & fulfillment
 *    event stream (`ceo_telemetry_log_v1`).
 * 3. Optional Supabase Postgres sync (`ritual_subscriptions` & `ritual_telemetry_events`) when
 *    `SUPABASE_SERVICE_ROLE_KEY` is configured, plus optional DevPulse ingest forwarding.
 */

import crypto from "node:crypto";
import { resolveSupabaseServerConfig } from "./supabase-auth.js";

export const EMAIL_INDEX_PREFIX = "sub_email:";
export const GITHUB_INDEX_PREFIX = "sub_gh:";
export const CEO_SUBS_INDEX_KEY = "ceo_subs_index_v1";
export const CEO_TELEMETRY_LOG_KEY = "ceo_telemetry_log_v1";

const MAX_SUBS_INDEX = 1000;
const MAX_TELEMETRY_LOG = 500;
const MAX_PER_USER_INDEX = 100;

const KNOWN_TIER_PRICING_USD = {
  ritual_pro_15: { amountUsd: 15, billing: "recurring" },
  agentshield_team_19: { amountUsd: 19, billing: "recurring" },
  websec_team_19: { amountUsd: 19, billing: "recurring" },
  ctxguard_team_29: { amountUsd: 29, billing: "recurring" },
  dbshield_team_29: { amountUsd: 29, billing: "recurring" },
  team_relay_29: { amountUsd: 29, billing: "recurring" },
  skillprism_recruiter_29: { amountUsd: 29, billing: "recurring" },
  poly_cloud_pro_29: { amountUsd: 29, billing: "recurring" },
  agentshield_enterprise_49: { amountUsd: 49, billing: "recurring" },
  promptshield_pro_49: { amountUsd: 49, billing: "recurring" },
  mockforge_pro_49: { amountUsd: 49, billing: "recurring" },
  fineprint_pro_79: { amountUsd: 79, billing: "recurring" },
  ritual_team_99: { amountUsd: 99, billing: "recurring" },
  team_hub_99: { amountUsd: 99, billing: "recurring" },
  dbshield_team_99: { amountUsd: 99, billing: "recurring" },
  skillprism_team_99: { amountUsd: 99, billing: "recurring" },
  poly_cloud_enterprise_199: { amountUsd: 199, billing: "recurring" },
  private_compliance_kit: { amountUsd: 199, billing: "one_time" },
  audit_starter_199: { amountUsd: 199, billing: "one_time" },
  audit_pro_399: { amountUsd: 399, billing: "one_time" },
  mcp_starter_49: { amountUsd: 49, billing: "one_time" },
  mcp_pack_all_99: { amountUsd: 99, billing: "one_time" },
  turnkey_starter_250: { amountUsd: 250, billing: "one_time" },
  turnkey_pro_750: { amountUsd: 750, billing: "one_time" },
  turnkey_enterprise_1750: { amountUsd: 1750, billing: "one_time" },
};

const KNOWN_PRODUCT_PRICING_USD = {
  pdt_0NrFSkF5XLgBppfQRxgXN: { amountUsd: 15, billing: "recurring" },
  pdt_0NpjONLXnMYR9e2SUlYJt: { amountUsd: 19, billing: "recurring" },
  pdt_0NpjONNytUpW7gzjoDlYW: { amountUsd: 49, billing: "recurring" },
  pdt_0NrFSmrXT8zU2u5BKGJ7y: { amountUsd: 99, billing: "recurring" },
  pdt_0NrFWlIkkreo5fOBIJWxI: { amountUsd: 49, billing: "one_time" },
  pdt_0NpjONEJnu5OcWhncWF68: { amountUsd: 49, billing: "one_time" },
  pdt_0NrFWnRHHEI72iaB8AC9r: { amountUsd: 199, billing: "one_time" },
  pdt_0NrFWnSQHfJhuHs4Y9Xmh: { amountUsd: 399, billing: "one_time" },
  pdt_0NpjOJVkkh7Mryrzm6ro9: { amountUsd: 250, billing: "one_time" },
};

function kvOf(env = {}, store) {
  return store || env?.LICENSES_KV || null;
}

async function readJsonList(kv, key) {
  if (!kv) return [];
  const raw = await kv.get(key).catch(() => null);
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function appendUniqueId(kv, key, licenseId) {
  if (!kv || !key || !licenseId) return;
  const list = await readJsonList(kv, key);
  if (list[0] === licenseId) return;
  const next = [licenseId, ...list.filter((id) => id !== licenseId)].slice(0, MAX_PER_USER_INDEX);
  await kv.put(key, JSON.stringify(next));
}

export function normalizeSubscriptionPricing({ plan = "", tier = "", productId = "", amount, currency = "USD", seats = 1 } = {}) {
  const tierKey = String(tier || "").trim().toLowerCase();
  const knownTier = KNOWN_TIER_PRICING_USD[tierKey];
  const knownProd = KNOWN_PRODUCT_PRICING_USD[String(productId || "").trim()];

  let amountUsd = 0;
  const numericAmount = Number(amount);
  if (Number.isFinite(numericAmount) && numericAmount > 0 && String(currency || "USD").toUpperCase() === "USD") {
    // Dodo webhooks deliver `total_amount` in minor units (cents) for USD payments.
    amountUsd = numericAmount >= 500 && Number.isInteger(numericAmount) ? Math.round(numericAmount / 100) : numericAmount;
  } else if (knownTier) {
    amountUsd = knownTier.amountUsd * (knownTier.billing === "recurring" && tierKey.includes("_19") || tierKey.includes("_49") ? Math.max(1, Number(seats) || 1) : 1);
  } else if (knownProd) {
    amountUsd = knownProd.amountUsd;
  } else if (plan === "enterprise") {
    amountUsd = 49;
  } else if (plan === "team") {
    amountUsd = 19;
  }

  const billing = knownTier?.billing || knownProd?.billing || (tierKey.includes("kit") || tierKey.includes("audit") || tierKey.includes("turnkey") ? "one_time" : "recurring");
  return { amountUsd, billing, currency: String(currency || "USD").toUpperCase() };
}

export function toSubscriptionSummary(record, extra = {}) {
  if (!record) return null;
  const pricing = normalizeSubscriptionPricing({
    plan: record.plan,
    tier: record.tier,
    productId: record.productId,
    amount: extra.amount ?? record.amountUsd,
    currency: extra.currency ?? record.currency,
    seats: record.seats,
  });

  return {
    licenseId: record.licenseId,
    paymentId: record.paymentId || "",
    subscriptionId: record.subscriptionId || "",
    customerEmail: String(record.customerEmail || "").toLowerCase(),
    githubUsername: String(extra.githubUsername || record.githubUsername || "").replace(/^@/, "").toLowerCase(),
    orgId: record.orgId || "default-org",
    plan: record.plan || "team",
    tier: record.tier || record.plan || "team",
    productId: record.productId || "",
    seats: Number(record.seats ?? 1),
    amountUsd: pricing.amountUsd,
    billing: pricing.billing,
    currency: pricing.currency,
    status: record.status || "active",
    issuedAt: record.issuedAt || Date.now(),
    expiresAt: record.expiresAt || Date.now(),
    revokedAt: record.revokedAt || null,
    revokeReason: record.revokeReason || "",
    delivered: Boolean(record.delivered),
    hasAgentShieldKey: Boolean(record.agentShieldKey),
    hasDbShieldKey: Boolean(record.dbshieldKey),
    hasLicenseJwt: Boolean(record.licenseJwt),
    updatedAt: Date.now(),
  };
}

/**
 * Mirrors subscription summary + telemetry event to Supabase Postgres REST API
 * when `SUPABASE_SERVICE_ROLE_KEY` is configured. Never throws on missing schema/network.
 */
async function syncSupabaseRest({ table, payload, upsert = false, env = {}, fetchImpl = fetch }) {
  const cfg = resolveSupabaseServerConfig(env);
  if (!cfg.url || !cfg.serviceRoleKey) return false;

  try {
    const res = await fetchImpl(`${cfg.url}/rest/v1/${table}`, {
      method: "POST",
      headers: {
        apikey: cfg.serviceRoleKey,
        Authorization: `Bearer ${cfg.serviceRoleKey}`,
        "Content-Type": "application/json",
        Prefer: upsert ? "resolution=merge-duplicates,return=minimal" : "return=minimal",
      },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function forwardToDevPulse({ event, env = {}, fetchImpl = fetch }) {
  const endpoint = String(env?.DEVPULSE_TELEMETRY_ENDPOINT || process.env?.DEVPULSE_TELEMETRY_ENDPOINT || "").trim();
  const key = String(env?.DEVPULSE_TELEMETRY_KEY || process.env?.DEVPULSE_TELEMETRY_KEY || "").trim();
  if (!endpoint || !key) return false;

  try {
    const res = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type: event.eventType,
        source: "ritualdev-web",
        actor: event.actor,
        status: event.status,
        summary: event.summary,
        metadata: event.metadata,
        timestamp: event.createdAt,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Indexes a newly issued or updated/revoked license record across email, GitHub handle,
 * the CEO subscriptions index, and optional Supabase Postgres storage.
 */
export async function indexSubscriptionRecord({ record, env = {}, store, extra = {}, fetchImpl = fetch } = {}) {
  const kv = kvOf(env, store);
  if (!record?.licenseId) return null;

  const summary = toSubscriptionSummary(record, extra);

  if (kv) {
    if (summary.customerEmail && summary.customerEmail.includes("@")) {
      await appendUniqueId(kv, `${EMAIL_INDEX_PREFIX}${summary.customerEmail}`, summary.licenseId);
    }
    if (summary.githubUsername) {
      await appendUniqueId(kv, `${GITHUB_INDEX_PREFIX}${summary.githubUsername}`, summary.licenseId);
    }

    const existingSubs = await readJsonList(kv, CEO_SUBS_INDEX_KEY);
    const mergedSubs = [
      summary,
      ...existingSubs.filter((item) => item?.licenseId !== summary.licenseId),
    ].slice(0, MAX_SUBS_INDEX);
    await kv.put(CEO_SUBS_INDEX_KEY, JSON.stringify(mergedSubs));
  }

  await syncSupabaseRest({
    table: "ritual_subscriptions",
    upsert: true,
    env,
    fetchImpl,
    payload: {
      license_id: summary.licenseId,
      payment_id: summary.paymentId,
      subscription_id: summary.subscriptionId,
      customer_email: summary.customerEmail,
      github_username: summary.githubUsername || null,
      org_id: summary.orgId,
      plan: summary.plan,
      tier: summary.tier,
      product_id: summary.productId || null,
      seats: summary.seats,
      amount_usd: summary.amountUsd,
      billing_type: summary.billing,
      currency: summary.currency,
      status: summary.status,
      delivered: summary.delivered,
      issued_at: new Date(summary.issuedAt).toISOString(),
      expires_at: new Date(summary.expiresAt).toISOString(),
      revoked_at: summary.revokedAt ? new Date(summary.revokedAt).toISOString() : null,
      revoke_reason: summary.revokeReason || null,
      updated_at: new Date(summary.updatedAt).toISOString(),
    },
  });

  return summary;
}

/**
 * Appends a structured telemetry / audit log entry for CEO visibility.
 */
export async function recordTelemetryEvent({
  env = {},
  store,
  eventType = "system.event",
  category = "",
  actor = "system",
  status = "ok",
  summary = "",
  tier = "",
  paymentId = "",
  country = "",
  metadata = {},
  fetchImpl = fetch,
} = {}) {
  const kv = kvOf(env, store);
  const resolvedCategory = category || String(eventType).split(".")[0] || "system";
  const event = {
    id: `evt_${crypto.randomUUID()}`,
    eventType: String(eventType).slice(0, 80),
    category: String(resolvedCategory).slice(0, 32),
    actor: String(actor || "system").slice(0, 140),
    status: status === "error" || status === "warn" ? status : "ok",
    summary: String(summary || eventType).slice(0, 320),
    tier: String(tier || "").slice(0, 80),
    paymentId: String(paymentId || "").slice(0, 120),
    country: String(country || "").slice(0, 16),
    metadata: metadata && typeof metadata === "object" ? metadata : {},
    createdAt: new Date().toISOString(),
  };

  if (kv) {
    const existing = await readJsonList(kv, CEO_TELEMETRY_LOG_KEY);
    const next = [event, ...existing].slice(0, MAX_TELEMETRY_LOG);
    await kv.put(CEO_TELEMETRY_LOG_KEY, JSON.stringify(next));
  }

  await Promise.all([
    syncSupabaseRest({
      table: "ritual_telemetry_events",
      upsert: false,
      env,
      fetchImpl,
      payload: {
        event_id: event.id,
        event_type: event.eventType,
        category: event.category,
        actor: event.actor,
        status: event.status,
        summary: event.summary,
        tier: event.tier || null,
        payment_id: event.paymentId || null,
        country: event.country || null,
        metadata: event.metadata,
        created_at: event.createdAt,
      },
    }),
    forwardToDevPulse({ event, env, fetchImpl }),
  ]);

  return event;
}

/**
 * Fetches all license records associated with a verified Supabase user identity.
 */
export async function getUserSubscriptions({
  env = {},
  store,
  email = "",
  emailVerified = false,
  githubUsername = "",
  hasVerifiedGitHubIdentity = false,
} = {}) {
  const kv = kvOf(env, store);
  if (!kv) return [];

  const candidateIds = [];
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanGh = String(githubUsername || "").trim().replace(/^@/, "").toLowerCase();

  if (cleanEmail && emailVerified) {
    const byEmail = await readJsonList(kv, `${EMAIL_INDEX_PREFIX}${cleanEmail}`);
    candidateIds.push(...byEmail);
  }

  if (cleanGh && hasVerifiedGitHubIdentity) {
    const byGh = await readJsonList(kv, `${GITHUB_INDEX_PREFIX}${cleanGh}`);
    candidateIds.push(...byGh);
  }

  // Fallback scan of the recent CEO index in case historical records pre-date per-email indexing
  if (cleanEmail && emailVerified) {
    const ceoIndex = await readJsonList(kv, CEO_SUBS_INDEX_KEY);
    for (const row of ceoIndex) {
      if (
        row?.licenseId &&
        ((row.customerEmail && row.customerEmail === cleanEmail) ||
          (cleanGh && hasVerifiedGitHubIdentity && row.githubUsername === cleanGh))
      ) {
        candidateIds.push(row.licenseId);
      }
    }
  }

  const uniqueIds = [...new Set(candidateIds.filter(Boolean))];
  const records = [];

  for (const id of uniqueIds) {
    const raw = await kv.get(`license:${id}`).catch(() => null);
    if (!raw) continue;
    try {
      const rec = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (!rec?.licenseId) continue;
      records.push({
        licenseId: rec.licenseId,
        plan: rec.plan,
        tier: rec.tier || rec.plan,
        seats: rec.seats,
        orgId: rec.orgId,
        status: rec.status,
        issuedAt: rec.issuedAt,
        expiresAt: rec.expiresAt,
        revokedAt: rec.revokedAt || null,
        delivered: Boolean(rec.delivered),
        agentShieldKey: rec.status === "revoked" ? null : rec.agentShieldKey || null,
        dbshieldKey: rec.status === "revoked" ? null : rec.dbshieldKey || null,
        licenseJwt: rec.status === "revoked" ? null : rec.licenseJwt || null,
        email: rec.customerEmail,
        githubUsername: rec.githubUsername || "",
        paymentId: rec.paymentId,
      });
    } catch {
      // skip malformed record
    }
  }

  return records.sort((a, b) => Number(b.issuedAt || 0) - Number(a.issuedAt || 0));
}

/**
 * Aggregates live subscription & telemetry metrics for the CEO Console.
 */
export async function getCeoDashboardData({ env = {}, store, statusFilter = "all", categoryFilter = "all", search = "" } = {}) {
  const kv = kvOf(env, store);
  const allSubs = await readJsonList(kv, CEO_SUBS_INDEX_KEY);
  const allEvents = await readJsonList(kv, CEO_TELEMETRY_LOG_KEY);
  const now = Date.now();
  const dayAgo = now - 86_400_000;

  let activeCount = 0;
  let revokedCount = 0;
  let expiredCount = 0;
  let estimatedMrrUsd = 0;
  let estimatedOneTimeUsd = 0;
  let totalSeats = 0;
  let emailDeliveredCount = 0;
  const uniqueEmails = new Set();
  const breakdownByPlan = {};

  for (const sub of allSubs) {
    const isExpired = sub.status === "active" && sub.expiresAt && Number(sub.expiresAt) < now;
    const effectiveStatus = sub.status === "revoked" ? "revoked" : isExpired ? "expired" : "active";

    if (effectiveStatus === "active") {
      activeCount += 1;
      totalSeats += Number(sub.seats === 0 ? 10 : sub.seats || 1);
      if (sub.billing === "one_time") {
        estimatedOneTimeUsd += Number(sub.amountUsd || 0);
      } else {
        estimatedMrrUsd += Number(sub.amountUsd || 0);
      }
    } else if (effectiveStatus === "revoked") {
      revokedCount += 1;
    } else {
      expiredCount += 1;
    }

    if (sub.delivered) emailDeliveredCount += 1;
    if (sub.customerEmail) uniqueEmails.add(sub.customerEmail);

    const planKey = sub.tier || sub.plan || "unknown";
    if (!breakdownByPlan[planKey]) {
      breakdownByPlan[planKey] = { count: 0, active: 0, revenueUsd: 0 };
    }
    breakdownByPlan[planKey].count += 1;
    if (effectiveStatus === "active") {
      breakdownByPlan[planKey].active += 1;
      breakdownByPlan[planKey].revenueUsd += Number(sub.amountUsd || 0);
    }
  }

  let eventsLast24h = 0;
  let errorEvents24h = 0;
  const breakdownByCategory = {};

  for (const evt of allEvents) {
    const ts = Date.parse(evt.createdAt || "");
    if (Number.isFinite(ts) && ts >= dayAgo) {
      eventsLast24h += 1;
      if (evt.status === "error") errorEvents24h += 1;
    }
    const cat = evt.category || "system";
    breakdownByCategory[cat] = (breakdownByCategory[cat] || 0) + 1;
  }

  const q = String(search || "").trim().toLowerCase();
  const filteredSubs = allSubs.filter((sub) => {
    const isExpired = sub.status === "active" && sub.expiresAt && Number(sub.expiresAt) < now;
    const effectiveStatus = sub.status === "revoked" ? "revoked" : isExpired ? "expired" : "active";
    if (statusFilter !== "all" && effectiveStatus !== statusFilter) return false;
    if (!q) return true;
    return [sub.customerEmail, sub.githubUsername, sub.paymentId, sub.licenseId, sub.tier, sub.orgId]
      .filter(Boolean)
      .some((val) => String(val).toLowerCase().includes(q));
  });

  const filteredEvents = allEvents.filter((evt) => {
    if (categoryFilter !== "all" && evt.category !== categoryFilter) return false;
    if (!q) return true;
    return [evt.eventType, evt.actor, evt.summary, evt.tier, evt.paymentId]
      .filter(Boolean)
      .some((val) => String(val).toLowerCase().includes(q));
  });

  const cfg = resolveSupabaseServerConfig(env);

  return {
    summary: {
      totalSubscriptions: allSubs.length,
      activeCount,
      revokedCount,
      expiredCount,
      estimatedMrrUsd,
      estimatedOneTimeUsd,
      totalSeats,
      emailDeliveredCount,
      uniqueCustomers: uniqueEmails.size,
      eventsLast24h,
      errorEvents24h,
      totalLoggedEvents: allEvents.length,
    },
    subscriptions: filteredSubs,
    events: filteredEvents,
    breakdownByPlan,
    breakdownByCategory,
    storageMode: {
      kvConfigured: Boolean(kv),
      supabaseRestSync: Boolean(cfg.url && cfg.serviceRoleKey),
      devpulseForwarding: Boolean(env?.DEVPULSE_TELEMETRY_ENDPOINT || process.env?.DEVPULSE_TELEMETRY_ENDPOINT),
    },
  };
}
