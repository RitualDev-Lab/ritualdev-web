import { handleCeoOverview } from "../../../../src/lib/ceo-console.js";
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
  const url = new URL(context.request.url);
  const token = extractBearerToken(context.request);
  const status = url.searchParams.get("status") || "all";
  const category = url.searchParams.get("category") || "all";
  const search = url.searchParams.get("search") || "";

  const result = await handleCeoOverview({
    env: context.env || {},
    token,
    status,
    category,
    search,
  });
  return json(result.status, result.body);
}
