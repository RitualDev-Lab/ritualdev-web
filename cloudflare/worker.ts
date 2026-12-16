/**
 * RitualDev AgentShield + DBShield Cloud Control Plane
 * Runs 24x7 at $0/mo on Cloudflare Workers + D1 + KV + R2.
 *
 * Custom Domain:
 * - https://shield.ritualdev.in
 */

interface WorkerD1PreparedStatement {
  bind(...values: unknown[]): WorkerD1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run(): Promise<{ success: boolean }>;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
}

interface WorkerD1Database {
  prepare(query: string): WorkerD1PreparedStatement;
}

interface WorkerKVNamespace {
  get(key: string, type?: 'text'): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

interface WorkerR2Object {
  text(): Promise<string>;
  size: number;
  uploaded: Date;
}

interface WorkerR2Bucket {
  put(key: string, value: string, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<WorkerR2Object | null>;
}

export interface Env {
  SHIELD_DB: WorkerD1Database;
  SHIELD_KV: WorkerKVNamespace;
  LICENSES_KV?: WorkerKVNamespace;
  SHIELD_ARCHIVE: WorkerR2Bucket;
  DODO_WEBHOOK_SECRET?: string;
  POLICY_SIGNING_SECRET?: string;
  CONTROL_PLANE_ALLOWED_ORIGINS?: string;
  FREE_PLAN_EVENT_QUOTA?: string;
  TEAM_PLAN_EVENT_QUOTA?: string;
  ENTERPRISE_PLAN_EVENT_QUOTA?: string;
}

const encoder = new TextEncoder();

const DODO_UPGRADE_URLS = {
  team: 'https://checkout.dodopayments.com/buy/pdt_0NpjONLXnMYR9e2SUlYJt', // $19/mo Team
  enterprise: 'https://checkout.dodopayments.com/buy/pdt_0NpjONNytUpW7gzjoDlYW', // $49/mo Enterprise
};

const SECURITY_HEADERS: Record<string, string> = {
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

function corsHeaders(origin: string | null, env: Env): Record<string, string> {
  const allowedRaw =
    env.CONTROL_PLANE_ALLOWED_ORIGINS ||
    'https://ritualdev.in,https://www.ritualdev.in,https://agentshield.ritualdev.in,https://dbshield.ritualdev.in';
  const allowed = new Set(
    allowedRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
  const allowOrigin =
    origin && (allowed.has(origin) || origin.endsWith('.ritualdev.pages.dev') || origin.startsWith('http://localhost:'))
      ? origin
      : 'https://ritualdev.in';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-AgentShield-Org, X-DBShield-Org',
    'Access-Control-Expose-Headers': 'X-Shield-Signature, X-Shield-Key-Id',
    'Access-Control-Max-Age': '86400',
  };
}

function jsonResponse(
  data: unknown,
  status = 200,
  origin: string | null = null,
  env: Env = {} as Env,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...SECURITY_HEADERS,
      ...corsHeaders(origin, env),
      ...extraHeaders,
    },
  });
}

function rawJsonResponse(
  rawJson: string,
  status = 200,
  origin: string | null = null,
  env: Env = {} as Env,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(rawJson, {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...SECURITY_HEADERS,
      ...corsHeaders(origin, env),
      ...extraHeaders,
    },
  });
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function spkiDerToPem(der: ArrayBuffer): string {
  const b64 = bytesToBase64(new Uint8Array(der));
  const lines = b64.match(/.{1,64}/g) || [b64];
  return `-----BEGIN PUBLIC KEY-----\n${lines.join('\n')}\n-----END PUBLIC KEY-----`;
}

interface StoredSigningKeypair {
  keyId: string;
  privateJwk: JsonWebKey;
  publicKeyPem: string;
}

async function getOrCreatePolicySigningKeys(env: Env): Promise<StoredSigningKeypair> {
  const kvKey = 'system:policy_signing_keypair_v1';
  const existing = await env.SHIELD_KV.get(kvKey, 'text');
  if (existing) {
    try {
      const parsed = JSON.parse(existing) as StoredSigningKeypair;
      if (parsed.privateJwk && parsed.publicKeyPem && parsed.keyId) {
        return parsed;
      }
    } catch {
      // regenerate below if corrupted
    }
  }
  const pair = (await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  )) as CryptoKeyPair;
  const privateJwk = (await crypto.subtle.exportKey('jwk', pair.privateKey)) as JsonWebKey;
  const spkiDer = (await crypto.subtle.exportKey('spki', pair.publicKey)) as ArrayBuffer;
  const publicKeyPem = spkiDerToPem(spkiDer);
  const keyId = `shld_key_${(await sha256Hex(publicKeyPem)).slice(0, 12)}`;
  const stored: StoredSigningKeypair = { keyId, privateJwk, publicKeyPem };
  await env.SHIELD_KV.put(kvKey, JSON.stringify(stored));
  return stored;
}

async function signPolicyBody(
  bodyJson: string,
  env: Env,
): Promise<{ signature: string; keyId: string; publicKeyPem: string }> {
  const keys = await getOrCreatePolicySigningKeys(env);
  const privKey = await crypto.subtle.importKey(
    'jwk',
    keys.privateJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const sigBuf = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privKey,
    encoder.encode(bodyJson),
  );
  const sigB64 = bytesToBase64(new Uint8Array(sigBuf));
  return {
    signature: `ecdsa-p256-sha256=${sigB64}`,
    keyId: keys.keyId,
    publicKeyPem: keys.publicKeyPem,
  };
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomHex(bytesLen: number): string {
  const arr = new Uint8Array(bytesLen);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function sanitizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function base64ToBytes(b64: string): Uint8Array | null {
  try {
    let norm = b64.replace(/-/g, '+').replace(/_/g, '/');
    while (norm.length % 4 !== 0) norm += '=';
    const bin = atob(norm);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function verifyDodoSignature(
  rawBody: string,
  sigHeader: string | null,
  secret: string | undefined,
  headers: Headers,
): Promise<{ valid: boolean; statusCode?: number; error?: string }> {
  if (!secret) {
    return { valid: false, statusCode: 500, error: 'DODO_WEBHOOK_SECRET not configured (fail closed).' };
  }
  if (!sigHeader) {
    return { valid: false, statusCode: 401, error: 'Missing webhook-signature header.' };
  }
  const webhookId = headers.get('webhook-id')?.trim();
  const webhookTsRaw = headers.get('webhook-timestamp')?.trim();
  const tsNum = webhookTsRaw ? parseInt(webhookTsRaw, 10) : NaN;
  if (!webhookId || !webhookTsRaw || isNaN(tsNum)) {
    return { valid: false, statusCode: 401, error: 'Missing webhook-id or webhook-timestamp header.' };
  }
  if (Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
    return { valid: false, statusCode: 401, error: 'Webhook timestamp outside 5-minute tolerance.' };
  }
  const rawKeyBytes =
    secret.startsWith('whsec_') && /^[A-Za-z0-9+/=_-]+$/.test(secret.slice(6))
      ? base64ToBytes(secret.slice(6)) ?? encoder.encode(secret)
      : encoder.encode(secret);
  const cryptoKey = await crypto.subtle.importKey('raw', rawKeyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expectedSig = new Uint8Array(
    await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(`${webhookId}.${webhookTsRaw}.${rawBody}`)),
  );
  for (const part of sigHeader.trim().split(/\s+/)) {
    if (!part.startsWith('v1,')) continue;
    const provided = base64ToBytes(part.slice(3));
    if (provided && timingSafeEqualBytes(provided, expectedSig)) {
      return { valid: true };
    }
  }
  return { valid: false, statusCode: 401, error: 'Invalid Dodo webhook signature.' };
}

let schemaReady = false;
async function ensureSchema(db: WorkerD1Database): Promise<void> {
  if (schemaReady) return;
  const statements = [
    `CREATE TABLE IF NOT EXISTS orgs (
      org_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      plan TEXT NOT NULL DEFAULT 'free',
      token_hash TEXT NOT NULL,
      event_quota INTEGER NOT NULL DEFAULT 500,
      events_used INTEGER NOT NULL DEFAULT 0,
      dodo_payment_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS agent_policies (
      org_id TEXT PRIMARY KEY,
      policy_json TEXT NOT NULL,
      policy_version TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS agent_heartbeats (
      org_id TEXT NOT NULL,
      agent_id TEXT NOT NULL,
      runtime TEXT NOT NULL,
      hostname TEXT NOT NULL,
      compliance_score REAL NOT NULL DEFAULT 100,
      commands_blocked INTEGER NOT NULL DEFAULT 0,
      secrets_redacted INTEGER NOT NULL DEFAULT 0,
      quarantined INTEGER NOT NULL DEFAULT 0,
      last_seen_at TEXT NOT NULL,
      PRIMARY KEY (org_id, agent_id)
    )`,
    `CREATE TABLE IF NOT EXISTS incidents (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      product TEXT NOT NULL,
      agent_id TEXT,
      severity TEXT NOT NULL,
      category TEXT NOT NULL,
      summary TEXT NOT NULL,
      metadata_json TEXT,
      r2_key TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS dbshield_policies (
      org_id TEXT PRIMARY KEY,
      safety_tier TEXT NOT NULL DEFAULT 'STRICT',
      blocked_operations_json TEXT NOT NULL,
      protected_tables_json TEXT NOT NULL,
      require_approval_for_ddl INTEGER NOT NULL DEFAULT 1,
      max_rows_unfiltered INTEGER NOT NULL DEFAULT 1000,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS dbshield_approvals (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      requested_by TEXT NOT NULL,
      database_name TEXT NOT NULL,
      statement_preview TEXT NOT NULL,
      statement_hash TEXT NOT NULL,
      risk_level TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      decided_by TEXT,
      decided_at TEXT,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS r2_archives (
      archive_key TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      product TEXT NOT NULL,
      record_count INTEGER NOT NULL DEFAULT 1,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS enroll_tokens (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT 'default-device-token',
      token_hash TEXT NOT NULL,
      scope TEXT NOT NULL DEFAULT 'agent',
      revoked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      last_used_at TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS ctxguard_telemetry (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      sso_subject TEXT NOT NULL,
      scim_external_id TEXT,
      team TEXT NOT NULL,
      workspace TEXT NOT NULL,
      total_events INTEGER NOT NULL DEFAULT 0,
      raw_tokens INTEGER NOT NULL DEFAULT 0,
      kept_tokens INTEGER NOT NULL DEFAULT 0,
      saved_tokens INTEGER NOT NULL DEFAULT 0,
      usd_saved REAL NOT NULL DEFAULT 0,
      redactions INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS ctxguard_policies (
      org_id TEXT PRIMARY KEY,
      policy_toml TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
  ];
  for (const sql of statements) {
    await db.prepare(sql).run();
  }
  try {
    await db.prepare('ALTER TABLE orgs ADD COLUMN agent_token_hash TEXT').run();
  } catch {
    // column already exists
  }
  schemaReady = true;
}

interface OrgRow {
  org_id: string;
  name: string;
  email: string;
  plan: 'free' | 'team' | 'enterprise';
  token_hash: string;
  agent_token_hash?: string | null;
  event_quota: number;
  events_used: number;
  dodo_payment_id: string | null;
  created_at: string;
  updated_at: string;
}

function normalizeCustomPatternList(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 50)
    .map((item, idx) => {
      if (typeof item === 'string') {
        const s = item.trim();
        if (!s) return null;
        return {
          id: `blocked-${idx + 1}`,
          name: `Blocked Pattern ${idx + 1}`,
          category: 'generic',
          severity: 'high',
          regex: s,
        };
      }
      if (item && typeof item === 'object' && typeof (item as Record<string, unknown>).regex === 'string') {
        const obj = item as Record<string, unknown>;
        return {
          id: String(obj.id || `rule-${idx + 1}`).slice(0, 64),
          name: String(obj.name || obj.id || `Rule ${idx + 1}`).slice(0, 120),
          category: String(obj.category || 'generic'),
          severity: String(obj.severity || 'high'),
          regex: String(obj.regex).slice(0, 500),
          ...(obj.description ? { description: String(obj.description).slice(0, 300) } : {}),
        };
      }
      return null;
    })
    .filter(Boolean);
}

function defaultAgentPolicy(orgId: string, name?: string) {
  return {
    policyVersion: '2026.1.0',
    orgId,
    name: name || orgId,
    locked: true,
    allowlist: ['EXAMPLE_DUMMY_KEY'],
    blockedPatterns: [] as Array<Record<string, unknown>>,
    deniedCommands: [] as string[],
    entropyThreshold: 4.5,
    maskStyle: 'token',
    customPatterns: [] as Array<Record<string, unknown>>,
    enforceKernelSandbox: true,
    quarantineOnCanaryTrip: true,
    updatedAt: new Date().toISOString(),
  };
}

function defaultCtxGuardToml(): string {
  return [
    'redact_secrets = true',
    'enforce_sandbox = true',
    'cow_enabled = true',
    'sandbox_allow_network = false',
    'default_max_tokens = 2000',
    'allow_external_paths = false',
    'enforce_db_policy = true',
    'max_result_rows = 500',
    'shared_vault_enabled = true',
    'prefix_alignment = true',
    'adaptive_budget = true',
  ].join('\n');
}

function defaultDbShieldPolicy(orgId: string) {
  return {
    orgId,
    safetyTier: 'STRICT',
    blockedOperations: ['DROP', 'TRUNCATE', 'ALTER', 'DELETE_NO_WHERE', 'UPDATE_NO_WHERE'],
    protectedTables: ['users', 'payments', 'api_keys', 'audit_logs'],
    requireApprovalForDdl: true,
    maxRowsUnfiltered: 1000,
    updatedAt: new Date().toISOString(),
  };
}

function upgradeLinksForOrg(orgId: string, email?: string) {
  const buildUrl = (base: string, tier: string) => {
    const q = new URLSearchParams({
      quantity: '1',
      product_type: 'digital',
      shipping_required: 'false',
      'metadata.orgId': orgId,
      'metadata.product': 'control-plane',
      'metadata.tier': tier,
      return_url: `https://ritualdev.in/cloud/?upgraded=true&orgId=${encodeURIComponent(orgId)}&tier=${tier}`,
    });
    if (email) {
      q.set('email', email);
      q.set('customer_email', email);
    }
    return `${base}?${q.toString()}`;
  };
  return {
    team: buildUrl(DODO_UPGRADE_URLS.team, 'team'),
    enterprise: buildUrl(DODO_UPGRADE_URLS.enterprise, 'enterprise'),
  };
}

type AuthRole = 'admin' | 'agent';

async function authenticateOrg(
  request: Request,
  env: Env,
  explicitOrgId?: string,
): Promise<{ org?: OrgRow; role?: AuthRole; tokenId?: string; error?: string; status?: number }> {
  const auth = request.headers.get('Authorization') || '';
  const match = auth.match(/^Bearer\s+(.+)$/i);
  const rawToken = match?.[1]?.trim();
  if (!rawToken) {
    return { error: 'Missing Authorization: Bearer <token>', status: 401 };
  }
  const tokenHash = await sha256Hex(rawToken);
  const headerOrg =
    explicitOrgId ||
    request.headers.get('X-AgentShield-Org')?.trim() ||
    request.headers.get('X-DBShield-Org')?.trim();

  // 1. Check Admin token (orgs.token_hash)
  const adminRow = headerOrg
    ? await env.SHIELD_DB.prepare('SELECT * FROM orgs WHERE org_id = ? AND token_hash = ? LIMIT 1')
        .bind(headerOrg, tokenHash)
        .first<OrgRow>()
    : await env.SHIELD_DB.prepare('SELECT * FROM orgs WHERE token_hash = ? LIMIT 1')
        .bind(tokenHash)
        .first<OrgRow>();

  if (adminRow) {
    return { org: adminRow, role: 'admin' };
  }

  // 2. Check active Device/Enrollment token in enroll_tokens
  const enrollRow = headerOrg
    ? await env.SHIELD_DB.prepare(
        'SELECT id, org_id FROM enroll_tokens WHERE org_id = ? AND token_hash = ? AND revoked = 0 LIMIT 1',
      )
        .bind(headerOrg, tokenHash)
        .first<{ id: string; org_id: string }>()
    : await env.SHIELD_DB.prepare(
        'SELECT id, org_id FROM enroll_tokens WHERE token_hash = ? AND revoked = 0 LIMIT 1',
      )
        .bind(tokenHash)
        .first<{ id: string; org_id: string }>();

  if (enrollRow) {
    const orgRow = await env.SHIELD_DB.prepare('SELECT * FROM orgs WHERE org_id = ? LIMIT 1')
      .bind(enrollRow.org_id)
      .first<OrgRow>();
    if (orgRow) {
      await env.SHIELD_DB.prepare('UPDATE enroll_tokens SET last_used_at = ? WHERE id = ?')
        .bind(new Date().toISOString(), enrollRow.id)
        .run();
      return { org: orgRow, role: 'agent', tokenId: enrollRow.id };
    }
  }

  // 3. Fallback check legacy/single orgs.agent_token_hash if set
  const legacyAgentOrg = headerOrg
    ? await env.SHIELD_DB.prepare('SELECT * FROM orgs WHERE org_id = ? AND agent_token_hash = ? LIMIT 1')
        .bind(headerOrg, tokenHash)
        .first<OrgRow>()
    : await env.SHIELD_DB.prepare('SELECT * FROM orgs WHERE agent_token_hash = ? LIMIT 1')
        .bind(tokenHash)
        .first<OrgRow>();

  if (legacyAgentOrg) {
    return { org: legacyAgentOrg, role: 'agent' };
  }

  return { error: 'Invalid organization credentials or token mismatch', status: 401 };
}

function requireAdminRole(
  auth: { role?: AuthRole },
  origin: string | null,
  env: Env,
): Response | null {
  if (auth.role !== 'admin') {
    return jsonResponse(
      {
        success: false,
        error: 'Forbidden: Admin token required. Read-only agent enrollment tokens cannot perform administrative actions.',
        requiredRole: 'admin',
        currentRole: auth.role || 'unknown',
      },
      403,
      origin,
      env,
    );
  }
  return null;
}

async function checkAndIncrementQuota(
  org: OrgRow,
  env: Env,
): Promise<{ allowed: boolean; upgradeUrls?: Record<string, string> }> {
  if (org.events_used >= org.event_quota) {
    return { allowed: false, upgradeUrls: upgradeLinksForOrg(org.org_id, org.email) };
  }
  await env.SHIELD_DB.prepare('UPDATE orgs SET events_used = events_used + 1, updated_at = ? WHERE org_id = ?')
    .bind(new Date().toISOString(), org.org_id)
    .run();
  return { allowed: true };
}

async function readJsonBody(request: Request, maxBytes = 256 * 1024): Promise<Record<string, any>> {
  const text = await request.text();
  if (encoder.encode(text).byteLength > maxBytes) {
    throw new Error(`Payload exceeds ${maxBytes} bytes`);
  }
  return text ? (JSON.parse(text) as Record<string, any>) : {};
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('origin');
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin, env) });
    }

    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

    try {
      await ensureSchema(env.SHIELD_DB);

      // 1. Health & service discovery
      if ((pathname === '/api/v1/health' || pathname === '/healthz' || pathname === '/') && request.method === 'GET') {
        return jsonResponse(
          {
            status: 'healthy',
            service: 'RitualDev AgentShield & DBShield Cloud Control Plane',
            version: '1.0.0',
            storage: { d1: 'ritualdev-control-plane', kv: 'SHIELD_KV', r2: 'ritualdev-shield-archive' },
            endpoints: {
              register: 'POST /api/v1/orgs/register',
              me: 'GET /api/v1/orgs/me',
              tokens: 'GET /api/v1/orgs/tokens',
              rotateTokens: 'POST /api/v1/orgs/tokens/rotate',
              policyPublicKey: 'GET /api/v1/policies/public-key',
              agentPolicy: 'GET|PUT /api/v1/policies/:orgId',
              heartbeat: 'POST /api/v1/telemetry/heartbeat',
              incident: 'POST /api/v1/telemetry/incident',
              ctxguardIngest: 'POST /api/v1/telemetry/ingest',
              ctxguardPolicy: 'GET|PUT /api/v1/ctxguard/policies/:orgId',
              overview: 'GET /api/v1/overview',
              incidents: 'GET /api/v1/incidents',
              dbshieldPolicy: 'GET|PUT /api/v1/dbshield/policies/:orgId',
              dbshieldApprovals: 'GET|POST /api/v1/dbshield/approvals',
              dbshieldDecision: 'POST /api/v1/dbshield/approvals/:id/decision',
              dbshieldAudit: 'POST /api/v1/dbshield/audit',
              complianceArchive: 'GET|POST /api/v1/compliance/archives',
              dodoWebhook: 'POST /api/v1/webhooks/dodo',
            },
          },
          200,
          origin,
          env,
        );
      }

      // 1b. Public verification key for signed policies (X-Shield-Signature)
      if (pathname === '/api/v1/policies/public-key' && request.method === 'GET') {
        const keys = await getOrCreatePolicySigningKeys(env);
        return jsonResponse(
          {
            success: true,
            algorithm: 'ecdsa-p256-sha256',
            keyId: keys.keyId,
            publicKeyPem: keys.publicKeyPem,
          },
          200,
          origin,
          env,
        );
      }

      // 2. Self-serve Free Workspace Signup
      if (pathname === '/api/v1/orgs/register' && request.method === 'POST') {
        const body = await readJsonBody(request, 16 * 1024);
        const name = String(body.name || body.orgName || '').trim().slice(0, 80);
        const email = String(body.email || '').trim().toLowerCase().slice(0, 140);
        if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return jsonResponse({ success: false, error: 'Valid workspace name and work email are required.' }, 400, origin, env);
        }

        const requestedSlug = sanitizeSlug(String(body.orgId || name)) || 'workspace';
        const orgId = `${requestedSlug}-${randomHex(3)}`;
        const apiToken = `shld_live_${randomHex(20)}`;
        const tokenHash = await sha256Hex(apiToken);
        const enrollToken = `shld_dev_${randomHex(20)}`;
        const enrollTokenHash = await sha256Hex(enrollToken);
        const enrollTokenId = `enr_${randomHex(8)}`;
        const now = new Date().toISOString();
        const freeQuota = Number(env.FREE_PLAN_EVENT_QUOTA || 500);

        await env.SHIELD_DB.prepare(
          'INSERT INTO orgs (org_id, name, email, plan, token_hash, agent_token_hash, event_quota, events_used, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)',
        )
          .bind(orgId, name, email, 'free', tokenHash, enrollTokenHash, freeQuota, now, now)
          .run();

        await env.SHIELD_DB.prepare(
          'INSERT INTO enroll_tokens (id, org_id, label, token_hash, scope, revoked, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)',
        )
          .bind(enrollTokenId, orgId, 'default-device-token', enrollTokenHash, 'agent', now)
          .run();

        const aPolicy = defaultAgentPolicy(orgId, name);
        await env.SHIELD_DB.prepare(
          'INSERT INTO agent_policies (org_id, policy_json, policy_version, updated_at) VALUES (?, ?, ?, ?)',
        )
          .bind(orgId, JSON.stringify(aPolicy), aPolicy.policyVersion, now)
          .run();
        await env.SHIELD_KV.put(`policy:agentshield:${orgId}`, JSON.stringify(aPolicy));

        const dPolicy = defaultDbShieldPolicy(orgId);
        await env.SHIELD_DB.prepare(
          'INSERT INTO dbshield_policies (org_id, safety_tier, blocked_operations_json, protected_tables_json, require_approval_for_ddl, max_rows_unfiltered, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        )
          .bind(
            orgId,
            dPolicy.safetyTier,
            JSON.stringify(dPolicy.blockedOperations),
            JSON.stringify(dPolicy.protectedTables),
            1,
            dPolicy.maxRowsUnfiltered,
            now,
          )
          .run();
        await env.SHIELD_KV.put(`policy:dbshield:${orgId}`, JSON.stringify(dPolicy));

        const signingKeys = await getOrCreatePolicySigningKeys(env);

        return jsonResponse(
          {
            success: true,
            orgId,
            name,
            email,
            plan: 'free',
            eventQuota: freeQuota,
            apiToken,
            enrollToken,
            enrollTokenId,
            policyPublicKeyPem: signingKeys.publicKeyPem,
            policyKeyId: signingKeys.keyId,
            agentShieldEndpoint: 'https://shield.ritualdev.in',
            dbShieldEndpoint: 'https://shield.ritualdev.in',
            upgradeUrls: upgradeLinksForOrg(orgId, email),
            notice: 'Keep apiToken (admin) secret; deploy enrollToken (read-only agent) to developer laptops & CI.',
          },
          201,
          origin,
          env,
        );
      }

      // 3. Dodo Payments Webhook (Upgrade/Downgrade Org Plan)
      if ((pathname === '/api/v1/webhooks/dodo' || pathname === '/webhooks/dodo') && request.method === 'POST') {
        const rawBody = await request.text();
        const sigHeader =
          request.headers.get('webhook-signature') ||
          request.headers.get('x-dodo-signature') ||
          request.headers.get('signature');
        const sigCheck = await verifyDodoSignature(rawBody, sigHeader, env.DODO_WEBHOOK_SECRET, request.headers);
        if (!sigCheck.valid) {
          return jsonResponse({ success: false, error: sigCheck.error }, sigCheck.statusCode || 401, origin, env);
        }

        const payload = JSON.parse(rawBody || '{}') as Record<string, any>;
        const eventType = String(payload.type || payload.event_type || 'unknown');
        const data = (payload.data || {}) as Record<string, any>;
        const eventId = String(payload.id || payload.event_id || request.headers.get('webhook-id') || '');
        if (eventId) {
          const seen = await env.SHIELD_KV.get(`dodo_evt:${eventId}`, 'text');
          if (seen) {
            return jsonResponse({ success: false, error: `Duplicate webhook event ${eventId}` }, 409, origin, env);
          }
        }

        const meta = (data.metadata || {}) as Record<string, any>;
        const custMeta = (data.customer?.metadata || {}) as Record<string, any>;
        const orgId = String(meta.orgId || meta.org_id || custMeta.orgId || '').trim();
        const email = String(data.customer?.email || '').trim().toLowerCase();
        const tierRaw = String(meta.tier || custMeta.tier || '').toLowerCase();
        const productId = String(data.product_id || '');
        const plan: 'team' | 'enterprise' =
          tierRaw.includes('enterprise') || productId === 'pdt_0NpjONNytUpW7gzjoDlYW' ? 'enterprise' : 'team';

        if (!orgId && !email) {
          return jsonResponse({ success: false, error: 'Missing metadata.orgId or customer email' }, 422, origin, env);
        }
        if (eventId) {
          await env.SHIELD_KV.put(`dodo_evt:${eventId}`, new Date().toISOString(), { expirationTtl: 60 * 60 * 24 * 30 });
        }

        const targetOrg = orgId
          ? await env.SHIELD_DB.prepare('SELECT * FROM orgs WHERE org_id = ? LIMIT 1').bind(orgId).first<OrgRow>()
          : await env.SHIELD_DB.prepare('SELECT * FROM orgs WHERE email = ? ORDER BY created_at DESC LIMIT 1')
              .bind(email)
              .first<OrgRow>();

        if (!targetOrg) {
          return jsonResponse({ success: true, eventType, acknowledged: true, note: 'No matching cloud org yet' }, 200, origin, env);
        }

        const now = new Date().toISOString();
        if (eventType === 'payment.succeeded' || eventType === 'subscription.active' || eventType === 'subscription.renewed') {
          const newQuota =
            plan === 'enterprise'
              ? Number(env.ENTERPRISE_PLAN_EVENT_QUOTA || 1000000)
              : Number(env.TEAM_PLAN_EVENT_QUOTA || 50000);
          await env.SHIELD_DB.prepare(
            'UPDATE orgs SET plan = ?, event_quota = ?, dodo_payment_id = ?, updated_at = ? WHERE org_id = ?',
          )
            .bind(plan, newQuota, String(data.payment_id || data.subscription_id || ''), now, targetOrg.org_id)
            .run();
          return jsonResponse(
            { success: true, eventType, orgId: targetOrg.org_id, plan, eventQuota: newQuota },
            200,
            origin,
            env,
          );
        }

        if (
          eventType === 'subscription.cancelled' ||
          eventType === 'subscription.expired' ||
          eventType === 'refund.succeeded' ||
          eventType === 'payment.refunded'
        ) {
          const freeQuota = Number(env.FREE_PLAN_EVENT_QUOTA || 500);
          await env.SHIELD_DB.prepare('UPDATE orgs SET plan = ?, event_quota = ?, updated_at = ? WHERE org_id = ?')
            .bind('free', freeQuota, now, targetOrg.org_id)
            .run();
          return jsonResponse({ success: true, eventType, orgId: targetOrg.org_id, plan: 'free', eventQuota: freeQuota }, 200, origin, env);
        }

        return jsonResponse({ success: true, eventType, message: 'Acknowledged' }, 200, origin, env);
      }

      // 4. Org Profile, Role & Usage Quota
      if (pathname === '/api/v1/orgs/me' && request.method === 'GET') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const [archivesRes, tokensRes, signingKeys] = await Promise.all([
          env.SHIELD_DB.prepare(
            'SELECT archive_key, product, record_count, size_bytes, created_at FROM r2_archives WHERE org_id = ? ORDER BY created_at DESC LIMIT 20',
          )
            .bind(auth.org.org_id)
            .all(),
          auth.role === 'admin'
            ? env.SHIELD_DB.prepare(
                'SELECT id, label, scope, revoked, created_at, last_used_at FROM enroll_tokens WHERE org_id = ? ORDER BY created_at DESC LIMIT 20',
              )
                .bind(auth.org.org_id)
                .all()
            : Promise.resolve({ results: [] }),
          getOrCreatePolicySigningKeys(env),
        ]);
        return jsonResponse(
          {
            success: true,
            orgId: auth.org.org_id,
            name: auth.org.name,
            email: auth.org.email,
            role: auth.role || 'admin',
            plan: auth.org.plan,
            eventsUsed: auth.org.events_used,
            eventQuota: auth.org.event_quota,
            policyPublicKeyPem: signingKeys.publicKeyPem,
            policyKeyId: signingKeys.keyId,
            enrollTokens: auth.role === 'admin' ? tokensRes.results || [] : undefined,
            upgradeUrls: auth.role === 'admin' ? upgradeLinksForOrg(auth.org.org_id, auth.org.email) : undefined,
            archives: archivesRes.results || [],
          },
          200,
          origin,
          env,
        );
      }

      // 4b. Token Listing & Rotation (Admin-only)
      if (pathname === '/api/v1/orgs/tokens' && request.method === 'GET') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const denied = requireAdminRole(auth, origin, env);
        if (denied) return denied;
        const rows = await env.SHIELD_DB.prepare(
          'SELECT id, label, scope, revoked, created_at, last_used_at FROM enroll_tokens WHERE org_id = ? ORDER BY created_at DESC LIMIT 50',
        )
          .bind(auth.org.org_id)
          .all();
        return jsonResponse({ success: true, orgId: auth.org.org_id, tokens: rows.results || [] }, 200, origin, env);
      }

      if (pathname === '/api/v1/orgs/tokens/rotate' && request.method === 'POST') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const denied = requireAdminRole(auth, origin, env);
        if (denied) return denied;

        const body = await readJsonBody(request, 8 * 1024);
        const target = String(body.target || 'agent').toLowerCase();
        if (target !== 'admin' && target !== 'agent' && target !== 'both') {
          return jsonResponse({ success: false, error: 'target must be "admin", "agent", or "both"' }, 400, origin, env);
        }
        const label = String(body.label || 'device-enroll-token').trim().slice(0, 64) || 'device-enroll-token';
        const revokePrevious = body.revokePrevious !== false;
        const now = new Date().toISOString();

        const result: Record<string, unknown> = {
          success: true,
          orgId: auth.org.org_id,
          rotatedAt: now,
        };

        if (target === 'admin' || target === 'both') {
          const nextAdminToken = `shld_live_${randomHex(20)}`;
          const nextAdminHash = await sha256Hex(nextAdminToken);
          await env.SHIELD_DB.prepare('UPDATE orgs SET token_hash = ?, updated_at = ? WHERE org_id = ?')
            .bind(nextAdminHash, now, auth.org.org_id)
            .run();
          result.apiToken = nextAdminToken;
        }

        if (target === 'agent' || target === 'both') {
          if (revokePrevious) {
            await env.SHIELD_DB.prepare('UPDATE enroll_tokens SET revoked = 1 WHERE org_id = ? AND revoked = 0')
              .bind(auth.org.org_id)
              .run();
          }
          const nextEnrollToken = `shld_dev_${randomHex(20)}`;
          const nextEnrollHash = await sha256Hex(nextEnrollToken);
          const enrollTokenId = `enr_${randomHex(8)}`;
          await env.SHIELD_DB.prepare(
            'INSERT INTO enroll_tokens (id, org_id, label, token_hash, scope, revoked, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)',
          )
            .bind(enrollTokenId, auth.org.org_id, label, nextEnrollHash, 'agent', now)
            .run();
          await env.SHIELD_DB.prepare('UPDATE orgs SET agent_token_hash = ?, updated_at = ? WHERE org_id = ?')
            .bind(nextEnrollHash, now, auth.org.org_id)
            .run();
          result.enrollToken = nextEnrollToken;
          result.enrollTokenId = enrollTokenId;
          result.label = label;
        }

        return jsonResponse(result, 200, origin, env);
      }

      // 5. AgentShield Policy Sync (matches src/remote-policy.ts GET /api/v1/policies/:orgId)
      const policyMatch = pathname.match(/^\/api\/v1\/policies\/([^/]+)$/);
      if (policyMatch) {
        const targetOrgId = decodeURIComponent(policyMatch[1]);
        const auth = await authenticateOrg(request, env, targetOrgId);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);

        if (request.method === 'GET') {
          const cached = await env.SHIELD_KV.get(`policy:agentshield:${targetOrgId}`, 'text');
          let policy: Record<string, unknown>;
          if (cached) {
            policy = { ...defaultAgentPolicy(targetOrgId, auth.org.name), ...JSON.parse(cached) };
          } else {
            const row = await env.SHIELD_DB.prepare('SELECT policy_json FROM agent_policies WHERE org_id = ? LIMIT 1')
              .bind(targetOrgId)
              .first<{ policy_json: string }>();
            policy = row
              ? { ...defaultAgentPolicy(targetOrgId, auth.org.name), ...JSON.parse(row.policy_json) }
              : defaultAgentPolicy(targetOrgId, auth.org.name);
          }
          const bodyJson = JSON.stringify(policy, null, 2);
          const signed = await signPolicyBody(bodyJson, env);
          return rawJsonResponse(bodyJson, 200, origin, env, {
            'X-Shield-Signature': signed.signature,
            'X-Shield-Key-Id': signed.keyId,
          });
        }

        if (request.method === 'PUT') {
          const denied = requireAdminRole(auth, origin, env);
          if (denied) return denied;

          const body = await readJsonBody(request);
          const now = new Date().toISOString();
          const currentRow = await env.SHIELD_DB.prepare('SELECT policy_json FROM agent_policies WHERE org_id = ? LIMIT 1')
            .bind(targetOrgId)
            .first<{ policy_json: string }>();
          const current = currentRow
            ? { ...defaultAgentPolicy(targetOrgId, auth.org.name), ...JSON.parse(currentRow.policy_json) }
            : defaultAgentPolicy(targetOrgId, auth.org.name);
          const next = {
            ...current,
            locked: typeof body.locked === 'boolean' ? body.locked : current.locked,
            allowlist: Array.isArray(body.allowlist) ? body.allowlist.map(String).slice(0, 200) : current.allowlist,
            blockedPatterns:
              body.blockedPatterns !== undefined ? normalizeCustomPatternList(body.blockedPatterns) : current.blockedPatterns,
            deniedCommands: Array.isArray(body.deniedCommands)
              ? body.deniedCommands.map((s) => String(s).trim()).filter(Boolean).slice(0, 100)
              : current.deniedCommands,
            entropyThreshold:
              typeof body.entropyThreshold === 'number' && Number.isFinite(body.entropyThreshold)
                ? Math.min(8, Math.max(1, body.entropyThreshold))
                : current.entropyThreshold,
            maskStyle:
              body.maskStyle === 'hash' || body.maskStyle === 'asterisk' || body.maskStyle === 'token'
                ? body.maskStyle
                : current.maskStyle,
            customPatterns:
              body.customPatterns !== undefined ? normalizeCustomPatternList(body.customPatterns) : current.customPatterns,
            enforceKernelSandbox:
              typeof body.enforceKernelSandbox === 'boolean' ? body.enforceKernelSandbox : current.enforceKernelSandbox,
            quarantineOnCanaryTrip:
              typeof body.quarantineOnCanaryTrip === 'boolean' ? body.quarantineOnCanaryTrip : current.quarantineOnCanaryTrip,
            policyVersion: String(body.policyVersion || current.policyVersion || '2026.1.0'),
            updatedAt: now,
          };
          await env.SHIELD_DB.prepare(
            'INSERT OR REPLACE INTO agent_policies (org_id, policy_json, policy_version, updated_at) VALUES (?, ?, ?, ?)',
          )
            .bind(targetOrgId, JSON.stringify(next), next.policyVersion, now)
            .run();
          await env.SHIELD_KV.put(`policy:agentshield:${targetOrgId}`, JSON.stringify(next));
          const bodyJson = JSON.stringify(next, null, 2);
          const signed = await signPolicyBody(bodyJson, env);
          return rawJsonResponse(bodyJson, 200, origin, env, {
            'X-Shield-Signature': signed.signature,
            'X-Shield-Key-Id': signed.keyId,
          });
        }
      }

      // 6. AgentShield Heartbeat
      if (pathname === '/api/v1/telemetry/heartbeat' && request.method === 'POST') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const quota = await checkAndIncrementQuota(auth.org, env);
        if (!quota.allowed) {
          return jsonResponse({ success: false, error: 'Monthly free-tier event quota reached', upgradeUrls: quota.upgradeUrls }, 402, origin, env);
        }
        const body = await readJsonBody(request);
        const agentId = String(body.agentId || 'default-agent').slice(0, 80);
        const runtime = String(body.agentRuntime || body.runtime || 'cli').slice(0, 40);
        const hostname = String(body.hostname || 'unknown').slice(0, 80);
        const score = Number(body.complianceScore ?? 100);
        const blocked = Number(body.totalCommandsBlocked ?? 0);
        const redacted = Number(body.totalSecretsRedacted ?? 0);
        const quarantined = body.quarantined ? 1 : 0;
        const now = new Date().toISOString();

        await env.SHIELD_DB.prepare(
          `INSERT OR REPLACE INTO agent_heartbeats
           (org_id, agent_id, runtime, hostname, compliance_score, commands_blocked, secrets_redacted, quarantined, last_seen_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
          .bind(auth.org.org_id, agentId, runtime, hostname, score, blocked, redacted, quarantined, now)
          .run();

        return jsonResponse({ success: true, orgId: auth.org.org_id, agentId, timestamp: now }, 200, origin, env);
      }

      // 7. AgentShield Incident Ingest (+ R2 Immutable Archive)
      if (pathname === '/api/v1/telemetry/incident' && request.method === 'POST') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const quota = await checkAndIncrementQuota(auth.org, env);
        if (!quota.allowed) {
          return jsonResponse({ success: false, error: 'Monthly free-tier event quota reached', upgradeUrls: quota.upgradeUrls }, 402, origin, env);
        }
        const body = await readJsonBody(request);
        const id = `inc_${Date.now()}_${randomHex(4)}`;
        const now = new Date().toISOString();
        const r2Key = `orgs/${auth.org.org_id}/agentshield/${now.slice(0, 10)}/${id}.json`;
        const record = {
          id,
          orgId: auth.org.org_id,
          product: 'agentshield',
          agentId: String(body.agentId || 'cli').slice(0, 80),
          severity: String(body.severity || 'high').slice(0, 20),
          category: String(body.ruleCategory || body.category || 'policy-violation').slice(0, 60),
          summary: String(body.reason || body.summary || 'Blocked unsafe action').slice(0, 400),
          metadata: body.metadata || {},
          timestamp: now,
        };
        const recordJson = JSON.stringify(record);
        await env.SHIELD_ARCHIVE.put(r2Key, recordJson, { httpMetadata: { contentType: 'application/json' } });
        await env.SHIELD_DB.prepare(
          'INSERT INTO incidents (id, org_id, product, agent_id, severity, category, summary, metadata_json, r2_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )
          .bind(id, auth.org.org_id, 'agentshield', record.agentId, record.severity, record.category, record.summary, JSON.stringify(record.metadata), r2Key, now)
          .run();

        return jsonResponse({ success: true, id, r2Key, timestamp: now }, 201, origin, env);
      }

      // 7b. ctxguard Team Telemetry Ingest (+ Org ctxguard.toml Policy Delivery)
      if (pathname === '/api/v1/telemetry/ingest' && request.method === 'POST') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const quota = await checkAndIncrementQuota(auth.org, env);
        if (!quota.allowed) {
          return jsonResponse({ success: false, error: 'Monthly free-tier event quota reached', upgradeUrls: quota.upgradeUrls }, 402, origin, env);
        }

        const body = await readJsonBody(request);
        const id = `ctx_${Date.now()}_${randomHex(4)}`;
        const now = new Date().toISOString();
        const identity = (body.identity || {}) as Record<string, unknown>;
        const summary = (body.summary || {}) as Record<string, unknown>;
        const ssoSubject = String(identity.sso_subject || 'dev@local').slice(0, 140);
        const scimId = String(identity.scim_external_id || '').slice(0, 140);
        const team = String(identity.team || 'engineering').slice(0, 80);
        const workspace = String(body.workspace || 'default').slice(0, 120);
        const totalEvents = Number(summary.total_events || 0);
        const rawTokens = Number(summary.total_raw_tokens || 0);
        const keptTokens = Number(summary.total_kept_tokens || 0);
        const savedTokens = Number(summary.total_saved_tokens || Math.max(0, rawTokens - keptTokens));
        const usdSaved = Number(summary.estimated_usd_saved || 0);
        const redactions = Number(summary.total_redactions || 0);

        await env.SHIELD_DB.prepare(
          `INSERT INTO ctxguard_telemetry
           (id, org_id, sso_subject, scim_external_id, team, workspace, total_events, raw_tokens, kept_tokens, saved_tokens, usd_saved, redactions, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
          .bind(
            id,
            auth.org.org_id,
            ssoSubject,
            scimId,
            team,
            workspace,
            totalEvents,
            rawTokens,
            keptTokens,
            savedTokens,
            usdSaved,
            redactions,
            now,
          )
          .run();

        let policyToml = await env.SHIELD_KV.get(`policy:ctxguard:${auth.org.org_id}`, 'text');
        if (!policyToml) {
          const row = await env.SHIELD_DB.prepare('SELECT policy_toml FROM ctxguard_policies WHERE org_id = ? LIMIT 1')
            .bind(auth.org.org_id)
            .first<{ policy_toml: string }>();
          policyToml = row?.policy_toml || defaultCtxGuardToml();
        }

        return jsonResponse(
          {
            accepted: true,
            success: true,
            id,
            orgId: auth.org.org_id,
            org: auth.org.org_id,
            team,
            sso_subject: ssoSubject,
            policy_toml: policyToml,
            policy_url: `https://shield.ritualdev.in/api/v1/ctxguard/policies/${encodeURIComponent(auth.org.org_id)}`,
            timestamp: now,
          },
          202,
          origin,
          env,
        );
      }

      // 7c. ctxguard Org Policy TOML Sync
      const ctxPolicyMatch = pathname.match(/^\/api\/v1\/ctxguard\/policies\/([^/]+)$/);
      if (ctxPolicyMatch) {
        const targetOrgId = decodeURIComponent(ctxPolicyMatch[1]);
        const auth = await authenticateOrg(request, env, targetOrgId);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);

        if (request.method === 'GET') {
          let policyToml = await env.SHIELD_KV.get(`policy:ctxguard:${targetOrgId}`, 'text');
          let updatedAt = auth.org.updated_at;
          if (!policyToml) {
            const row = await env.SHIELD_DB.prepare('SELECT policy_toml, updated_at FROM ctxguard_policies WHERE org_id = ? LIMIT 1')
              .bind(targetOrgId)
              .first<{ policy_toml: string; updated_at: string }>();
            policyToml = row?.policy_toml || defaultCtxGuardToml();
            if (row?.updated_at) updatedAt = row.updated_at;
          }
          if (url.searchParams.get('format') === 'toml') {
            return new Response(policyToml, {
              status: 200,
              headers: { 'Content-Type': 'application/toml; charset=utf-8', ...SECURITY_HEADERS, ...corsHeaders(origin, env) },
            });
          }
          return jsonResponse({ success: true, orgId: targetOrgId, policy_toml: policyToml, updatedAt }, 200, origin, env);
        }

        if (request.method === 'PUT') {
          const denied = requireAdminRole(auth, origin, env);
          if (denied) return denied;
          const body = await readJsonBody(request);
          const policyToml = String(body.policy_toml || body.policyToml || '').trim();
          if (!policyToml || policyToml.length > 64 * 1024) {
            return jsonResponse({ success: false, error: 'Valid non-empty policy_toml is required' }, 400, origin, env);
          }
          const now = new Date().toISOString();
          await env.SHIELD_DB.prepare(
            'INSERT OR REPLACE INTO ctxguard_policies (org_id, policy_toml, updated_at) VALUES (?, ?, ?)',
          )
            .bind(targetOrgId, policyToml, now)
            .run();
          await env.SHIELD_KV.put(`policy:ctxguard:${targetOrgId}`, policyToml);
          return jsonResponse({ success: true, orgId: targetOrgId, policy_toml: policyToml, updatedAt: now }, 200, origin, env);
        }
      }

      // 8. Fleet Overview & Incidents List
      if (pathname === '/api/v1/overview' && request.method === 'GET') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const [agents, incidentsCount, pendingApprovals, archivesCount, ctxSummary] = await Promise.all([
          env.SHIELD_DB.prepare('SELECT * FROM agent_heartbeats WHERE org_id = ? ORDER BY last_seen_at DESC LIMIT 50')
            .bind(auth.org.org_id)
            .all(),
          env.SHIELD_DB.prepare('SELECT COUNT(*) as cnt FROM incidents WHERE org_id = ?')
            .bind(auth.org.org_id)
            .first<{ cnt: number }>(),
          env.SHIELD_DB.prepare("SELECT COUNT(*) as cnt FROM dbshield_approvals WHERE org_id = ? AND status = 'pending'")
            .bind(auth.org.org_id)
            .first<{ cnt: number }>(),
          env.SHIELD_DB.prepare('SELECT COUNT(*) as cnt FROM r2_archives WHERE org_id = ?')
            .bind(auth.org.org_id)
            .first<{ cnt: number }>(),
          env.SHIELD_DB.prepare(
            'SELECT COUNT(*) as cnt, COALESCE(SUM(saved_tokens), 0) as saved_tokens, COALESCE(SUM(usd_saved), 0) as usd_saved FROM ctxguard_telemetry WHERE org_id = ?',
          )
            .bind(auth.org.org_id)
            .first<{ cnt: number; saved_tokens: number; usd_saved: number }>(),
        ]);

        return jsonResponse(
          {
            success: true,
            orgId: auth.org.org_id,
            plan: auth.org.plan,
            eventsUsed: auth.org.events_used,
            eventQuota: auth.org.event_quota,
            agents: agents.results || [],
            totals: {
              activeAgents: (agents.results || []).length,
              incidents: incidentsCount?.cnt || 0,
              pendingApprovals: pendingApprovals?.cnt || 0,
              r2Archives: archivesCount?.cnt || 0,
              ctxguardSyncs: ctxSummary?.cnt || 0,
              ctxguardSavedTokens: ctxSummary?.saved_tokens || 0,
              ctxguardUsdSaved: Number(ctxSummary?.usd_saved || 0),
            },
          },
          200,
          origin,
          env,
        );
      }

      if (pathname === '/api/v1/incidents' && request.method === 'GET') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const product = url.searchParams.get('product');
        const res = product
          ? await env.SHIELD_DB.prepare(
              'SELECT * FROM incidents WHERE org_id = ? AND product = ? ORDER BY created_at DESC LIMIT 50',
            )
              .bind(auth.org.org_id, product)
              .all()
          : await env.SHIELD_DB.prepare('SELECT * FROM incidents WHERE org_id = ? ORDER BY created_at DESC LIMIT 50')
              .bind(auth.org.org_id)
              .all();
        return jsonResponse({ success: true, incidents: res.results || [] }, 200, origin, env);
      }

      // 9. DBShield Remote Policy Sync
      const dbPolicyMatch = pathname.match(/^\/api\/v1\/dbshield\/policies\/([^/]+)$/);
      if (dbPolicyMatch) {
        const targetOrgId = decodeURIComponent(dbPolicyMatch[1]);
        const auth = await authenticateOrg(request, env, targetOrgId);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);

        if (request.method === 'GET') {
          const cached = await env.SHIELD_KV.get(`policy:dbshield:${targetOrgId}`, 'text');
          if (cached) return jsonResponse(JSON.parse(cached), 200, origin, env);
          const row = await env.SHIELD_DB.prepare('SELECT * FROM dbshield_policies WHERE org_id = ? LIMIT 1')
            .bind(targetOrgId)
            .first<Record<string, any>>();
          if (!row) return jsonResponse(defaultDbShieldPolicy(targetOrgId), 200, origin, env);
          return jsonResponse(
            {
              orgId: targetOrgId,
              safetyTier: row.safety_tier,
              blockedOperations: JSON.parse(row.blocked_operations_json),
              protectedTables: JSON.parse(row.protected_tables_json),
              requireApprovalForDdl: Boolean(row.require_approval_for_ddl),
              maxRowsUnfiltered: row.max_rows_unfiltered,
              updatedAt: row.updated_at,
            },
            200,
            origin,
            env,
          );
        }

        if (request.method === 'PUT') {
          const denied = requireAdminRole(auth, origin, env);
          if (denied) return denied;
          const body = await readJsonBody(request);
          const now = new Date().toISOString();
          const tier = ['STRICT', 'MODERATE', 'PERMISSIVE'].includes(String(body.safetyTier).toUpperCase())
            ? String(body.safetyTier).toUpperCase()
            : 'STRICT';
          const blockedOps = Array.isArray(body.blockedOperations)
            ? body.blockedOperations.map(String).slice(0, 50)
            : ['DROP', 'TRUNCATE', 'ALTER', 'DELETE_NO_WHERE', 'UPDATE_NO_WHERE'];
          const protectedTables = Array.isArray(body.protectedTables)
            ? body.protectedTables.map(String).slice(0, 100)
            : ['users', 'payments', 'api_keys', 'audit_logs'];
          const requireDdl = body.requireApprovalForDdl === false ? 0 : 1;
          const maxRows =
            typeof body.maxRowsUnfiltered === 'number' && Number.isFinite(body.maxRowsUnfiltered)
              ? Math.max(1, Math.min(100000, Math.floor(body.maxRowsUnfiltered)))
              : 1000;

          const next = {
            orgId: targetOrgId,
            safetyTier: tier,
            blockedOperations: blockedOps,
            protectedTables,
            requireApprovalForDdl: Boolean(requireDdl),
            maxRowsUnfiltered: maxRows,
            updatedAt: now,
          };
          await env.SHIELD_DB.prepare(
            `INSERT OR REPLACE INTO dbshield_policies
             (org_id, safety_tier, blocked_operations_json, protected_tables_json, require_approval_for_ddl, max_rows_unfiltered, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
          )
            .bind(targetOrgId, tier, JSON.stringify(blockedOps), JSON.stringify(protectedTables), requireDdl, maxRows, now)
            .run();
          await env.SHIELD_KV.put(`policy:dbshield:${targetOrgId}`, JSON.stringify(next));
          return jsonResponse(next, 200, origin, env);
        }
      }

      // 10. DBShield Approval Queue (POST /api/v1/dbshield/approvals, GET list/single, POST decision)
      if (pathname === '/api/v1/dbshield/approvals') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);

        if (request.method === 'GET') {
          const statusFilter = url.searchParams.get('status');
          const res = statusFilter
            ? await env.SHIELD_DB.prepare(
                'SELECT * FROM dbshield_approvals WHERE org_id = ? AND status = ? ORDER BY created_at DESC LIMIT 50',
              )
                .bind(auth.org.org_id, statusFilter)
                .all()
            : await env.SHIELD_DB.prepare(
                'SELECT * FROM dbshield_approvals WHERE org_id = ? ORDER BY created_at DESC LIMIT 50',
              )
                .bind(auth.org.org_id)
                .all();
          return jsonResponse({ success: true, approvals: res.results || [] }, 200, origin, env);
        }

        if (request.method === 'POST') {
          const quota = await checkAndIncrementQuota(auth.org, env);
          if (!quota.allowed) {
            return jsonResponse({ success: false, error: 'Monthly free-tier event quota reached', upgradeUrls: quota.upgradeUrls }, 402, origin, env);
          }
          const body = await readJsonBody(request);
          const id = `apr_${Date.now()}_${randomHex(4)}`;
          const nowMs = Date.now();
          const now = new Date(nowMs).toISOString();
          const expiresAt = new Date(nowMs + 15 * 60_000).toISOString();
          const preview = String(body.statementPreview || body.sql || 'Destructive SQL statement').slice(0, 500);
          const stmtHash = await sha256Hex(preview);
          const reqBy = String(body.requestedBy || body.agentId || 'ai-agent').slice(0, 80);
          const dbName = String(body.databaseName || 'postgres').slice(0, 80);
          const risk = String(body.riskLevel || 'CRITICAL').slice(0, 20);
          const reason = String(body.reason || 'Destructive SQL intercepted by DBShield').slice(0, 300);

          await env.SHIELD_DB.prepare(
            `INSERT INTO dbshield_approvals
             (id, org_id, requested_by, database_name, statement_preview, statement_hash, risk_level, reason, status, created_at, expires_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
          )
            .bind(id, auth.org.org_id, reqBy, dbName, preview, stmtHash, risk, reason, now, expiresAt)
            .run();

          return jsonResponse({ success: true, id, status: 'pending', expiresAt }, 201, origin, env);
        }
      }

      const approvalSingleMatch = pathname.match(/^\/api\/v1\/dbshield\/approvals\/([^/]+)$/);
      if (approvalSingleMatch && request.method === 'GET') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const approvalId = decodeURIComponent(approvalSingleMatch[1]);
        const row = await env.SHIELD_DB.prepare('SELECT * FROM dbshield_approvals WHERE id = ? AND org_id = ? LIMIT 1')
          .bind(approvalId, auth.org.org_id)
          .first();
        if (!row) return jsonResponse({ success: false, error: 'Approval request not found' }, 404, origin, env);
        return jsonResponse({ success: true, approval: row }, 200, origin, env);
      }

      const approvalDecisionMatch = pathname.match(/^\/api\/v1\/dbshield\/approvals\/([^/]+)\/decision$/);
      if (approvalDecisionMatch && request.method === 'POST') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const denied = requireAdminRole(auth, origin, env);
        if (denied) return denied;
        const approvalId = decodeURIComponent(approvalDecisionMatch[1]);
        const body = await readJsonBody(request);
        const decision = String(body.decision || '').toLowerCase();
        if (decision !== 'approved' && decision !== 'rejected') {
          return jsonResponse({ success: false, error: 'decision must be "approved" or "rejected"' }, 400, origin, env);
        }
        const decidedBy = String(body.decidedBy || auth.org.email).slice(0, 120);
        const now = new Date().toISOString();
        await env.SHIELD_DB.prepare(
          'UPDATE dbshield_approvals SET status = ?, decided_by = ?, decided_at = ? WHERE id = ? AND org_id = ?',
        )
          .bind(decision, decidedBy, now, approvalId, auth.org.org_id)
          .run();
        const updated = await env.SHIELD_DB.prepare('SELECT * FROM dbshield_approvals WHERE id = ? AND org_id = ? LIMIT 1')
          .bind(approvalId, auth.org.org_id)
          .first();
        if (!updated) return jsonResponse({ success: false, error: 'Approval request not found' }, 404, origin, env);
        return jsonResponse({ success: true, approval: updated }, 200, origin, env);
      }

      // 11. DBShield Audit Event Ingest (+ R2 Archive)
      if (pathname === '/api/v1/dbshield/audit' && request.method === 'POST') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const quota = await checkAndIncrementQuota(auth.org, env);
        if (!quota.allowed) {
          return jsonResponse({ success: false, error: 'Monthly free-tier event quota reached', upgradeUrls: quota.upgradeUrls }, 402, origin, env);
        }
        const body = await readJsonBody(request);
        const id = `db_${Date.now()}_${randomHex(4)}`;
        const now = new Date().toISOString();
        const r2Key = `orgs/${auth.org.org_id}/dbshield/${now.slice(0, 10)}/${id}.json`;
        const entry = {
          id,
          orgId: auth.org.org_id,
          product: 'dbshield',
          severity: String(body.severity || 'high').slice(0, 20),
          category: String(body.category || 'sql-guardrail').slice(0, 60),
          summary: String(body.summary || body.reason || 'SQL statement audited').slice(0, 400),
          metadata: {
            database: body.database || 'postgres',
            action: body.action || 'blocked',
            statementHash: await sha256Hex(String(body.sql || body.summary || id)),
          },
          timestamp: now,
        };
        await env.SHIELD_ARCHIVE.put(r2Key, JSON.stringify(entry), { httpMetadata: { contentType: 'application/json' } });
        await env.SHIELD_DB.prepare(
          'INSERT INTO incidents (id, org_id, product, agent_id, severity, category, summary, metadata_json, r2_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )
          .bind(id, auth.org.org_id, 'dbshield', String(body.agentId || 'db-proxy').slice(0, 80), entry.severity, entry.category, entry.summary, JSON.stringify(entry.metadata), r2Key, now)
          .run();

        return jsonResponse({ success: true, id, r2Key, timestamp: now }, 201, origin, env);
      }

      // 12. Compliance Snapshot Archive to R2
      if (pathname === '/api/v1/compliance/archives') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);

        if (request.method === 'GET') {
          const res = await env.SHIELD_DB.prepare(
            'SELECT archive_key, product, record_count, size_bytes, created_at FROM r2_archives WHERE org_id = ? ORDER BY created_at DESC LIMIT 30',
          )
            .bind(auth.org.org_id)
            .all();
          return jsonResponse({ success: true, archives: res.results || [] }, 200, origin, env);
        }

        if (request.method === 'POST') {
          const denied = requireAdminRole(auth, origin, env);
          if (denied) return denied;
          const [agents, recentIncidents, recentApprovals] = await Promise.all([
            env.SHIELD_DB.prepare('SELECT * FROM agent_heartbeats WHERE org_id = ?').bind(auth.org.org_id).all(),
            env.SHIELD_DB.prepare('SELECT * FROM incidents WHERE org_id = ? ORDER BY created_at DESC LIMIT 200')
              .bind(auth.org.org_id)
              .all(),
            env.SHIELD_DB.prepare('SELECT * FROM dbshield_approvals WHERE org_id = ? ORDER BY created_at DESC LIMIT 100')
              .bind(auth.org.org_id)
              .all(),
          ]);
          const now = new Date().toISOString();
          const archiveKey = `orgs/${auth.org.org_id}/compliance/snapshot-${Date.now()}.json`;
          const bundle = {
            schema: 'ritualdev.compliance.snapshot.v1',
            orgId: auth.org.org_id,
            plan: auth.org.plan,
            generatedAt: now,
            agents: agents.results || [],
            incidents: recentIncidents.results || [],
            dbshieldApprovals: recentApprovals.results || [],
          };
          const payloadStr = JSON.stringify(bundle, null, 2);
          const byteLen = encoder.encode(payloadStr).byteLength;
          await env.SHIELD_ARCHIVE.put(archiveKey, payloadStr, { httpMetadata: { contentType: 'application/json' } });
          await env.SHIELD_DB.prepare(
            'INSERT INTO r2_archives (archive_key, org_id, product, record_count, size_bytes, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          )
            .bind(
              archiveKey,
              auth.org.org_id,
              'combined',
              (bundle.incidents.length + bundle.dbshieldApprovals.length),
              byteLen,
              now,
            )
            .run();

          return jsonResponse({ success: true, archiveKey, sizeBytes: byteLen, createdAt: now }, 201, origin, env);
        }
      }

      return jsonResponse({ success: false, error: `Not found: ${request.method} ${pathname}` }, 404, origin, env);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Internal control-plane error' }, 500, origin, env);
    }
  },
};
