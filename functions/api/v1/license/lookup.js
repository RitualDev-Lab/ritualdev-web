import { handlePortalLookup } from "../../../../src/lib/license-portal.js";

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export async function onRequestPost(context) {
  let body = {};
  try {
    body = await context.request.json();
  } catch {
    return json(400, { found: false, error: "Malformed JSON payload" });
  }

  const result = await handlePortalLookup({
    env: context.env || {},
    paymentId: String(body.paymentId || body.payment_id || ""),
    email: String(body.email || ""),
    redeliver: body.redeliver === true,
  });

  return json(result.status, result.body);
}

export async function onRequestGet() {
  return json(405, { found: false, error: "Method not allowed. Use POST." });
}
