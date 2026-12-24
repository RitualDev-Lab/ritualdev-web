import { jsonResponse, methodNotAllowedResponse } from "../../src/lib/cf-webhook.js";

export const SUPPORTER_WALL_KV_KEY = "supporter_messages_v1";

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}

export async function onRequestPost() {
  return methodNotAllowedResponse("GET, OPTIONS");
}

export async function onRequestGet(context) {
  try {
    const kv = context.env?.LICENSES_KV;
    if (!kv) {
      return jsonResponse({ messages: [] }, 200);
    }
    const raw = await kv.get(SUPPORTER_WALL_KV_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const messages = Array.isArray(parsed) ? parsed.slice(0, 24) : [];
    return jsonResponse({ messages }, 200);
  } catch (err) {
    console.warn("Donate messages fetch warning:", err);
    return jsonResponse({ messages: [] }, 200);
  }
}
