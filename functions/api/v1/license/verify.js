import {
  corsPreflightResponse,
  jsonResponse,
  methodNotAllowedResponse,
} from "../../../../src/lib/cf-webhook.js";
import { verifyLicenseJwt } from "../../../../src/lib/license-engine.js";
import { recordTelemetryEvent } from "../../../../src/lib/subscription-telemetry.js";

export async function onRequestOptions() {
  return corsPreflightResponse();
}

export async function onRequestGet() {
  return methodNotAllowedResponse();
}

export async function onRequestPost(context) {
  let body = {};
  try {
    body = await context.request.json();
  } catch {
    return jsonResponse({ valid: false, error: "Malformed JSON payload" }, 400);
  }

  const token = String(body?.token || body?.license_jwt || "").trim();
  if (!token) {
    return jsonResponse({ valid: false, error: "Missing required license token" }, 400);
  }

  const result = verifyLicenseJwt(token);
  await recordTelemetryEvent({
    env: context.env || {},
    eventType: result.valid ? "license.verified" : "license.verify_failed",
    category: "license",
    actor: result.payload?.sub || "cli-verifier",
    status: result.valid ? "ok" : "warn",
    tier: result.payload?.tier || "",
    country: context.request.cf?.country || "",
    summary: result.valid
      ? `Verified ${result.payload?.tier || "license"} JWT for ${result.payload?.sub || "member"}`
      : `Rejected license JWT verification: ${result.error || "invalid"}`,
  }).catch(() => {});
  return jsonResponse(result, result.valid ? 200 : 400);
}
