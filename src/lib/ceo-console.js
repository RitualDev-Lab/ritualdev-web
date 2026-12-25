/**
 * CEO Telemetry Console & Public Client Telemetry Beacon handlers.
 */

import { getCeoDashboardData, recordTelemetryEvent } from "./subscription-telemetry.js";
import { isCeoUser, verifySupabaseUserToken } from "./supabase-auth.js";

const ALLOWED_CLIENT_EVENTS = new Set([
  "checkout.initiated",
  "portal.viewed",
  "auth.signed_in",
  "device.page_viewed",
]);

/**
 * Handles authenticated CEO overview requests (`GET /api/v1/ceo/overview`).
 */
export async function handleCeoOverview({
  env = {},
  store,
  token = "",
  status = "all",
  category = "all",
  search = "",
  fetchImpl = fetch,
} = {}) {
  const auth = await verifySupabaseUserToken({ token, env, fetchImpl });
  if (!auth.authenticated) {
    return { status: auth.status, body: { authorized: false, error: auth.error } };
  }

  const { user } = auth;
  if (!isCeoUser(user, env)) {
    return {
      status: 403,
      body: {
        authorized: false,
        error: "Access denied. This account is not on the CEO allowlist.",
        signedInAs: {
          email: user.email,
          githubUsername: user.githubUsername,
          provider: user.provider,
        },
      },
    };
  }

  const dashboard = await getCeoDashboardData({
    env,
    store,
    statusFilter: status,
    categoryFilter: category,
    search,
  });

  return {
    status: 200,
    body: {
      authorized: true,
      ceo: {
        id: user.id,
        name: user.name,
        email: user.email,
        githubUsername: user.githubUsername,
        provider: user.provider,
        avatarUrl: user.avatarUrl,
      },
      ...dashboard,
    },
  };
}

/**
 * Handles allowlisted UI telemetry beacons (`POST /api/v1/telemetry/track`).
 */
export async function handleTelemetryTrack({
  env = {},
  store,
  body = {},
  country = "",
} = {}) {
  const eventType = String(body?.eventType || "").trim();
  if (!ALLOWED_CLIENT_EVENTS.has(eventType)) {
    return { status: 400, body: { ok: false, error: "Unsupported eventType." } };
  }

  const actor = String(body?.email || body?.githubUsername || body?.actor || "anonymous").slice(0, 140);
  const tier = String(body?.tier || "").slice(0, 80);
  const summary = String(body?.summary || `${eventType}${tier ? ` (${tier})` : ""}`).slice(0, 280);
  const metadata = body?.metadata && typeof body.metadata === "object" ? body.metadata : {};

  const event = await recordTelemetryEvent({
    env,
    store,
    eventType,
    category: eventType.split(".")[0],
    actor,
    status: "ok",
    tier,
    country,
    summary,
    metadata,
  });

  return { status: 200, body: { ok: true, id: event.id } };
}
