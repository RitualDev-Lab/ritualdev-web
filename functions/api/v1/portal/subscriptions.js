import {
  handleAuthenticatedPortalList,
  handleAuthenticatedPortalRedeliver,
} from "../../../../src/lib/license-portal.js";
import { extractBearerToken } from "../../../../src/lib/supabase-auth.js";

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export async function onRequestGet(context) {
  const token = extractBearerToken(context.request);
  const country = context.request.cf?.country || "";
  const result = await handleAuthenticatedPortalList({
    env: context.env || {},
    token,
    country,
  });
  return json(result.status, result.body);
}

export async function onRequestPost(context) {
  const token = extractBearerToken(context.request);
  let body = {};
  try {
    body = await context.request.json();
  } catch {
    return json(400, { ok: false, error: "Malformed JSON payload" });
  }

  const result = await handleAuthenticatedPortalRedeliver({
    env: context.env || {},
    token,
    licenseId: String(body?.licenseId || ""),
  });
  return json(result.status, result.body);
}
