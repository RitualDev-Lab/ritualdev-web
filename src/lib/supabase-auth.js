/**
 * Shared Supabase Auth & CEO Authorization helpers for Cloudflare Pages Functions
 * and Node.js tests. Uses pure Web Fetch + Web Standards so it runs identically
 * on Cloudflare Workers and Node 22 without bundling Node-only SDKs.
 */

export function resolveSupabaseServerConfig(env = {}) {
  const url = String(
    env?.SUPABASE_URL ||
      env?.NEXT_PUBLIC_SUPABASE_URL ||
      process.env?.SUPABASE_URL ||
      process.env?.NEXT_PUBLIC_SUPABASE_URL ||
      ""
  )
    .trim()
    .replace(/\/+$/, "");

  const anonKey = String(
    env?.SUPABASE_ANON_KEY ||
      env?.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env?.SUPABASE_ANON_KEY ||
      process.env?.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      ""
  ).trim();

  const serviceRoleKey = String(
    env?.SUPABASE_SERVICE_ROLE_KEY || process.env?.SUPABASE_SERVICE_ROLE_KEY || ""
  ).trim();

  return {
    url,
    anonKey,
    serviceRoleKey,
    apiKey: serviceRoleKey || anonKey,
    configured: Boolean(url && (anonKey || serviceRoleKey)),
  };
}

export function extractBearerToken(requestOrHeaders) {
  if (!requestOrHeaders) return "";
  let authHeader = "";
  if (typeof requestOrHeaders.headers?.get === "function") {
    authHeader = requestOrHeaders.headers.get("authorization") || "";
  } else if (typeof requestOrHeaders.get === "function") {
    authHeader = requestOrHeaders.get("authorization") || "";
  } else if (typeof requestOrHeaders.authorization === "string") {
    authHeader = requestOrHeaders.authorization;
  } else if (typeof requestOrHeaders.Authorization === "string") {
    authHeader = requestOrHeaders.Authorization;
  }

  const trimmed = String(authHeader).trim();
  if (!trimmed.toLowerCase().startsWith("bearer ")) return "";
  return trimmed.slice(7).trim();
}

/**
 * Extracts verified identity claims from a Supabase Auth `/auth/v1/user` response.
 * Never trusts client-mutable `user_metadata` for GitHub handles or CEO roles.
 */
export function extractTrustedSupabaseIdentity(sbUser) {
  if (!sbUser || typeof sbUser !== "object") return null;

  const identities = Array.isArray(sbUser.identities) ? sbUser.identities : [];
  const ghIdentity = identities.find((item) => item?.provider === "github");
  const ghData = ghIdentity?.identity_data || {};

  const rawHandle =
    ghData.user_name ||
    ghData.preferred_username ||
    ghData.login ||
    (sbUser.app_metadata?.provider === "github" ? sbUser.app_metadata?.user_name : "") ||
    "";

  const githubUsername = String(rawHandle || "")
    .trim()
    .replace(/^@/, "")
    .toLowerCase();

  const email = String(sbUser.email || "")
    .trim()
    .toLowerCase();

  const emailVerified = Boolean(
    email &&
      (sbUser.email_confirmed_at ||
        sbUser.confirmed_at ||
        sbUser.user_metadata?.email_verified === true ||
        identities.some((id) => Boolean(id?.identity_data?.email_verified)))
  );

  const providers = Array.isArray(sbUser.app_metadata?.providers)
    ? sbUser.app_metadata.providers.map((p) => String(p).toLowerCase())
    : sbUser.app_metadata?.provider
      ? [String(sbUser.app_metadata.provider).toLowerCase()]
      : [];

  return {
    id: String(sbUser.id || ""),
    email,
    emailVerified,
    githubUsername,
    hasVerifiedGitHubIdentity: Boolean(githubUsername && ghIdentity),
    provider: String(sbUser.app_metadata?.provider || providers[0] || "email").toLowerCase(),
    providers,
    name:
      String(
        ghData.full_name ||
          ghData.name ||
          sbUser.user_metadata?.full_name ||
          sbUser.user_metadata?.name ||
          email.split("@")[0] ||
          "Member"
      ).trim() || "Member",
    avatarUrl: String(
      ghData.avatar_url || sbUser.user_metadata?.avatar_url || sbUser.user_metadata?.picture || ""
    ).trim(),
    appMetadata: sbUser.app_metadata && typeof sbUser.app_metadata === "object" ? sbUser.app_metadata : {},
  };
}

/**
 * Verifies a Supabase access token against Supabase Auth `/auth/v1/user`.
 */
export async function verifySupabaseUserToken({ token, env = {}, fetchImpl = fetch } = {}) {
  const jwt = String(token || "").trim();
  if (!jwt) {
    return { authenticated: false, status: 401, error: "Missing Bearer access token." };
  }

  const cfg = resolveSupabaseServerConfig(env);
  if (!cfg.configured) {
    return {
      authenticated: false,
      status: 503,
      error: "Supabase Auth is not configured on the server (set SUPABASE_URL and SUPABASE_ANON_KEY).",
    };
  }

  try {
    const res = await fetchImpl(`${cfg.url}/auth/v1/user`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${jwt}`,
        apikey: cfg.apiKey,
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      return {
        authenticated: false,
        status: 401,
        error: res.status === 401 || res.status === 403 ? "Invalid or expired Supabase session." : `Auth check failed (HTTP ${res.status}).`,
      };
    }

    const sbUser = await res.json();
    const user = extractTrustedSupabaseIdentity(sbUser);
    if (!user || !user.id) {
      return { authenticated: false, status: 401, error: "Supabase user payload missing id." };
    }

    return { authenticated: true, status: 200, user };
  } catch {
    return { authenticated: false, status: 502, error: "Unable to reach Supabase Auth service." };
  }
}

function parseAllowlist(raw) {
  return String(raw || "")
    .split(",")
    .map((item) => item.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
}

/**
 * Determines whether an authenticated Supabase user holds CEO/founder access.
 * Checks verified CEO_EMAILS, OAuth-verified CEO_GITHUB_HANDLES, and server-managed
 * Supabase `app_metadata.role` ("ceo" | "founder").
 */
export function isCeoUser(user, env = {}) {
  if (!user || !user.id) return false;

  const appRole = String(user.appMetadata?.role || "").toLowerCase();
  if (appRole === "ceo" || appRole === "founder") {
    return true;
  }

  const rawEmails = env?.CEO_EMAILS ?? process.env?.CEO_EMAILS ?? "";
  const rawHandles = env?.CEO_GITHUB_HANDLES ?? process.env?.CEO_GITHUB_HANDLES ?? "";

  const allowedEmails = parseAllowlist(rawEmails);
  const allowedHandles = parseAllowlist(rawHandles);

  // If neither allowlist env var is configured, fail closed to the founder's
  // verified GitHub OAuth identity only (never client-mutable metadata).
  const effectiveHandles =
    allowedEmails.length === 0 && allowedHandles.length === 0 ? ["divyanshujethi"] : allowedHandles;

  if (user.email && user.emailVerified && allowedEmails.includes(user.email.toLowerCase())) {
    return true;
  }

  if (
    user.githubUsername &&
    user.hasVerifiedGitHubIdentity &&
    effectiveHandles.includes(user.githubUsername.toLowerCase())
  ) {
    return true;
  }

  return false;
}
