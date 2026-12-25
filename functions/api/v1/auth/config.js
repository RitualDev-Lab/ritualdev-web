import { resolveSupabaseServerConfig } from "../../../../src/lib/supabase-auth.js";

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=300",
    },
  });
}

export async function onRequestGet(context) {
  const cfg = resolveSupabaseServerConfig(context.env || {});
  if (!cfg.url || !cfg.anonKey) {
    return json(200, { configured: false, url: "", anonKey: "" });
  }
  return json(200, {
    configured: true,
    url: cfg.url,
    anonKey: cfg.anonKey,
  });
}
