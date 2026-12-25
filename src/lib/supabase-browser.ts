"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null = null;
let pendingInit: Promise<SupabaseClient | null> | null = null;

export function sanitizeNextPath(rawPath: string | null | undefined, fallback = "/portal/"): string {
  const val = String(rawPath || "").trim();
  if (!val || !val.startsWith("/") || val.startsWith("//") || val.includes("\\")) {
    return fallback;
  }
  return val;
}

async function resolvePublicSupabaseConfig(): Promise<{ url: string; anonKey: string } | null> {
  const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const envAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
  if (envUrl && envAnon) {
    return { url: envUrl, anonKey: envAnon };
  }

  try {
    const res = await fetch("/api/v1/auth/config", { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.configured && data?.url && data?.anonKey) {
      return { url: String(data.url), anonKey: String(data.anonKey) };
    }
  } catch {
    // Ignore runtime config lookup errors in static/offline environments.
  }
  return null;
}

export async function getSupabaseClient(): Promise<SupabaseClient | null> {
  if (typeof window === "undefined") return null;
  if (cachedClient) return cachedClient;
  if (!pendingInit) {
    pendingInit = resolvePublicSupabaseConfig().then((cfg) => {
      if (!cfg) return null;
      cachedClient = createClient(cfg.url, cfg.anonKey, {
        auth: {
          flowType: "pkce",
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
      return cachedClient;
    });
  }
  return pendingInit;
}

export async function signInWithOAuthProvider(
  provider: "github" | "google",
  nextPath = "/portal/"
): Promise<{ error?: string }> {
  const supabase = await getSupabaseClient();
  if (!supabase) {
    return { error: "Supabase Auth is not configured on this environment yet." };
  }

  const safeNext = sanitizeNextPath(nextPath, "/portal/");
  try {
    window.localStorage.setItem("ritualdev_auth_next", safeNext);
  } catch {
    // Ignore private-browsing storage errors.
  }

  const redirectTo = `${window.location.origin}/auth/callback/?next=${encodeURIComponent(safeNext)}`;
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      ...(provider === "github" ? { scopes: "read:user user:email" } : {}),
    },
  });

  return error ? { error: error.message } : {};
}

export async function signInWithEmailMagicLink(
  email: string,
  nextPath = "/portal/"
): Promise<{ error?: string }> {
  const supabase = await getSupabaseClient();
  if (!supabase) {
    return { error: "Supabase Auth is not configured on this environment yet." };
  }

  const safeNext = sanitizeNextPath(nextPath, "/portal/");
  try {
    window.localStorage.setItem("ritualdev_auth_next", safeNext);
  } catch {
    // Ignore private-browsing storage errors.
  }

  const redirectTo = `${window.location.origin}/auth/callback/?next=${encodeURIComponent(safeNext)}`;
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: redirectTo },
  });

  return error ? { error: error.message } : {};
}

export function trackTelemetryBeacon(
  eventType: "checkout.initiated" | "portal.viewed" | "auth.signed_in" | "device.page_viewed",
  payload: Record<string, unknown> = {}
) {
  if (typeof window === "undefined") return;
  try {
    const body = JSON.stringify({ eventType, ...payload });
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      navigator.sendBeacon("/api/v1/telemetry/track", blob);
      return;
    }
    fetch("/api/v1/telemetry/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Best-effort telemetry only.
  }
}
