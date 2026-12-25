import { handleTelemetryTrack } from "../../../../src/lib/ceo-console.js";

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export async function onRequestPost(context) {
  let body = {};
  try {
    body = await context.request.json();
  } catch {
    return json(400, { ok: false, error: "Malformed JSON payload" });
  }

  const country = context.request.cf?.country || "";
  const result = await handleTelemetryTrack({
    env: context.env || {},
    body,
    country,
  });
  return json(result.status, result.body);
}
