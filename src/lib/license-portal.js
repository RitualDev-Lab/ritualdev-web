/**
 * Customer license portal logic (Phase 3).
 *
 * A customer who lost their license email (or never received one) can
 * re-fetch their keys by entering the payment ID from their Dodo receipt
 * plus the email used at checkout. The payment ID is the credential —
 * it is long, unguessable, and already in the customer's possession —
 * so lookup never exposes licenses by email alone.
 */

import {
  deliverLicense,
  getLicenseByPaymentId,
} from "./license-registry.js";

function publicView(record) {
  if (!record) return null;
  return {
    licenseId: record.licenseId,
    plan: record.plan,
    seats: record.seats,
    orgId: record.orgId,
    status: record.status,
    issuedAt: record.issuedAt,
    expiresAt: record.expiresAt,
    agentShieldKey: record.status === "revoked" ? null : record.agentShieldKey,
    dbshieldKey: record.status === "revoked" ? null : record.dbshieldKey,
    licenseJwt: record.status === "revoked" ? null : record.licenseJwt,
    email: record.customerEmail,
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

  return { status: 200, body: { found: true, redelivered, license: publicView(record) } };
}
