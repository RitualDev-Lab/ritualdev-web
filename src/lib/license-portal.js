/**
 * Customer license portal logic (Phase 3 + Supabase Account Portal).
 *
 * Supports:
 * 1. Authenticated Supabase login (`GET / POST /api/v1/portal/subscriptions`)
 *    listing all licenses matching the user's verified email or GitHub handle.
 * 2. Receipt paymentId lookup (`POST /api/v1/license/lookup`) for customers
 *    without logging in.
 */

import {
  deliverLicense,
  getLicenseById,
  getLicenseByPaymentId,
} from "./license-registry.js";
import { getUserSubscriptions, recordTelemetryEvent } from "./subscription-telemetry.js";
import { verifySupabaseUserToken } from "./supabase-auth.js";

function publicView(record) {
  if (!record) return null;
  return {
    licenseId: record.licenseId,
    plan: record.plan,
    tier: record.tier || record.plan,
    seats: record.seats,
    orgId: record.orgId,
    status: record.status,
    issuedAt: record.issuedAt,
    expiresAt: record.expiresAt,
    revokedAt: record.revokedAt || null,
    delivered: Boolean(record.delivered),
    agentShieldKey: record.status === "revoked" ? null : record.agentShieldKey,
    dbshieldKey: record.status === "revoked" ? null : record.dbshieldKey,
    licenseJwt: record.status === "revoked" ? null : record.licenseJwt,
    email: record.customerEmail,
    githubUsername: record.githubUsername || "",
    paymentId: record.paymentId,
  };
}

/**
 * Handle a portal lookup request.
 * Body: { paymentId, email?, redeliver?: boolean }
 * Returns { status, body } — never throws for expected failures.
 */
export async function handlePortalLookup({ env = {}, paymentId, email = "", redeliver = false } = {}) {
  const pid = String(paymentId || "").trim();
  if (!pid) {
    return { status: 400, body: { found: false, error: "paymentId is required (see your Dodo receipt email)." } };
  }

  const record = await getLicenseByPaymentId(env, pid).catch(() => null);
  if (!record) {
    return {
      status: 404,
      body: {
        found: false,
        error: "No license found for that payment ID. Check the ID on your Dodo receipt, or contact security@ritualdev.in.",
      },
    };
  }

  // Optional email cross-check when supplied.
  const suppliedEmail = String(email || "").trim().toLowerCase();
  if (suppliedEmail && suppliedEmail !== String(record.customerEmail || "").toLowerCase()) {
    return {
      status: 403,
      body: { found: false, error: "Email does not match the license on file for this payment ID." },
    };
  }

  let redelivered = false;
  if (redeliver && record.status !== "revoked") {
    redelivered = await deliverLicense(record, env).catch(() => false);
  }

  await recordTelemetryEvent({
    env,
    eventType: redeliver ? "portal.redeliver" : "portal.lookup",
    category: "portal",
    actor: suppliedEmail || record.customerEmail || "portal-user",
    status: "ok",
    tier: record.tier || record.plan,
    paymentId: pid,
    summary: redeliver
      ? `Re-delivered license ${record.licenseId} via receipt lookup`
      : `Looked up license ${record.licenseId} via receipt ID`,
  }).catch(() => {});

  return { status: 200, body: { found: true, redelivered, license: publicView(record) } };
}

/**
 * Lists all subscriptions/licenses belonging to the authenticated Supabase user.
 */
export async function handleAuthenticatedPortalList({
  env = {},
  store,
  token = "",
  fetchImpl = fetch,
  country = "",
} = {}) {
  const auth = await verifySupabaseUserToken({ token, env, fetchImpl });
  if (!auth.authenticated) {
    return { status: auth.status, body: { authenticated: false, error: auth.error } };
  }

  const { user } = auth;
  const subscriptions = await getUserSubscriptions({
    env,
    store,
    email: user.email,
    emailVerified: user.emailVerified,
    githubUsername: user.githubUsername,
    hasVerifiedGitHubIdentity: user.hasVerifiedGitHubIdentity,
  });

  await recordTelemetryEvent({
    env,
    store,
    eventType: "portal.login",
    category: "portal",
    actor: user.email || user.githubUsername || user.id,
    status: "ok",
    country,
    summary: `Customer signed in (${user.provider}) — ${subscriptions.length} license(s) matched`,
    metadata: {
      provider: user.provider,
      matchedCount: subscriptions.length,
    },
  }).catch(() => {});

  return {
    status: 200,
    body: {
      authenticated: true,
      user: {
        id: user.id,
        email: user.email,
        emailVerified: user.emailVerified,
        githubUsername: user.githubUsername,
        hasVerifiedGitHubIdentity: user.hasVerifiedGitHubIdentity,
        provider: user.provider,
        name: user.name,
        avatarUrl: user.avatarUrl,
      },
      subscriptions,
    },
  };
}

/**
 * Re-delivers a specific license email for the authenticated owner.
 */
export async function handleAuthenticatedPortalRedeliver({
  env = {},
  store,
  token = "",
  licenseId = "",
  fetchImpl = fetch,
} = {}) {
  const auth = await verifySupabaseUserToken({ token, env, fetchImpl });
  if (!auth.authenticated) {
    return { status: auth.status, body: { ok: false, error: auth.error } };
  }

  const lid = String(licenseId || "").trim();
  if (!lid) {
    return { status: 400, body: { ok: false, error: "licenseId is required." } };
  }

  const record = await getLicenseById(env, lid, store).catch(() => null);
  if (!record) {
    return { status: 404, body: { ok: false, error: "License not found." } };
  }

  const { user } = auth;
  const emailMatch =
    Boolean(user.email && user.emailVerified) &&
    String(record.customerEmail || "").toLowerCase() === user.email.toLowerCase();
  const ghMatch =
    Boolean(user.githubUsername && user.hasVerifiedGitHubIdentity) &&
    String(record.githubUsername || "").toLowerCase() === user.githubUsername.toLowerCase();

  if (!emailMatch && !ghMatch) {
    return { status: 403, body: { ok: false, error: "You do not own this license." } };
  }
  if (record.status === "revoked") {
    return { status: 400, body: { ok: false, error: "Cannot re-deliver a revoked license." } };
  }

  const redelivered = await deliverLicense(record, env).catch(() => false);
  await recordTelemetryEvent({
    env,
    store,
    eventType: "portal.redeliver",
    category: "portal",
    actor: user.email || user.githubUsername || user.id,
    status: redelivered ? "ok" : "warn",
    tier: record.tier || record.plan,
    paymentId: record.paymentId,
    summary: `Authenticated re-delivery for ${record.licenseId} (${redelivered ? "sent" : "email provider skipped/unavailable"})`,
  }).catch(() => {});

  return { status: 200, body: { ok: true, redelivered, license: publicView(record) } };
}
