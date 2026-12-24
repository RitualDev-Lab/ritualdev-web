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
  ONCALL_ALERT_WEBHOOK_URL?: string;
  SUPPORT_FORWARD_EMAIL?: string;
  RESEND_API_KEY?: string;
  MAGIC_LINK_FROM_EMAIL?: string;
}

const encoder = new TextEncoder();

const DODO_UPGRADE_URLS = {
  team: 'https://checkout.dodopayments.com/buy/pdt_0NpjONLXnMYR9e2SUlYJt', // $19/mo Team
  enterprise: 'https://checkout.dodopayments.com/buy/pdt_0NpjONNytUpW7gzjoDlYW', // $49/mo Enterprise
};

const APPLE_PAY_DOMAIN_ASSOCIATION =
  '7b2276657273696f6e223a312c227073704964223a2243373135454146313845454544444535453039333135433836343534323530313846374442423431324242324631363943323132314246363830363541323339222c22637265617465644f6e223a313736373137303631313131357d';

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
    'Access-Control-Expose-Headers': 'X-Shield-Signature, X-Shield-Key-Id, Content-Disposition',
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

function sanitizeAuditText(raw: unknown, maxLen = 400): string {
  const str = String(raw || '').slice(0, maxLen * 2);
  return str
    .replace(/\b(sk-[A-Za-z0-9_-]{12,}|[sr]k_(?:live|test)_[A-Za-z0-9]{12,}|gh[psou]_[A-Za-z0-9_]{12,}|AKIA[0-9A-Z]{16}|shld_(?:live|dev)_[A-Fa-f0-9]{12,})\b/g, '[REDACTED_SECRET]')
    .replace(/\b(Bearer\s+)[A-Za-z0-9._~+/-]{12,}/gi, '$1[REDACTED]')
    .replace(/\b(password|passwd|secret|api_key|token)\s*[:=]\s*['"]?[^\s'",;]{6,}['"]?/gi, '$1=[REDACTED]')
    .slice(0, maxLen);
}

interface DiscoveredToolReport {
  id: string;
  name: string;
  scope: 'user' | 'project' | 'system';
  userProfile?: string;
  status: 'protected' | 'unwired' | 'error';
  products?: string[];
  configPath?: string;
  detail?: string;
}

function normalizeDiscoveredTools(raw: unknown): DiscoveredToolReport[] {
  if (!Array.isArray(raw)) return [];
  const out: DiscoveredToolReport[] = [];
  for (const item of raw.slice(0, 64)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = sanitizeAuditText(obj.id || obj.name || 'unknown', 48)
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '-');
    if (!id) continue;
    const rawStatus = String(obj.status || 'unwired').toLowerCase();
    const status: 'protected' | 'unwired' | 'error' =
      rawStatus === 'protected' || rawStatus === 'wired' || rawStatus === 'verified'
        ? 'protected'
        : rawStatus === 'error'
          ? 'error'
          : 'unwired';
    const rawScope = String(obj.scope || 'user').toLowerCase();
    const scope: 'user' | 'project' | 'system' =
      rawScope === 'project' || rawScope === 'system' ? rawScope : 'user';
    const products = Array.isArray(obj.products)
      ? obj.products.slice(0, 8).map((p) => sanitizeAuditText(p, 24)).filter(Boolean)
      : undefined;
    out.push({
      id,
      name: sanitizeAuditText(obj.name || id, 64),
      scope,
      ...(obj.userProfile ? { userProfile: sanitizeAuditText(obj.userProfile, 64) } : {}),
      status,
      ...(products && products.length > 0 ? { products } : {}),
      ...(obj.configPath ? { configPath: sanitizeAuditText(obj.configPath, 200) } : {}),
      ...(obj.detail ? { detail: sanitizeAuditText(obj.detail, 200) } : {}),
    });
  }
  return out;
}

function computeDeviceCoverageAndHealth(
  tools: DiscoveredToolReport[],
  explicitCoverage?: unknown,
  explicitHealth?: unknown,
  lastErrorCode?: string,
): { coveragePct: number; healthStatus: 'healthy' | 'degraded' | 'failing' } {
  const numCov = Number(explicitCoverage);
  let coveragePct = Number.isFinite(numCov) && numCov >= 0 && numCov <= 100 ? Math.round(numCov * 10) / 10 : 100;
  if (!Number.isFinite(numCov) && tools.length > 0) {
    const protectedCount = tools.filter((t) => t.status === 'protected').length;
    coveragePct = Math.round((protectedCount / tools.length) * 1000) / 10;
  }

  const rawHealth = String(explicitHealth || '').toLowerCase();
  if (rawHealth === 'healthy' || rawHealth === 'degraded' || rawHealth === 'failing') {
    return { coveragePct, healthStatus: rawHealth };
  }
  if (lastErrorCode || tools.some((t) => t.status === 'error')) {
    return { coveragePct, healthStatus: 'failing' };
  }
  if (tools.some((t) => t.status === 'unwired')) {
    return { coveragePct, healthStatus: 'degraded' };
  }
  return { coveragePct, healthStatus: 'healthy' };
}

function safeJsonParseObject<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function aggregateFleetSummary(agentRows: Array<Record<string, any>>) {
  const shadowAiByTool: Record<string, { id: string; name: string; protected: number; unwired: number; error: number; devices: number }> = {};
  let healthyDevices = 0;
  let degradedDevices = 0;
  let failingDevices = 0;
  let coverageSum = 0;
  let protectedToolsCount = 0;
  let unwiredToolsCount = 0;
  let errorToolsCount = 0;
  let secretsBlockedFromReads = 0;
  let secretsRedacted = 0;
  let outboundExfilBlocked = 0;
  let runawayLoopsKilled = 0;
  let destructiveSqlBlocked = 0;
  let rowsSavedFromDeletion = 0;
  let runawayQueriesKilled = 0;
  let piiFieldsMasked = 0;
  let estimatedDeviceUsdSaved = 0;

  const devices = agentRows.map((row) => {
    const discoveredTools = safeJsonParseObject<DiscoveredToolReport[]>(row.discovered_tools_json, []);
    const cliVersions = safeJsonParseObject<Record<string, string>>(row.cli_versions_json, {});
    const roi = safeJsonParseObject<Record<string, unknown>>(row.roi_metrics_json, {});
    secretsBlockedFromReads += Number(roi.secretsBlockedFromReads || 0);
    secretsRedacted += Math.max(Number(roi.secretsRedactedInFlight || 0), Number(row.secrets_redacted || 0));
    outboundExfilBlocked += Number(roi.outboundExfilBlocked || 0);
    runawayLoopsKilled += Number(roi.runawayLoopsKilled || 0);
    destructiveSqlBlocked += Number(roi.destructiveSqlBlocked || 0);
    rowsSavedFromDeletion += Number(roi.rowsSavedFromDeletion || 0);
    runawayQueriesKilled += Number(roi.runawayQueriesKilled || 0);
    piiFieldsMasked += Number(roi.piiFieldsMasked || 0);
    estimatedDeviceUsdSaved += Number(roi.estimatedUsdSaved || 0);
    const healthStatus = String(
      row.health_status ||
        (row.last_error_code ? 'failing' : discoveredTools.some((t) => t.status === 'unwired') ? 'degraded' : 'healthy'),
    );
    if (healthStatus === 'failing') failingDevices++;
    else if (healthStatus === 'degraded') degradedDevices++;
    else healthyDevices++;

    const cov =
      typeof row.coverage_pct === 'number' && Number.isFinite(row.coverage_pct)
        ? row.coverage_pct
        : computeDeviceCoverageAndHealth(discoveredTools).coveragePct;
    coverageSum += cov;

    const seenOnDevice = new Set<string>();
    for (const tool of discoveredTools) {
      if (!shadowAiByTool[tool.id]) {
        shadowAiByTool[tool.id] = { id: tool.id, name: tool.name || tool.id, protected: 0, unwired: 0, error: 0, devices: 0 };
      }
      if (tool.status === 'protected') {
        shadowAiByTool[tool.id].protected += 1;
        protectedToolsCount += 1;
      } else if (tool.status === 'error') {
        shadowAiByTool[tool.id].error += 1;
        errorToolsCount += 1;
      } else {
        shadowAiByTool[tool.id].unwired += 1;
        unwiredToolsCount += 1;
      }
      if (!seenOnDevice.has(tool.id)) {
        seenOnDevice.add(tool.id);
        shadowAiByTool[tool.id].devices += 1;
      }
    }

    return {
      ...row,
      cliVersions,
      discoveredTools,
      coveragePct: cov,
      healthStatus,
      roiMetrics: roi,
    };
  });

  const totalDevices = devices.length;
  return {
    devices,
    roi: {
      secretsBlockedFromReads,
      secretsRedacted,
      outboundExfilBlocked,
      runawayLoopsKilled,
      destructiveSqlBlocked,
      rowsSavedFromDeletion,
      runawayQueriesKilled,
      piiFieldsMasked,
      estimatedDeviceUsdSaved: Number(estimatedDeviceUsdSaved.toFixed(2)),
    },
    summary: {
      totalDevices,
      healthyDevices,
      degradedDevices,
      failingDevices,
      avgCoveragePct: totalDevices > 0 ? Math.round((coverageSum / totalDevices) * 10) / 10 : 100,
      protectedToolsCount,
      unwiredToolsCount,
      errorToolsCount,
      shadowAiTools: Object.values(shadowAiByTool).sort((a, b) => (b.unwired + b.error) - (a.unwired + a.error) || b.devices - a.devices),
    },
  };
}

function stableSortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableSortValue);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(value as Record<string, unknown>).sort()) {
      out[k] = stableSortValue((value as Record<string, unknown>)[k]);
    }
    return out;
  }
  return value;
}

function canonicalJson(value: unknown): string {
  return JSON.stringify(stableSortValue(value));
}

const GENESIS_HASH = 'GENESIS_0000000000000000000000000000000000000000000000000000000000000000';

interface ChainedAuditFields {
  seq: number;
  prevHash: string;
  id: string;
  orgId: string;
  product: string;
  agentId: string;
  actorEmail: string;
  hostname: string;
  repoName: string;
  cliVersion: string;
  ruleId: string;
  commandHash: string;
  severity: string;
  category: string;
  summary: string;
  createdAt: string;
}

async function computeChainEntryHash(prevHash: string, fields: ChainedAuditFields): Promise<string> {
  return sha256Hex(`${prevHash}|${canonicalJson(fields)}`);
}

function validateHttpsEndpointUrl(rawUrl: string, label = 'Endpoint URL'): { valid: boolean; reason?: string } {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') {
      return { valid: false, reason: `${label} must use https://` };
    }
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      !host ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('169.254.') ||
      host === 'metadata.google.internal' ||
      host === 'metadata.goog'
    ) {
      return { valid: false, reason: `${label} cannot target loopback or cloud metadata hosts` };
    }
    return { valid: true };
  } catch {
    return { valid: false, reason: `Invalid ${label}` };
  }
}

interface BreakGlassState {
  active: boolean;
  durationHours: number;
  activatedBy?: string;
  reason?: string;
  activatedAt?: string;
  expiresAt?: string;
}

async function getActiveBreakGlass(env: Env, orgId: string): Promise<BreakGlassState> {
  try {
    const kvRaw = await env.SHIELD_KV.get(`breakglass:${orgId}`, 'text');
    let rec: Record<string, unknown> | null = kvRaw ? (JSON.parse(kvRaw) as Record<string, unknown>) : null;
    if (!rec) {
      rec = await env.SHIELD_DB.prepare(
        'SELECT enabled, duration_hours, activated_by, reason, activated_at, expires_at FROM break_glass_overrides WHERE org_id = ? LIMIT 1',
      )
        .bind(orgId)
        .first<Record<string, unknown>>();
    }
    if (!rec) return { active: false, durationHours: 0 };
    const enabled = Boolean(rec.enabled ?? rec.active);
    const expiresAt = rec.expires_at ? String(rec.expires_at) : rec.expiresAt ? String(rec.expiresAt) : undefined;
    if (!enabled || (expiresAt && Date.now() > Date.parse(expiresAt))) {
      return { active: false, durationHours: 0 };
    }
    return {
      active: true,
      durationHours: Number(rec.duration_hours ?? rec.durationHours ?? 1) || 1,
      activatedBy: rec.activated_by ? String(rec.activated_by) : rec.activatedBy ? String(rec.activatedBy) : undefined,
      reason: rec.reason ? String(rec.reason) : undefined,
      activatedAt: rec.activated_at ? String(rec.activated_at) : rec.activatedAt ? String(rec.activatedAt) : undefined,
      expiresAt,
    };
  } catch {
    return { active: false, durationHours: 0 };
  }
}

async function notifyOrgAlertChannels(
  env: Env,
  orgId: string,
  event: {
    kind: 'p1' | 'approval' | 'break_glass' | 'test';
    title: string;
    summary: string;
    severity?: string;
    actor?: string;
    actionUrl?: string;
    extraFields?: Array<{ name: string; value: string }>;
  },
): Promise<boolean> {
  try {
    const cfg = await env.SHIELD_DB.prepare(
      'SELECT provider, webhook_url, channel_label, notify_p1, notify_approvals, enabled FROM org_alert_channels WHERE org_id = ? LIMIT 1',
    )
      .bind(orgId)
      .first<{
        provider: string;
        webhook_url: string;
        channel_label: string | null;
        notify_p1: number;
        notify_approvals: number;
        enabled: number;
      }>();

    if (!cfg || !cfg.enabled || !cfg.webhook_url) return false;
    if (event.kind === 'p1' && !cfg.notify_p1) return false;
    if (event.kind === 'approval' && !cfg.notify_approvals) return false;

    const urlCheck = validateHttpsEndpointUrl(cfg.webhook_url, 'Alert webhook URL');
    if (!urlCheck.valid) return false;

    const provider = String(cfg.provider || 'slack').toLowerCase();
    const consoleUrl = event.actionUrl || `https://ritualdev.in/cloud/?orgId=${encodeURIComponent(orgId)}`;
    let payload: Record<string, unknown>;

    if (provider === 'slack') {
      payload = {
        text: `${event.title} — ${event.summary}`,
        blocks: [
          {
            type: 'header',
            text: { type: 'plain_text', text: event.title.slice(0, 140), emoji: true },
          },
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `${event.summary}\n*Actor:* \`${event.actor || 'system'}\`  |  *Severity:* \`${(event.severity || 'high').toUpperCase()}\``,
            },
          },
          {
            type: 'actions',
            elements: [
              {
                type: 'button',
                text: { type: 'plain_text', text: event.kind === 'approval' ? 'Approve / Reject in Cloud Console' : 'Inspect in Cloud Console' },
                url: consoleUrl,
              },
            ],
          },
        ],
      };
    } else if (provider === 'teams') {
      payload = {
        '@type': 'MessageCard',
        '@context': 'https://schema.org/extensions',
        themeColor: event.kind === 'break_glass' ? 'F59E0B' : event.kind === 'p1' ? 'EF4444' : '10B981',
        summary: event.title,
        title: event.title,
        sections: [
          {
            activityTitle: `Org: ${orgId}`,
            facts: [
              { name: 'Summary', value: event.summary },
              { name: 'Severity', value: (event.severity || 'high').toUpperCase() },
              { name: 'Actor', value: event.actor || 'system' },
              ...(event.extraFields || []),
            ],
          },
        ],
        potentialAction: [
          {
            '@type': 'OpenUri',
            name: event.kind === 'approval' ? 'Review & Approve/Reject' : 'Open Cloud Console',
            targets: [{ os: 'default', uri: consoleUrl }],
          },
        ],
      };
    } else if (provider === 'discord') {
      payload = {
        content: `**${event.title}**`,
        embeds: [
          {
            title: event.title,
            description: event.summary,
            url: consoleUrl,
            color: event.kind === 'break_glass' ? 16098851 : event.kind === 'p1' ? 15680580 : 1096065,
            fields: [
              { name: 'Org', value: orgId, inline: true },
              { name: 'Severity', value: (event.severity || 'high').toUpperCase(), inline: true },
              { name: 'Console Link', value: consoleUrl, inline: false },
            ],
          },
        ],
      };
    } else {
      payload = { ...event, orgId, actionUrl: consoleUrl, timestamp: new Date().toISOString() };
    }

    const res = await fetch(cfg.webhook_url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(2500),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function hmacSha256Hex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(body)));
  return Array.from(sig)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function forwardToOrgSiem(
  env: Env,
  orgId: string,
  eventPayload: Record<string, unknown>,
): Promise<boolean> {
  try {
    const cfg = await env.SHIELD_DB.prepare(
      'SELECT provider, endpoint_url, secret_or_token, enabled FROM siem_configs WHERE org_id = ? LIMIT 1',
    )
      .bind(orgId)
      .first<{ provider: string; endpoint_url: string; secret_or_token: string | null; enabled: number }>();

    if (!cfg || !cfg.enabled || !cfg.endpoint_url) return false;
    const provider = String(cfg.provider || 'webhook').toLowerCase();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    let bodyStr = '';

    if (provider === 'splunk') {
      if (cfg.secret_or_token) headers.Authorization = `Splunk ${cfg.secret_or_token}`;
      bodyStr = JSON.stringify({
        time: Math.floor(Date.now() / 1000),
        host: eventPayload.hostname || 'unknown',
        source: 'ritualdev-control-plane',
        sourcetype: 'ritualdev:audit',
        event: eventPayload,
      });
    } else if (provider === 'datadog') {
      if (cfg.secret_or_token) headers['DD-API-KEY'] = cfg.secret_or_token;
      bodyStr = JSON.stringify({
        ddsource: 'ritualdev',
        service: eventPayload.product || 'agentshield',
        hostname: eventPayload.hostname || 'unknown',
        message: eventPayload.summary || 'Guardrail event',
        attributes: eventPayload,
      });
    } else {
      bodyStr = JSON.stringify(eventPayload);
      if (cfg.secret_or_token) {
        headers['X-Ritual-Signature'] = `sha256=${await hmacSha256Hex(cfg.secret_or_token, bodyStr)}`;
      }
    }

    const res = await fetch(cfg.endpoint_url, {
      method: 'POST',
      headers,
      body: bodyStr,
      signal: AbortSignal.timeout(2500),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function appendChainedAuditRecord(
  env: Env,
  input: {
    id: string;
    orgId: string;
    product: 'agentshield' | 'dbshield' | 'ctxguard';
    agentId: string;
    actorEmail: string;
    hostname: string;
    repoName: string;
    cliVersion: string;
    ruleId: string;
    commandHash: string;
    severity: string;
    category: string;
    summary: string;
    metadata: Record<string, unknown>;
    r2Key: string;
    createdAt: string;
  },
): Promise<{ seq: number; prevHash: string; entryHash: string; siemForwarded: boolean }> {
  const prevRow = await env.SHIELD_DB.prepare(
    'SELECT seq, entry_hash FROM incidents WHERE org_id = ? AND seq IS NOT NULL ORDER BY seq DESC LIMIT 1',
  )
    .bind(input.orgId)
    .first<{ seq: number; entry_hash: string }>();

  const seq = prevRow && Number.isFinite(Number(prevRow.seq)) ? Number(prevRow.seq) + 1 : 1;
  const prevHash = prevRow?.entry_hash || GENESIS_HASH;

  const fields: ChainedAuditFields = {
    seq,
    prevHash,
    id: input.id,
    orgId: input.orgId,
    product: input.product,
    agentId: input.agentId,
    actorEmail: input.actorEmail,
    hostname: input.hostname,
    repoName: input.repoName,
    cliVersion: input.cliVersion,
    ruleId: input.ruleId,
    commandHash: input.commandHash,
    severity: input.severity,
    category: input.category,
    summary: input.summary,
    createdAt: input.createdAt,
  };

  const entryHash = await computeChainEntryHash(prevHash, fields);
  const fullRecord = {
    ...fields,
    entryHash,
    r2Key: input.r2Key,
    metadata: input.metadata,
  };

  await env.SHIELD_ARCHIVE.put(input.r2Key, JSON.stringify(fullRecord, null, 2), {
    httpMetadata: { contentType: 'application/json' },
  });

  await env.SHIELD_DB.prepare(
    `INSERT INTO incidents
     (id, org_id, product, agent_id, actor_email, hostname, repo_name, cli_version, command_hash, rule_id, seq, prev_hash, entry_hash, severity, category, summary, metadata_json, r2_key, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      input.id,
      input.orgId,
      input.product,
      input.agentId,
      input.actorEmail,
      input.hostname,
      input.repoName,
      input.cliVersion,
      input.commandHash,
      input.ruleId,
      seq,
      prevHash,
      entryHash,
      input.severity,
      input.category,
      input.summary,
      JSON.stringify(input.metadata),
      input.r2Key,
      input.createdAt,
    )
    .run();

  const siemForwarded = await forwardToOrgSiem(env, input.orgId, fullRecord);
  if (input.severity.toLowerCase() === 'critical' || input.severity.toLowerCase() === 'p1') {
    await notifyOrgAlertChannels(env, input.orgId, {
      kind: 'p1',
      title: `🚨 [P1 ${input.product.toUpperCase()}] ${input.ruleId}`,
      summary: input.summary,
      severity: input.severity,
      actor: `${input.actorEmail} (${input.hostname})`,
      actionUrl: `https://ritualdev.in/cloud/?orgId=${encodeURIComponent(input.orgId)}&tab=archives`,
    });
  }
  return { seq, prevHash, entryHash, siemForwarded };
}

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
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
      os_platform TEXT DEFAULT 'unknown',
      arch TEXT DEFAULT 'unknown',
      sandbox_backend TEXT DEFAULT 'unknown',
      cli_versions_json TEXT,
      discovered_tools_json TEXT,
      coverage_pct REAL DEFAULT 100,
      health_status TEXT DEFAULT 'healthy',
      last_error_code TEXT,
      last_error_summary TEXT,
      roi_metrics_json TEXT,
      last_seen_at TEXT NOT NULL,
      PRIMARY KEY (org_id, agent_id)
    )`,
    `CREATE TABLE IF NOT EXISTS fleet_diagnostics (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      agent_id TEXT NOT NULL,
      hostname TEXT NOT NULL,
      actor_email TEXT,
      product TEXT NOT NULL DEFAULT 'agentshield',
      os_platform TEXT NOT NULL DEFAULT 'unknown',
      arch TEXT NOT NULL DEFAULT 'unknown',
      cli_version TEXT,
      severity TEXT NOT NULL DEFAULT 'error',
      error_code TEXT NOT NULL,
      summary TEXT NOT NULL,
      details_json TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS incidents (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      product TEXT NOT NULL,
      agent_id TEXT,
      actor_email TEXT,
      hostname TEXT,
      repo_name TEXT,
      cli_version TEXT,
      command_hash TEXT,
      rule_id TEXT,
      seq INTEGER,
      prev_hash TEXT,
      entry_hash TEXT,
      severity TEXT NOT NULL,
      category TEXT NOT NULL,
      summary TEXT NOT NULL,
      metadata_json TEXT,
      r2_key TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS siem_configs (
      org_id TEXT PRIMARY KEY,
      provider TEXT NOT NULL DEFAULT 'webhook',
      endpoint_url TEXT NOT NULL,
      secret_or_token TEXT,
      enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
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
    `CREATE TABLE IF NOT EXISTS break_glass_overrides (
      org_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 0,
      duration_hours INTEGER NOT NULL DEFAULT 1,
      activated_by TEXT,
      reason TEXT,
      activated_at TEXT,
      expires_at TEXT,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS org_alert_channels (
      org_id TEXT PRIMARY KEY,
      provider TEXT NOT NULL DEFAULT 'slack',
      webhook_url TEXT NOT NULL,
      channel_label TEXT,
      notify_p1 INTEGER NOT NULL DEFAULT 1,
      notify_approvals INTEGER NOT NULL DEFAULT 1,
      enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      from_email TEXT NOT NULL,
      to_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      severity TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS org_members (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'viewer',
      status TEXT NOT NULL DEFAULT 'active',
      invited_by TEXT,
      last_login_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(org_id, email)
    )`,
    `CREATE TABLE IF NOT EXISTS user_sessions (
      token_hash TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      member_id TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL,
      auth_provider TEXT NOT NULL DEFAULT 'magic_link',
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS magic_links (
      token_hash TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      org_id TEXT,
      org_name TEXT,
      role TEXT NOT NULL DEFAULT 'owner',
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS org_sso_configs (
      org_id TEXT PRIMARY KEY,
      provider TEXT NOT NULL DEFAULT 'okta',
      issuer_url TEXT NOT NULL,
      client_id TEXT NOT NULL,
      client_secret TEXT,
      allowed_domains_json TEXT NOT NULL,
      default_role TEXT NOT NULL DEFAULT 'viewer',
      enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    )`,
  ];
  for (const sql of statements) {
    await db.prepare(sql).run();
  }
  const migrations = [
    'ALTER TABLE orgs ADD COLUMN agent_token_hash TEXT',
    'ALTER TABLE orgs ADD COLUMN seat_limit INTEGER DEFAULT 3',
    "ALTER TABLE orgs ADD COLUMN vpc_tier TEXT DEFAULT 'shared'",
    'ALTER TABLE incidents ADD COLUMN actor_email TEXT',
    'ALTER TABLE incidents ADD COLUMN hostname TEXT',
    'ALTER TABLE incidents ADD COLUMN repo_name TEXT',
    'ALTER TABLE incidents ADD COLUMN cli_version TEXT',
    'ALTER TABLE incidents ADD COLUMN command_hash TEXT',
    'ALTER TABLE incidents ADD COLUMN rule_id TEXT',
    'ALTER TABLE incidents ADD COLUMN seq INTEGER',
    'ALTER TABLE incidents ADD COLUMN prev_hash TEXT',
    'ALTER TABLE incidents ADD COLUMN entry_hash TEXT',
    "ALTER TABLE agent_heartbeats ADD COLUMN os_platform TEXT DEFAULT 'unknown'",
    "ALTER TABLE agent_heartbeats ADD COLUMN arch TEXT DEFAULT 'unknown'",
    "ALTER TABLE agent_heartbeats ADD COLUMN sandbox_backend TEXT DEFAULT 'unknown'",
    'ALTER TABLE agent_heartbeats ADD COLUMN cli_versions_json TEXT',
    'ALTER TABLE agent_heartbeats ADD COLUMN discovered_tools_json TEXT',
    'ALTER TABLE agent_heartbeats ADD COLUMN coverage_pct REAL DEFAULT 100',
    "ALTER TABLE agent_heartbeats ADD COLUMN health_status TEXT DEFAULT 'healthy'",
    'ALTER TABLE agent_heartbeats ADD COLUMN last_error_code TEXT',
    'ALTER TABLE agent_heartbeats ADD COLUMN last_error_summary TEXT',
    'ALTER TABLE agent_heartbeats ADD COLUMN roi_metrics_json TEXT',
  ];
  for (const sql of migrations) {
    try {
      await db.prepare(sql).run();
    } catch {
      // column already exists
    }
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
  seat_limit?: number | null;
  vpc_tier?: string | null;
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

function upgradeLinksForOrg(orgId: string, email?: string, seats = 5) {
  const safeSeats = Math.max(1, Math.min(5000, Math.floor(seats || 5)));
  const buildUrl = (base: string, tier: string, qty: number) => {
    const q = new URLSearchParams({
      quantity: String(qty),
      product_type: 'digital',
      shipping_required: 'false',
      'metadata.orgId': orgId,
      'metadata.product': 'control-plane',
      'metadata.tier': tier,
      'metadata.seats': String(qty),
      return_url: `https://ritualdev.in/cloud/?upgraded=true&orgId=${encodeURIComponent(orgId)}&tier=${tier}`,
    });
    if (email) {
      q.set('email', email);
      q.set('customer_email', email);
    }
    return `${base}?${q.toString()}`;
  };
  return {
    team: buildUrl(DODO_UPGRADE_URLS.team, 'team', safeSeats),
    enterprise: buildUrl(DODO_UPGRADE_URLS.enterprise, 'enterprise', Math.max(10, safeSeats)),
  };
}

type SaaSRole = 'owner' | 'security_admin' | 'approver' | 'viewer';
type AuthRole = 'admin' | 'agent' | SaaSRole;

const SAAS_HUMAN_ROLES = new Set<string>(['admin', 'owner', 'security_admin', 'approver', 'viewer']);
const SECURITY_ADMIN_ROLES = new Set<string>(['admin', 'owner', 'security_admin']);
const APPROVER_ROLES = new Set<string>(['admin', 'owner', 'security_admin', 'approver']);
const OWNER_ROLES = new Set<string>(['admin', 'owner']);

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function sha256Base64Url(input: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(input)));
  return base64UrlEncodeBytes(digest);
}

function decodeJwtPayload(jwtToken: string): { header: Record<string, any>; payload: Record<string, any>; signingInput: string; sigBytes: Uint8Array } | null {
  const parts = jwtToken.split('.');
  if (parts.length !== 3) return null;
  const hBytes = base64ToBytes(parts[0]);
  const pBytes = base64ToBytes(parts[1]);
  const sigBytes = base64ToBytes(parts[2]);
  if (!hBytes || !pBytes || !sigBytes) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(hBytes));
    const payload = JSON.parse(new TextDecoder().decode(pBytes));
    return { header, payload, signingInput: `${parts[0]}.${parts[1]}`, sigBytes };
  } catch {
    return null;
  }
}

async function verifyOidcIdToken(
  idToken: string,
  expectedIssuer: string,
  expectedClientId: string,
  jwksUri: string,
  expectedNonce?: string,
): Promise<{ valid: boolean; claims?: Record<string, any>; error?: string }> {
  const decoded = decodeJwtPayload(idToken);
  if (!decoded) return { valid: false, error: 'Malformed OIDC id_token JWT' };
  const { header, payload, signingInput, sigBytes } = decoded;
  const issNorm = String(payload.iss || '').replace(/\/+$/, '');
  const expNorm = expectedIssuer.replace(/\/+$/, '');
  if (!issNorm || issNorm !== expNorm) {
    return { valid: false, error: `OIDC issuer mismatch: expected ${expNorm}, got ${issNorm}` };
  }
  const aud = payload.aud;
  const audMatch = Array.isArray(aud) ? aud.includes(expectedClientId) : aud === expectedClientId;
  if (!audMatch) {
    return { valid: false, error: 'OIDC audience does not match configured clientId' };
  }
  if (typeof payload.exp === 'number' && payload.exp * 1000 < Date.now() - 60_000) {
    return { valid: false, error: 'OIDC id_token is expired' };
  }
  if (expectedNonce && payload.nonce && payload.nonce !== expectedNonce) {
    return { valid: false, error: 'OIDC nonce mismatch' };
  }

  const jwksRes = await fetch(jwksUri, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(3000) });
  if (!jwksRes.ok) return { valid: false, error: `Failed fetching JWKS (${jwksRes.status})` };
  const jwks = (await jwksRes.json()) as { keys?: Array<Record<string, any>> };
  const candidateKeys = (jwks.keys || []).filter((k) => (!header.kid || k.kid === header.kid) && k.kty === 'RSA');
  for (const jwk of candidateKeys) {
    try {
      const key = await crypto.subtle.importKey(
        'jwk',
        jwk as JsonWebKey,
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify'],
      );
      const ok = await crypto.subtle.verify(
        'RSASSA-PKCS1-v1_5',
        key,
        sigBytes as BufferSource,
        encoder.encode(signingInput),
      );
      if (ok) return { valid: true, claims: payload };
    } catch {
      // try next JWK
    }
  }
  return { valid: false, error: 'OIDC id_token signature verification failed against JWKS' };
}

async function createMemberSession(
  env: Env,
  input: { orgId: string; memberId: string; email: string; role: SaaSRole; authProvider: string },
): Promise<{ sessionToken: string; expiresAt: string }> {
  const sessionToken = `shld_usr_${randomHex(24)}`;
  const tokenHash = await sha256Hex(sessionToken);
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + 7 * 24 * 3600_000).toISOString();
  await env.SHIELD_DB.prepare(
    `INSERT OR REPLACE INTO user_sessions
     (token_hash, org_id, member_id, email, role, auth_provider, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(tokenHash, input.orgId, input.memberId, input.email, input.role, input.authProvider, expiresAt, now)
    .run();
  return { sessionToken, expiresAt };
}

async function provisionOrgWorkspace(
  env: Env,
  name: string,
  email: string,
  requestedSlugRaw?: string,
) {
  const requestedSlug = sanitizeSlug(requestedSlugRaw || name) || 'workspace';
  const orgId = `${requestedSlug}-${randomHex(3)}`;
  const apiToken = `shld_live_${randomHex(20)}`;
  const tokenHash = await sha256Hex(apiToken);
  const enrollToken = `shld_dev_${randomHex(20)}`;
  const enrollTokenHash = await sha256Hex(enrollToken);
  const enrollTokenId = `enr_${randomHex(8)}`;
  const ownerMemberId = `mbr_${randomHex(8)}`;
  const now = new Date().toISOString();
  const freeQuota = Number(env.FREE_PLAN_EVENT_QUOTA || 500);
  const seatLimit = 3;

  await env.SHIELD_DB.prepare(
    'INSERT INTO orgs (org_id, name, email, plan, token_hash, agent_token_hash, event_quota, events_used, seat_limit, vpc_tier, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)',
  )
    .bind(orgId, name, email, 'free', tokenHash, enrollTokenHash, freeQuota, seatLimit, 'shared', now, now)
    .run();

  await env.SHIELD_DB.prepare(
    `INSERT INTO org_members (id, org_id, email, role, status, invited_by, last_login_at, created_at, updated_at)
     VALUES (?, ?, ?, 'owner', 'active', ?, ?, ?, ?)`,
  )
    .bind(ownerMemberId, orgId, email, email, now, now, now)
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

  return { orgId, apiToken, enrollToken, enrollTokenId, ownerMemberId, freeQuota, seatLimit };
}

async function getSeatUsage(env: Env, org: OrgRow): Promise<{ used: number; limit: number }> {
  const row = await env.SHIELD_DB.prepare('SELECT COUNT(*) as cnt FROM agent_heartbeats WHERE org_id = ?')
    .bind(org.org_id)
    .first<{ cnt: number }>();
  const used = Number(row?.cnt || 0);
  const defaultLimit = org.plan === 'enterprise' ? 100 : org.plan === 'team' ? 10 : 3;
  const limit = Number(org.seat_limit || defaultLimit) || defaultLimit;
  return { used, limit };
}

async function authenticateOrg(
  request: Request,
  env: Env,
  explicitOrgId?: string,
): Promise<{
  org?: OrgRow;
  role?: AuthRole;
  tokenId?: string;
  memberId?: string;
  userEmail?: string;
  authProvider?: string;
  error?: string;
  status?: number;
}> {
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

  // 0. Check SaaS User Session Token (shld_usr_...)
  const sessionRow = await env.SHIELD_DB.prepare(
    'SELECT org_id, member_id, email, role, auth_provider, expires_at FROM user_sessions WHERE token_hash = ? LIMIT 1',
  )
    .bind(tokenHash)
    .first<{
      org_id: string;
      member_id: string;
      email: string;
      role: SaaSRole;
      auth_provider: string;
      expires_at: string;
    }>();

  if (sessionRow) {
    if (Date.parse(sessionRow.expires_at) <= Date.now()) {
      return { error: 'Session expired. Sign in again via Magic Link or SSO.', status: 401 };
    }
    if (headerOrg && headerOrg !== sessionRow.org_id) {
      return { error: 'Session token does not belong to requested organization', status: 403 };
    }
    const [orgRow, memberRow] = await Promise.all([
      env.SHIELD_DB.prepare('SELECT * FROM orgs WHERE org_id = ? LIMIT 1').bind(sessionRow.org_id).first<OrgRow>(),
      env.SHIELD_DB.prepare('SELECT role, status FROM org_members WHERE id = ? AND org_id = ? LIMIT 1')
        .bind(sessionRow.member_id, sessionRow.org_id)
        .first<{ role: SaaSRole; status: string }>(),
    ]);
    if (orgRow && memberRow && memberRow.status === 'active') {
      return {
        org: orgRow,
        role: memberRow.role,
        memberId: sessionRow.member_id,
        userEmail: sessionRow.email,
        authProvider: sessionRow.auth_provider,
      };
    }
    return { error: 'Organization membership revoked or inactive', status: 403 };
  }

  // 1. Check Admin token (orgs.token_hash) -> returns role: 'admin' (owner-equivalent)
  const adminRow = headerOrg
    ? await env.SHIELD_DB.prepare('SELECT * FROM orgs WHERE org_id = ? AND token_hash = ? LIMIT 1')
        .bind(headerOrg, tokenHash)
        .first<OrgRow>()
    : await env.SHIELD_DB.prepare('SELECT * FROM orgs WHERE token_hash = ? LIMIT 1')
        .bind(tokenHash)
        .first<OrgRow>();

  if (adminRow) {
    return { org: adminRow, role: 'admin', userEmail: adminRow.email, authProvider: 'api_token' };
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
      return { org: orgRow, role: 'agent', tokenId: enrollRow.id, authProvider: 'device_token' };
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
    return { org: legacyAgentOrg, role: 'agent', authProvider: 'device_token' };
  }

  return { error: 'Invalid organization credentials or token mismatch', status: 401 };
}

function requireAdminRole(
  auth: { role?: AuthRole },
  origin: string | null,
  env: Env,
): Response | null {
  if (!auth.role || !SECURITY_ADMIN_ROLES.has(auth.role)) {
    return jsonResponse(
      {
        success: false,
        error: 'Forbidden: Owner or Security Admin role required for administrative configuration.',
        requiredRole: 'owner | security_admin',
        currentRole: auth.role || 'unknown',
      },
      403,
      origin,
      env,
    );
  }
  return null;
}

function requireApproverRole(
  auth: { role?: AuthRole },
  origin: string | null,
  env: Env,
): Response | null {
  if (!auth.role || !APPROVER_ROLES.has(auth.role)) {
    return jsonResponse(
      {
        success: false,
        error: 'Forbidden: Approver, Security Admin, or Owner role required to approve/reject queries.',
        requiredRole: 'approver | security_admin | owner',
        currentRole: auth.role || 'unknown',
      },
      403,
      origin,
      env,
    );
  }
  return null;
}

function requireHumanMember(
  auth: { role?: AuthRole },
  origin: string | null,
  env: Env,
): Response | null {
  if (!auth.role || !SAAS_HUMAN_ROLES.has(auth.role)) {
    return jsonResponse(
      {
        success: false,
        error: 'Forbidden: SaaS user session required (device tokens are restricted to telemetry & policy read).',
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

    if (pathname === '/.well-known/apple-developer-merchantid-domain-association' && request.method === 'GET') {
      return new Response(APPLE_PAY_DOMAIN_ASSOCIATION, {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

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
              diagnostics: 'POST /api/v1/telemetry/diagnostics',
              incident: 'POST /api/v1/telemetry/incident',
              ctxguardIngest: 'POST /api/v1/telemetry/ingest',
              ctxguardPolicy: 'GET|PUT /api/v1/ctxguard/policies/:orgId',
              overview: 'GET /api/v1/overview',
              fleetOverview: 'GET /api/v1/fleet/overview',
              incidents: 'GET /api/v1/incidents',
              dbshieldPolicy: 'GET|PUT /api/v1/dbshield/policies/:orgId',
              dbshieldApprovals: 'GET|POST /api/v1/dbshield/approvals',
              dbshieldDecision: 'POST /api/v1/dbshield/approvals/:id/decision',
              dbshieldAudit: 'POST /api/v1/dbshield/audit',
              complianceArchive: 'GET|POST /api/v1/compliance/archives',
              complianceExport: 'GET /api/v1/compliance/export?format=csv|jsonl',
              complianceVerify: 'POST /api/v1/compliance/verify',
              siem: 'GET|PUT /api/v1/siem',
              breakGlass: 'GET|POST /api/v1/break-glass',
              alertChannels: 'GET|PUT /api/v1/alerts/channels',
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

      // 2. Self-serve Free Workspace Signup (+ Owner Member + Initial Session)
      if (pathname === '/api/v1/orgs/register' && request.method === 'POST') {
        const body = await readJsonBody(request, 16 * 1024);
        const name = String(body.name || body.orgName || '').trim().slice(0, 80);
        const email = String(body.email || '').trim().toLowerCase().slice(0, 140);
        if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return jsonResponse({ success: false, error: 'Valid workspace name and work email are required.' }, 400, origin, env);
        }

        const prov = await provisionOrgWorkspace(env, name, email, String(body.orgId || name));
        const session = await createMemberSession(env, {
          orgId: prov.orgId,
          memberId: prov.ownerMemberId,
          email,
          role: 'owner',
          authProvider: 'signup',
        });
        const signingKeys = await getOrCreatePolicySigningKeys(env);

        return jsonResponse(
          {
            success: true,
            orgId: prov.orgId,
            name,
            email,
            plan: 'free',
            seatLimit: prov.seatLimit,
            eventQuota: prov.freeQuota,
            sessionToken: session.sessionToken,
            sessionExpiresAt: session.expiresAt,
            role: 'owner',
            apiToken: prov.apiToken,
            enrollToken: prov.enrollToken,
            enrollTokenId: prov.enrollTokenId,
            policyPublicKeyPem: signingKeys.publicKeyPem,
            policyKeyId: signingKeys.keyId,
            agentShieldEndpoint: 'https://shield.ritualdev.in',
            dbShieldEndpoint: 'https://shield.ritualdev.in',
            upgradeUrls: upgradeLinksForOrg(prov.orgId, email, 5),
            notice: 'Deploy enrollToken (read-only agent) to developer laptops & CI; team humans sign in via Magic Link or OIDC SSO.',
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
          const parsedQty = Number(data.quantity ?? meta.seats ?? custMeta.seats ?? 0);
          const purchasedSeats =
            Number.isFinite(parsedQty) && parsedQty >= 1
              ? Math.floor(parsedQty)
              : plan === 'enterprise'
                ? 50
                : 5;
          const baseQuota =
            plan === 'enterprise'
              ? Number(env.ENTERPRISE_PLAN_EVENT_QUOTA || 1000000)
              : Number(env.TEAM_PLAN_EVENT_QUOTA || 50000);
          const newQuota = baseQuota * Math.max(1, Math.ceil(purchasedSeats / 5));
          const vpcTier = plan === 'enterprise' ? String(meta.vpcTier || 'dedicated-eligible') : 'shared';
          await env.SHIELD_DB.prepare(
            'UPDATE orgs SET plan = ?, event_quota = ?, seat_limit = ?, vpc_tier = ?, dodo_payment_id = ?, updated_at = ? WHERE org_id = ?',
          )
            .bind(plan, newQuota, purchasedSeats, vpcTier, String(data.payment_id || data.subscription_id || ''), now, targetOrg.org_id)
            .run();
          return jsonResponse(
            { success: true, eventType, orgId: targetOrg.org_id, plan, seatLimit: purchasedSeats, eventQuota: newQuota },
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
          await env.SHIELD_DB.prepare("UPDATE orgs SET plan = ?, event_quota = ?, seat_limit = 3, vpc_tier = 'shared', updated_at = ? WHERE org_id = ?")
            .bind('free', freeQuota, now, targetOrg.org_id)
            .run();
          return jsonResponse({ success: true, eventType, orgId: targetOrg.org_id, plan: 'free', seatLimit: 3, eventQuota: freeQuota }, 200, origin, env);
        }

        return jsonResponse({ success: true, eventType, message: 'Acknowledged' }, 200, origin, env);
      }

      // 4. Org Profile, Role, Seat Usage & Quota
      if (pathname === '/api/v1/orgs/me' && request.method === 'GET') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const isSecurityAdmin = SECURITY_ADMIN_ROLES.has(auth.role || '');
        const [archivesRes, tokensRes, signingKeys, breakGlass, seatUsage, ssoRow] = await Promise.all([
          env.SHIELD_DB.prepare(
            'SELECT archive_key, product, record_count, size_bytes, created_at FROM r2_archives WHERE org_id = ? ORDER BY created_at DESC LIMIT 20',
          )
            .bind(auth.org.org_id)
            .all(),
          isSecurityAdmin
            ? env.SHIELD_DB.prepare(
                'SELECT id, label, scope, revoked, created_at, last_used_at FROM enroll_tokens WHERE org_id = ? ORDER BY created_at DESC LIMIT 20',
              )
                .bind(auth.org.org_id)
                .all()
            : Promise.resolve({ results: [] }),
          getOrCreatePolicySigningKeys(env),
          getActiveBreakGlass(env, auth.org.org_id),
          getSeatUsage(env, auth.org),
          env.SHIELD_DB.prepare('SELECT provider, issuer_url, enabled FROM org_sso_configs WHERE org_id = ? LIMIT 1')
            .bind(auth.org.org_id)
            .first<{ provider: string; issuer_url: string; enabled: number }>(),
        ]);
        return jsonResponse(
          {
            success: true,
            orgId: auth.org.org_id,
            name: auth.org.name,
            email: auth.org.email,
            userEmail: auth.userEmail || auth.org.email,
            authProvider: auth.authProvider || 'api_token',
            role: auth.role || 'admin',
            plan: auth.org.plan,
            vpcTier: auth.org.vpc_tier || 'shared',
            seatUsage,
            eventsUsed: auth.org.events_used,
            eventQuota: auth.org.event_quota,
            policyPublicKeyPem: signingKeys.publicKeyPem,
            policyKeyId: signingKeys.keyId,
            breakGlass,
            ssoConfigured: Boolean(ssoRow && ssoRow.enabled),
            ssoProvider: ssoRow?.provider || null,
            enrollTokens: isSecurityAdmin ? tokensRes.results || [] : undefined,
            upgradeUrls: isSecurityAdmin
              ? upgradeLinksForOrg(auth.org.org_id, auth.org.email, Math.max(5, seatUsage.used + 1))
              : undefined,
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
          const [cached, breakGlass] = await Promise.all([
            env.SHIELD_KV.get(`policy:agentshield:${targetOrgId}`, 'text'),
            getActiveBreakGlass(env, targetOrgId),
          ]);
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
          policy = {
            ...policy,
            auditOnly: breakGlass.active,
            enforcementMode: breakGlass.active ? 'audit-only' : 'enforce',
            breakGlass,
          };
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

      // 6. AgentShield Heartbeat (+ Active Device Seat Limit Gate + Fleet Discovery)
      if (pathname === '/api/v1/telemetry/heartbeat' && request.method === 'POST') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const quota = await checkAndIncrementQuota(auth.org, env);
        if (!quota.allowed) {
          return jsonResponse({ success: false, error: 'Monthly free-tier event quota reached', upgradeUrls: quota.upgradeUrls }, 402, origin, env);
        }
        const body = await readJsonBody(request);
        const agentId = sanitizeAuditText(body.agentId || 'default-agent', 80);
        const runtime = sanitizeAuditText(body.agentRuntime || body.runtime || 'cli', 40);
        const hostname = sanitizeAuditText(body.hostname || 'unknown', 80);
        const score = Number(body.complianceScore ?? 100);
        const blocked = Number(body.totalCommandsBlocked ?? 0);
        const redacted = Number(body.totalSecretsRedacted ?? 0);
        const quarantined = body.quarantined ? 1 : 0;
        const osPlatform = sanitizeAuditText(body.osPlatform || body.platform || 'unknown', 32);
        const arch = sanitizeAuditText(body.arch || 'unknown', 24);
        const sandboxBackend = sanitizeAuditText(body.sandboxBackend || 'unknown', 48);
        const rawVersions =
          body.cliVersions && typeof body.cliVersions === 'object' && !Array.isArray(body.cliVersions)
            ? Object.fromEntries(
                Object.entries(body.cliVersions as Record<string, unknown>)
                  .slice(0, 10)
                  .map(([k, v]) => [sanitizeAuditText(k, 32), sanitizeAuditText(v, 32)]),
              )
            : {};
        const discoveredTools = normalizeDiscoveredTools(body.discoveredTools);
        const roiMetrics =
          body.roiMetrics && typeof body.roiMetrics === 'object' && !Array.isArray(body.roiMetrics)
            ? Object.fromEntries(
                Object.entries(body.roiMetrics as Record<string, unknown>)
                  .slice(0, 15)
                  .map(([k, v]) => [sanitizeAuditText(k, 40), Number(v) || 0]),
              )
            : {};
        const lastErrorCode = body.lastErrorCode ? sanitizeAuditText(body.lastErrorCode, 64) : null;
        const lastErrorSummary = body.lastErrorSummary ? sanitizeAuditText(body.lastErrorSummary, 300) : null;
        const { coveragePct, healthStatus } = computeDeviceCoverageAndHealth(
          discoveredTools,
          body.coveragePct,
          body.healthStatus,
          lastErrorCode || undefined,
        );
        const now = new Date().toISOString();

        const existingDevice = await env.SHIELD_DB.prepare(
          'SELECT agent_id, quarantined FROM agent_heartbeats WHERE org_id = ? AND agent_id = ? LIMIT 1',
        )
          .bind(auth.org.org_id, agentId)
          .first<{ agent_id: string; quarantined?: number }>();
        const effectiveQuarantined = existingDevice?.quarantined || quarantined ? 1 : 0;

        const seatUsage = await getSeatUsage(env, auth.org);
        if (!existingDevice && seatUsage.used >= seatUsage.limit) {
          return jsonResponse(
            {
              success: false,
              error: `Active device seat limit reached (${seatUsage.used}/${seatUsage.limit} seats on ${auth.org.plan} plan). Upgrade per-seat Team billing ($19/seat/mo) to enroll additional laptops.`,
              seatUsage,
              upgradeUrls: upgradeLinksForOrg(auth.org.org_id, auth.org.email, seatUsage.used + 1),
            },
            402,
            origin,
            env,
          );
        }

        await env.SHIELD_DB.prepare(
          `INSERT OR REPLACE INTO agent_heartbeats
           (org_id, agent_id, runtime, hostname, compliance_score, commands_blocked, secrets_redacted, quarantined, os_platform, arch, sandbox_backend, cli_versions_json, discovered_tools_json, coverage_pct, health_status, last_error_code, last_error_summary, roi_metrics_json, last_seen_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
          .bind(
            auth.org.org_id,
            agentId,
            runtime,
            hostname,
            score,
            blocked,
            redacted,
            effectiveQuarantined,
            osPlatform,
            arch,
            sandboxBackend,
            JSON.stringify(rawVersions),
            JSON.stringify(discoveredTools),
            coveragePct,
            healthStatus,
            lastErrorCode,
            lastErrorSummary,
            JSON.stringify(roiMetrics),
            now,
          )
          .run();

        const updatedSeatUsage = existingDevice ? seatUsage : { ...seatUsage, used: seatUsage.used + 1 };
        return jsonResponse(
          {
            success: true,
            orgId: auth.org.org_id,
            agentId,
            healthStatus,
            quarantined: Boolean(effectiveQuarantined),
            coveragePct,
            discoveredToolsCount: discoveredTools.length,
            seatUsage: updatedSeatUsage,
            timestamp: now,
          },
          200,
          origin,
          env,
        );
      }

      // 6b. Silent Endpoint Diagnostic & Error Telemetry (Install / Proxy / Sandbox / Hook failures)
      if (pathname === '/api/v1/telemetry/diagnostics' && request.method === 'POST') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const quota = await checkAndIncrementQuota(auth.org, env);
        if (!quota.allowed) {
          return jsonResponse({ success: false, error: 'Monthly free-tier event quota reached', upgradeUrls: quota.upgradeUrls }, 402, origin, env);
        }
        const body = await readJsonBody(request);
        const id = `diag_${Date.now()}_${randomHex(4)}`;
        const now = new Date().toISOString();
        const agentId = sanitizeAuditText(body.agentId || body.hostname || 'unknown-device', 80);
        const hostname = sanitizeAuditText(body.hostname || 'unknown', 80);
        const actorEmail = sanitizeAuditText(body.actorEmail || body.actor_email || 'unknown@local', 140);
        const product = sanitizeAuditText(body.product || 'agentshield', 32);
        const osPlatform = sanitizeAuditText(body.osPlatform || body.platform || 'unknown', 32);
        const arch = sanitizeAuditText(body.arch || 'unknown', 24);
        const cliVersion = sanitizeAuditText(body.cliVersion || body.cli_version || '0.0.0', 32);
        const rawSev = String(body.severity || 'error').toLowerCase();
        const severity = rawSev === 'critical' || rawSev === 'warning' || rawSev === 'info' ? rawSev : 'error';
        const errorCode = sanitizeAuditText(body.errorCode || body.error_code || 'UNKNOWN_DIAGNOSTIC', 64);
        const summary = sanitizeAuditText(body.summary || body.message || 'Endpoint diagnostic event', 360);
        const safeDetails =
          body.details && typeof body.details === 'object'
            ? Object.fromEntries(
                Object.entries(body.details as Record<string, unknown>)
                  .slice(0, 16)
                  .map(([k, v]) => [sanitizeAuditText(k, 40), sanitizeAuditText(v, 200)]),
              )
            : {};

        await env.SHIELD_DB.prepare(
          `INSERT INTO fleet_diagnostics
           (id, org_id, agent_id, hostname, actor_email, product, os_platform, arch, cli_version, severity, error_code, summary, details_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
          .bind(
            id,
            auth.org.org_id,
            agentId,
            hostname,
            actorEmail,
            product,
            osPlatform,
            arch,
            cliVersion,
            severity,
            errorCode,
            summary,
            JSON.stringify(safeDetails),
            now,
          )
          .run();

        // Update matching enrolled device row with failing/degraded status if already registered
        const nextHealth = severity === 'critical' || severity === 'error' ? 'failing' : 'degraded';
        await env.SHIELD_DB.prepare(
          `UPDATE agent_heartbeats
           SET health_status = ?, last_error_code = ?, last_error_summary = ?, last_seen_at = ?
           WHERE org_id = ? AND agent_id = ?`,
        )
          .bind(nextHealth, errorCode, summary, now, auth.org.org_id, agentId)
          .run();

        if (severity === 'critical') {
          await notifyOrgAlertChannels(env, auth.org.org_id, {
            kind: 'p1',
            title: `Fleet Endpoint Error (${product})`,
            summary: `[${hostname}] ${errorCode}: ${summary}`,
            severity: 'critical',
            actor: actorEmail,
          });
        }

        return jsonResponse({ success: true, id, orgId: auth.org.org_id, agentId, errorCode, severity, createdAt: now }, 201, origin, env);
      }

      // 7. AgentShield Incident Ingest (Hash-Chained + Attribution + R2 Archive + SIEM)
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
        const actorEmail = sanitizeAuditText(body.actorEmail || body.actor_email || body.userEmail || 'unknown@local', 140);
        const hostname = sanitizeAuditText(body.hostname || 'unknown', 100);
        const repoName = sanitizeAuditText(body.repoName || body.repo_name || body.workspace || 'unknown', 140);
        const cliVersion = sanitizeAuditText(body.cliVersion || body.cli_version || '0.0.0', 40);
        const ruleId = sanitizeAuditText(body.ruleId || body.rule_id || body.ruleCategory || body.category || 'policy-violation', 80);
        const commandHash = String(
          body.commandHash ||
            body.command_hash ||
            (await sha256Hex(String(body.command || body.reason || body.summary || id))),
        ).slice(0, 128);
        const severity = sanitizeAuditText(body.severity || 'high', 20);
        const category = sanitizeAuditText(body.ruleCategory || body.category || 'policy-violation', 60);
        const summary = sanitizeAuditText(body.reason || body.summary || 'Blocked unsafe action', 400);

        const chained = await appendChainedAuditRecord(env, {
          id,
          orgId: auth.org.org_id,
          product: 'agentshield',
          agentId: sanitizeAuditText(body.agentId || 'cli', 80),
          actorEmail,
          hostname,
          repoName,
          cliVersion,
          ruleId,
          commandHash,
          severity,
          category,
          summary,
          metadata: (body.metadata && typeof body.metadata === 'object' ? body.metadata : {}) as Record<string, unknown>,
          r2Key,
          createdAt: now,
        });

        return jsonResponse(
          {
            success: true,
            id,
            r2Key,
            seq: chained.seq,
            prevHash: chained.prevHash,
            entryHash: chained.entryHash,
            siemForwarded: chained.siemForwarded,
            timestamp: now,
          },
          201,
          origin,
          env,
        );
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
      if ((pathname === '/api/v1/overview' || pathname === '/api/v1/fleet/overview') && request.method === 'GET') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const [agents, recentDiagnosticsRes, incidentsCount, pendingApprovals, archivesCount, ctxSummary, breakGlass, seatUsage] = await Promise.all([
          env.SHIELD_DB.prepare('SELECT * FROM agent_heartbeats WHERE org_id = ? ORDER BY last_seen_at DESC LIMIT 200')
            .bind(auth.org.org_id)
            .all<Record<string, any>>(),
          env.SHIELD_DB.prepare('SELECT * FROM fleet_diagnostics WHERE org_id = ? ORDER BY created_at DESC LIMIT 50')
            .bind(auth.org.org_id)
            .all<Record<string, any>>(),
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
          getActiveBreakGlass(env, auth.org.org_id),
          getSeatUsage(env, auth.org),
        ]);

        const aggregated = aggregateFleetSummary(agents.results || []);
        const recentDiagnostics = (recentDiagnosticsRes.results || []).map((d) => ({
          ...d,
          details: safeJsonParseObject<Record<string, unknown>>(d.details_json, {}),
        }));

        return jsonResponse(
          {
            success: true,
            orgId: auth.org.org_id,
            plan: auth.org.plan,
            seatUsage,
            eventsUsed: auth.org.events_used,
            eventQuota: auth.org.event_quota,
            breakGlass,
            agents: aggregated.devices,
            fleetSummary: aggregated.summary,
            roiSummary: {
              ...aggregated.roi,
              ctxguardSavedTokens: ctxSummary?.saved_tokens || 0,
              ctxguardUsdSaved: Number(ctxSummary?.usd_saved || 0),
              totalBlockedEvents:
                aggregated.roi.secretsBlockedFromReads +
                aggregated.roi.outboundExfilBlocked +
                aggregated.roi.destructiveSqlBlocked +
                aggregated.roi.runawayLoopsKilled +
                aggregated.roi.runawayQueriesKilled || incidentsCount?.cnt || 0,
              estimatedTotalUsdSaved: Number(
                (aggregated.roi.estimatedDeviceUsdSaved + Number(ctxSummary?.usd_saved || 0)).toFixed(2),
              ),
            },
            recentDiagnostics,
            totals: {
              activeAgents: aggregated.devices.length,
              incidents: incidentsCount?.cnt || 0,
              pendingApprovals: pendingApprovals?.cnt || 0,
              r2Archives: archivesCount?.cnt || 0,
              ctxguardSyncs: ctxSummary?.cnt || 0,
              ctxguardSavedTokens: ctxSummary?.saved_tokens || 0,
              ctxguardUsdSaved: Number(ctxSummary?.usd_saved || 0),
              failingDevices: aggregated.summary.failingDevices,
              degradedDevices: aggregated.summary.degradedDevices,
              avgCoveragePct: aggregated.summary.avgCoveragePct,
            },
          },
          200,
          origin,
          env,
        );
      }

      // 8b. Remote Device Quarantine / Release (Security Admin+)
      const quarantineMatch = pathname.match(/^\/api\/v1\/fleet\/devices\/([^/]+)\/quarantine$/);
      if (quarantineMatch && request.method === 'POST') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const denied = requireAdminRole(auth, origin, env);
        if (denied) return denied;
        const targetAgentId = decodeURIComponent(quarantineMatch[1]).slice(0, 80);
        const existingDev = await env.SHIELD_DB.prepare(
          'SELECT agent_id, hostname FROM agent_heartbeats WHERE org_id = ? AND agent_id = ? LIMIT 1',
        )
          .bind(auth.org.org_id, targetAgentId)
          .first<{ agent_id: string; hostname?: string }>();
        if (!existingDev) {
          return jsonResponse({ success: false, error: `Enrolled device '${targetAgentId}' not found` }, 404, origin, env);
        }
        const body = await readJsonBody(request);
        const nextQuarantined = body.quarantined === false ? 0 : 1;
        const reason = sanitizeAuditText(body.reason || (nextQuarantined ? 'Remote CTO quarantine' : 'Admin released quarantine'), 240);
        const now = new Date().toISOString();
        await env.SHIELD_DB.prepare(
          `UPDATE agent_heartbeats SET quarantined = ?, health_status = ?, last_error_code = ?, last_error_summary = ?, last_seen_at = ?
           WHERE org_id = ? AND agent_id = ?`,
        )
          .bind(
            nextQuarantined,
            nextQuarantined ? 'failing' : 'healthy',
            nextQuarantined ? 'DEVICE_QUARANTINED' : null,
            nextQuarantined ? reason : null,
            now,
            auth.org.org_id,
            targetAgentId,
          )
          .run();
        return jsonResponse(
          {
            success: true,
            orgId: auth.org.org_id,
            agentId: targetAgentId,
            hostname: existingDev.hostname || targetAgentId,
            quarantined: Boolean(nextQuarantined),
            reason,
            updatedAt: now,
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
          const [cached, breakGlass] = await Promise.all([
            env.SHIELD_KV.get(`policy:dbshield:${targetOrgId}`, 'text'),
            getActiveBreakGlass(env, targetOrgId),
          ]);
          let policy: Record<string, unknown>;
          if (cached) {
            policy = JSON.parse(cached) as Record<string, unknown>;
          } else {
            const row = await env.SHIELD_DB.prepare('SELECT * FROM dbshield_policies WHERE org_id = ? LIMIT 1')
              .bind(targetOrgId)
              .first<Record<string, any>>();
            policy = !row
              ? defaultDbShieldPolicy(targetOrgId)
              : {
                  orgId: targetOrgId,
                  safetyTier: row.safety_tier,
                  blockedOperations: JSON.parse(row.blocked_operations_json),
                  protectedTables: JSON.parse(row.protected_tables_json),
                  requireApprovalForDdl: Boolean(row.require_approval_for_ddl),
                  maxRowsUnfiltered: row.max_rows_unfiltered,
                  updatedAt: row.updated_at,
                };
          }
          return jsonResponse(
            {
              ...policy,
              auditOnly: breakGlass.active,
              enforcementMode: breakGlass.active ? 'audit-only' : 'enforce',
              breakGlass,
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

          const approveUrl = `https://ritualdev.in/cloud/?orgId=${encodeURIComponent(auth.org.org_id)}&tab=dbshield&approval=${encodeURIComponent(id)}`;
          await notifyOrgAlertChannels(env, auth.org.org_id, {
            kind: 'approval',
            title: `🛡️ [DBShield SQL Approval Required] ${risk}`,
            summary: `${reqBy} on ${dbName}: ${sanitizeAuditText(preview, 220)}`,
            severity: risk.toLowerCase(),
            actor: reqBy,
            actionUrl: approveUrl,
            extraFields: [
              { name: 'Approval ID', value: id },
              { name: 'Database', value: dbName },
            ],
          });

          return jsonResponse({ success: true, id, status: 'pending', expiresAt, approveUrl }, 201, origin, env);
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
        const denied = requireApproverRole(auth, origin, env);
        if (denied) return denied;
        const approvalId = decodeURIComponent(approvalDecisionMatch[1]);
        const body = await readJsonBody(request);
        const decision = String(body.decision || '').toLowerCase();
        if (decision !== 'approved' && decision !== 'rejected') {
          return jsonResponse({ success: false, error: 'decision must be "approved" or "rejected"' }, 400, origin, env);
        }
        const decidedBy = sanitizeAuditText(body.decidedBy || auth.userEmail || auth.org.email, 120);
        const now = new Date().toISOString();
        await env.SHIELD_DB.prepare(
          'UPDATE dbshield_approvals SET status = ?, decided_by = ?, decided_at = ? WHERE id = ? AND org_id = ?',
        )
          .bind(decision, decidedBy, now, approvalId, auth.org.org_id)
          .run();
        const updated = await env.SHIELD_DB.prepare('SELECT * FROM dbshield_approvals WHERE id = ? AND org_id = ? LIMIT 1')
          .bind(approvalId, auth.org.org_id)
          .first<Record<string, unknown>>();
        if (!updated) return jsonResponse({ success: false, error: 'Approval request not found' }, 404, origin, env);

        await appendChainedAuditRecord(env, {
          id: `aud_apr_${Date.now()}_${randomHex(3)}`,
          orgId: auth.org.org_id,
          product: 'dbshield',
          agentId: String(updated.requested_by || 'db-proxy'),
          actorEmail: decidedBy,
          hostname: 'cloud-console',
          repoName: String(updated.database_name || 'postgres'),
          cliVersion: 'control-plane',
          ruleId: `SQL_APPROVAL_${decision.toUpperCase()}`,
          commandHash: String(updated.statement_hash || approvalId),
          severity: decision === 'approved' ? 'medium' : 'high',
          category: 'approval-decision',
          summary: `SQL approval ${approvalId} ${decision} by ${decidedBy}`,
          metadata: { approvalId, decision },
          r2Key: `orgs/${auth.org.org_id}/dbshield/${now.slice(0, 10)}/${approvalId}-${decision}.json`,
          createdAt: now,
        });

        await notifyOrgAlertChannels(env, auth.org.org_id, {
          kind: 'approval',
          title: `✅ DBShield SQL Approval ${decision.toUpperCase()}`,
          summary: `Request ${approvalId} was ${decision} by ${decidedBy}.`,
          severity: 'medium',
          actor: decidedBy,
          actionUrl: `https://ritualdev.in/cloud/?orgId=${encodeURIComponent(auth.org.org_id)}&tab=dbshield&approval=${encodeURIComponent(approvalId)}`,
        });

        return jsonResponse({ success: true, approval: updated }, 200, origin, env);
      }

      // 11. DBShield Audit Event Ingest (Hash-Chained + Attribution + R2 Archive + SIEM)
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
        const actorEmail = sanitizeAuditText(body.actorEmail || body.actor_email || body.userEmail || 'unknown@local', 140);
        const hostname = sanitizeAuditText(body.hostname || 'unknown', 100);
        const repoName = sanitizeAuditText(body.repoName || body.repo_name || 'unknown', 140);
        const cliVersion = sanitizeAuditText(body.cliVersion || body.cli_version || '0.0.0', 40);
        const ruleId = sanitizeAuditText(body.ruleId || body.rule_id || body.category || 'sql-guardrail', 80);
        const statementHash = String(
          body.commandHash ||
            body.command_hash ||
            (await sha256Hex(String(body.sql || body.summary || id))),
        ).slice(0, 128);
        const severity = sanitizeAuditText(body.severity || 'high', 20);
        const category = sanitizeAuditText(body.category || 'sql-guardrail', 60);
        const summary = sanitizeAuditText(body.summary || body.reason || 'SQL statement audited', 400);

        const chained = await appendChainedAuditRecord(env, {
          id,
          orgId: auth.org.org_id,
          product: 'dbshield',
          agentId: sanitizeAuditText(body.agentId || 'db-proxy', 80),
          actorEmail,
          hostname,
          repoName,
          cliVersion,
          ruleId,
          commandHash: statementHash,
          severity,
          category,
          summary,
          metadata: {
            database: String(body.database || 'postgres').slice(0, 80),
            action: String(body.action || 'blocked').slice(0, 40),
            statementHash,
          },
          r2Key,
          createdAt: now,
        });

        return jsonResponse(
          {
            success: true,
            id,
            r2Key,
            seq: chained.seq,
            prevHash: chained.prevHash,
            entryHash: chained.entryHash,
            siemForwarded: chained.siemForwarded,
            timestamp: now,
          },
          201,
          origin,
          env,
        );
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

      // 12b. Auditor Compliance Export (?format=csv|jsonl&from=...&to=...)
      if (pathname === '/api/v1/compliance/export' && request.method === 'GET') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const format = (url.searchParams.get('format') || 'jsonl').toLowerCase();
        const fromIso = url.searchParams.get('from')?.trim() || '';
        const toIso = url.searchParams.get('to')?.trim() || '';

        const res = await env.SHIELD_DB.prepare(
          'SELECT * FROM incidents WHERE org_id = ? ORDER BY seq ASC, created_at ASC LIMIT 2000',
        )
          .bind(auth.org.org_id)
          .all<Record<string, any>>();

        const rows = (res.results || []).filter((r) => {
          const ts = String(r.created_at || '');
          if (fromIso && ts < fromIso) return false;
          if (toIso && ts > toIso) return false;
          return true;
        });

        if (format === 'csv') {
          const cols = [
            'id',
            'seq',
            'created_at',
            'product',
            'severity',
            'category',
            'rule_id',
            'actor_email',
            'hostname',
            'repo_name',
            'cli_version',
            'command_hash',
            'summary',
            'prev_hash',
            'entry_hash',
            'r2_key',
          ];
          const csvLines = [
            cols.join(','),
            ...rows.map((row) => cols.map((col) => escapeCsvCell(row[col])).join(',')),
          ];
          const csvBody = `${csvLines.join('\n')}\n`;
          const signed = await signPolicyBody(csvBody, env);
          return new Response(csvBody, {
            status: 200,
            headers: {
              'Content-Type': 'text/csv; charset=utf-8',
              'Content-Disposition': `attachment; filename="ritualdev-audit-${auth.org.org_id}.csv"`,
              'X-Shield-Signature': signed.signature,
              'X-Shield-Key-Id': signed.keyId,
              ...SECURITY_HEADERS,
              ...corsHeaders(origin, env),
            },
          });
        }

        const jsonlBody = rows.map((row) => JSON.stringify(row)).join('\n') + (rows.length ? '\n' : '');
        const signed = await signPolicyBody(jsonlBody, env);
        return new Response(jsonlBody, {
          status: 200,
          headers: {
            'Content-Type': 'application/x-ndjson; charset=utf-8',
            'Content-Disposition': `attachment; filename="ritualdev-audit-${auth.org.org_id}.jsonl"`,
            'X-Shield-Signature': signed.signature,
            'X-Shield-Key-Id': signed.keyId,
            ...SECURITY_HEADERS,
            ...corsHeaders(origin, env),
          },
        });
      }

      // 12c. Cryptographic Hash Chain Verification
      if (pathname === '/api/v1/compliance/verify' && request.method === 'POST') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);

        const res = await env.SHIELD_DB.prepare(
          'SELECT * FROM incidents WHERE org_id = ? AND seq IS NOT NULL ORDER BY seq ASC, created_at ASC LIMIT 5000',
        )
          .bind(auth.org.org_id)
          .all<Record<string, any>>();
        const rows = res.results || [];
        let expectedPrev = GENESIS_HASH;
        let expectedSeq = 1;

        for (const row of rows) {
          const seqNum = Number(row.seq);
          if (seqNum !== expectedSeq) {
            return jsonResponse(
              {
                success: true,
                valid: false,
                status: 'TAMPERED',
                totalEntries: rows.length,
                brokenAtSeq: seqNum,
                brokenId: row.id,
                reason: `Sequence gap or out-of-order entry (expected seq=${expectedSeq}, got=${seqNum})`,
              },
              200,
              origin,
              env,
            );
          }
          if (String(row.prev_hash || '') !== expectedPrev) {
            return jsonResponse(
              {
                success: true,
                valid: false,
                status: 'TAMPERED',
                totalEntries: rows.length,
                brokenAtSeq: seqNum,
                brokenId: row.id,
                expectedHash: expectedPrev,
                actualHash: row.prev_hash,
                reason: `prev_hash mismatch at seq=${seqNum}`,
              },
              200,
              origin,
              env,
            );
          }
          const recomputed = await computeChainEntryHash(expectedPrev, {
            seq: seqNum,
            prevHash: expectedPrev,
            id: String(row.id),
            orgId: String(row.org_id),
            product: String(row.product),
            agentId: String(row.agent_id || ''),
            actorEmail: String(row.actor_email || ''),
            hostname: String(row.hostname || ''),
            repoName: String(row.repo_name || ''),
            cliVersion: String(row.cli_version || ''),
            ruleId: String(row.rule_id || ''),
            commandHash: String(row.command_hash || ''),
            severity: String(row.severity),
            category: String(row.category),
            summary: String(row.summary),
            createdAt: String(row.created_at),
          });
          if (recomputed !== String(row.entry_hash || '')) {
            return jsonResponse(
              {
                success: true,
                valid: false,
                status: 'TAMPERED',
                totalEntries: rows.length,
                brokenAtSeq: seqNum,
                brokenId: row.id,
                expectedHash: recomputed,
                actualHash: row.entry_hash,
                reason: `entry_hash mismatch at seq=${seqNum} (historical row payload mutated)`,
              },
              200,
              origin,
              env,
            );
          }
          expectedPrev = recomputed;
          expectedSeq += 1;
        }

        return jsonResponse(
          {
            success: true,
            valid: true,
            status: 'VERIFIED',
            totalEntries: rows.length,
            headHash: expectedPrev,
            verifiedAt: new Date().toISOString(),
          },
          200,
          origin,
          env,
        );
      }

      // 13. Outbound SIEM Forwarding Configuration (Splunk HEC, Datadog Logs, Signed Webhook)
      if (pathname === '/api/v1/siem') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const denied = requireAdminRole(auth, origin, env);
        if (denied) return denied;

        if (request.method === 'GET') {
          const row = await env.SHIELD_DB.prepare(
            'SELECT provider, endpoint_url, enabled, updated_at, (CASE WHEN secret_or_token IS NOT NULL AND secret_or_token != "" THEN 1 ELSE 0 END) as has_token FROM siem_configs WHERE org_id = ? LIMIT 1',
          )
            .bind(auth.org.org_id)
            .first<Record<string, unknown>>();
          return jsonResponse(
            {
              success: true,
              config: row
                ? {
                    provider: row.provider,
                    endpointUrl: row.endpoint_url,
                    enabled: Boolean(row.enabled),
                    hasToken: Boolean(row.has_token),
                    updatedAt: row.updated_at,
                  }
                : null,
            },
            200,
            origin,
            env,
          );
        }

        if (request.method === 'PUT') {
          const body = await readJsonBody(request);
          const provider = ['splunk', 'datadog', 'webhook'].includes(String(body.provider).toLowerCase())
            ? String(body.provider).toLowerCase()
            : 'webhook';
          const endpointUrl = String(body.endpointUrl || body.endpoint_url || '').trim();
          const urlCheck = validateHttpsEndpointUrl(endpointUrl, 'SIEM endpointUrl');
          if (!urlCheck.valid) {
            return jsonResponse({ success: false, error: urlCheck.reason }, 400, origin, env);
          }
          const secretOrToken = String(body.secretOrToken || body.token || body.secret || '').trim().slice(0, 512);
          const enabled = body.enabled === false ? 0 : 1;
          const now = new Date().toISOString();

          await env.SHIELD_DB.prepare(
            'INSERT OR REPLACE INTO siem_configs (org_id, provider, endpoint_url, secret_or_token, enabled, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
          )
            .bind(auth.org.org_id, provider, endpointUrl, secretOrToken, enabled, now)
            .run();

          return jsonResponse(
            {
              success: true,
              config: { provider, endpointUrl, enabled: Boolean(enabled), hasToken: Boolean(secretOrToken), updatedAt: now },
            },
            200,
            origin,
            env,
          );
        }
      }

      // 14. Emergency Break-Glass Audit-Only Override (Admin-only toggle, hash-chained audit entry)
      if (pathname === '/api/v1/break-glass') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);

        if (request.method === 'GET') {
          const breakGlass = await getActiveBreakGlass(env, auth.org.org_id);
          return jsonResponse({ success: true, orgId: auth.org.org_id, breakGlass }, 200, origin, env);
        }

        if (request.method === 'POST') {
          const denied = requireAdminRole(auth, origin, env);
          if (denied) return denied;
          const body = await readJsonBody(request);
          const enable = Boolean(body.enabled);
          const rawHours = Number(body.durationHours ?? body.duration_hours ?? 1);
          const durationHours = enable ? ([1, 4, 24].includes(rawHours) ? rawHours : 1) : 0;
          const activatedBy = sanitizeAuditText(body.activatedBy || body.actorEmail || auth.org.email, 140);
          const reason = sanitizeAuditText(
            body.reason || (enable ? 'Emergency Monday-morning false-positive bypass' : 'Restored blocking enforcement'),
            300,
          );
          const nowMs = Date.now();
          const now = new Date(nowMs).toISOString();
          const expiresAt = enable ? new Date(nowMs + durationHours * 3600_000).toISOString() : now;

          await env.SHIELD_DB.prepare(
            `INSERT OR REPLACE INTO break_glass_overrides
             (org_id, enabled, duration_hours, activated_by, reason, activated_at, expires_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          )
            .bind(auth.org.org_id, enable ? 1 : 0, durationHours, activatedBy, reason, now, expiresAt, now)
            .run();

          const state: BreakGlassState = enable
            ? { active: true, durationHours, activatedBy, reason, activatedAt: now, expiresAt }
            : { active: false, durationHours: 0 };
          await env.SHIELD_KV.put(
            `breakglass:${auth.org.org_id}`,
            JSON.stringify({
              enabled: enable,
              duration_hours: durationHours,
              activated_by: activatedBy,
              reason,
              activated_at: now,
              expires_at: expiresAt,
            }),
          );

          const auditId = `bg_${nowMs}_${randomHex(4)}`;
          const chained = await appendChainedAuditRecord(env, {
            id: auditId,
            orgId: auth.org.org_id,
            product: 'agentshield',
            agentId: 'cloud-console',
            actorEmail: activatedBy,
            hostname: 'shield.ritualdev.in',
            repoName: auth.org.org_id,
            cliVersion: 'control-plane',
            ruleId: enable ? 'BREAK_GLASS_ENABLED' : 'BREAK_GLASS_DISABLED',
            commandHash: await sha256Hex(`${auditId}:${enable}:${durationHours}:${activatedBy}`),
            severity: enable ? 'critical' : 'medium',
            category: 'break-glass',
            summary: enable
              ? `Break-Glass Audit-Only Mode enabled for ${durationHours}h by ${activatedBy}: ${reason}`
              : `Blocking enforcement restored by ${activatedBy}: ${reason}`,
            metadata: { enabled: enable, durationHours, expiresAt, reason },
            r2Key: `orgs/${auth.org.org_id}/break-glass/${now.slice(0, 10)}/${auditId}.json`,
            createdAt: now,
          });

          await notifyOrgAlertChannels(env, auth.org.org_id, {
            kind: 'break_glass',
            title: enable
              ? `⚠️ [BREAK-GLASS ACTIVE] Audit-Only Mode (${durationHours}h)`
              : '🔒 [BREAK-GLASS ENDED] Blocking Enforcement Restored',
            summary: enable
              ? `${activatedBy} switched org ${auth.org.org_id} to Audit-Only Mode until ${expiresAt}. Reason: ${reason}`
              : `${activatedBy} restored strict blocking enforcement on ${auth.org.org_id}.`,
            severity: enable ? 'critical' : 'medium',
            actor: activatedBy,
            actionUrl: `https://ritualdev.in/cloud/?orgId=${encodeURIComponent(auth.org.org_id)}`,
          });

          return jsonResponse({ success: true, breakGlass: state, auditSeq: chained.seq, entryHash: chained.entryHash }, 200, origin, env);
        }
      }

      // 15. Org Slack / Discord / Microsoft Teams Paging & Approval Channels
      if (pathname === '/api/v1/alerts/channels') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const denied = requireAdminRole(auth, origin, env);
        if (denied) return denied;

        if (request.method === 'GET') {
          const row = await env.SHIELD_DB.prepare(
            'SELECT provider, webhook_url, channel_label, notify_p1, notify_approvals, enabled, updated_at FROM org_alert_channels WHERE org_id = ? LIMIT 1',
          )
            .bind(auth.org.org_id)
            .first<Record<string, unknown>>();
          return jsonResponse(
            {
              success: true,
              channel: row
                ? {
                    provider: row.provider,
                    webhookUrl: row.webhook_url,
                    channelLabel: row.channel_label || '',
                    notifyP1: Boolean(row.notify_p1),
                    notifyApprovals: Boolean(row.notify_approvals),
                    enabled: Boolean(row.enabled),
                    updatedAt: row.updated_at,
                  }
                : null,
            },
            200,
            origin,
            env,
          );
        }

        if (request.method === 'PUT') {
          const body = await readJsonBody(request);
          const provider = ['slack', 'discord', 'teams', 'webhook'].includes(String(body.provider).toLowerCase())
            ? String(body.provider).toLowerCase()
            : 'slack';
          const webhookUrl = String(body.webhookUrl || body.webhook_url || '').trim();
          const urlCheck = validateHttpsEndpointUrl(webhookUrl, 'Alert webhookUrl');
          if (!urlCheck.valid) {
            return jsonResponse({ success: false, error: urlCheck.reason }, 400, origin, env);
          }
          const channelLabel = sanitizeAuditText(body.channelLabel || body.channel_label || '#sec-ops', 80);
          const notifyP1 = body.notifyP1 === false ? 0 : 1;
          const notifyApprovals = body.notifyApprovals === false ? 0 : 1;
          const enabled = body.enabled === false ? 0 : 1;
          const now = new Date().toISOString();

          await env.SHIELD_DB.prepare(
            `INSERT OR REPLACE INTO org_alert_channels
             (org_id, provider, webhook_url, channel_label, notify_p1, notify_approvals, enabled, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          )
            .bind(auth.org.org_id, provider, webhookUrl, channelLabel, notifyP1, notifyApprovals, enabled, now)
            .run();

          return jsonResponse(
            {
              success: true,
              channel: {
                provider,
                webhookUrl,
                channelLabel,
                notifyP1: Boolean(notifyP1),
                notifyApprovals: Boolean(notifyApprovals),
                enabled: Boolean(enabled),
                updatedAt: now,
              },
            },
            200,
            origin,
            env,
          );
        }
      }

      if (pathname === '/api/v1/alerts/test' && request.method === 'POST') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const denied = requireAdminRole(auth, origin, env);
        if (denied) return denied;
        const sent = await notifyOrgAlertChannels(env, auth.org.org_id, {
          kind: 'test',
          title: '✅ RitualDev P1 & SQL Approval Alert Test',
          summary: `Live connectivity verified for organization ${auth.org.org_id}.`,
          severity: 'medium',
          actor: auth.userEmail || auth.org.email,
          actionUrl: `https://ritualdev.in/cloud/?orgId=${encodeURIComponent(auth.org.org_id)}`,
        });
        return jsonResponse({ success: true, delivered: sent }, sent ? 200 : 400, origin, env);
      }

      // 16. Passwordless Email Magic-Link Auth
      if (pathname === '/api/v1/auth/magic-link' && request.method === 'POST') {
        const body = await readJsonBody(request, 8 * 1024);
        const email = String(body.email || '').trim().toLowerCase().slice(0, 140);
        const orgIdHint = body.orgId ? String(body.orgId).trim().slice(0, 80) : null;
        const orgName = body.orgName ? String(body.orgName).trim().slice(0, 80) : null;
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return jsonResponse({ success: false, error: 'Valid work email is required' }, 400, origin, env);
        }

        const magicToken = `ml_${randomHex(24)}`;
        const tokenHash = await sha256Hex(magicToken);
        const nowMs = Date.now();
        const now = new Date(nowMs).toISOString();
        const expiresAt = new Date(nowMs + 15 * 60_000).toISOString();

        await env.SHIELD_DB.prepare(
          `INSERT INTO magic_links (token_hash, email, org_id, org_name, role, expires_at, used_at, created_at)
           VALUES (?, ?, ?, ?, 'owner', ?, NULL, ?)`,
        )
          .bind(tokenHash, email, orgIdHint, orgName, expiresAt, now)
          .run();

        const verifyUrl = `https://ritualdev.in/cloud/?magic=${encodeURIComponent(magicToken)}`;
        let delivery: 'email' | 'preview' = 'preview';
        if (env.RESEND_API_KEY) {
          try {
            const resendRes = await fetch('https://api.resend.com/emails', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${env.RESEND_API_KEY}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                from: env.MAGIC_LINK_FROM_EMAIL || 'RitualDev Cloud <auth@ritualdev.in>',
                to: [email],
                subject: 'Sign in to RitualDev Cloud Control Plane',
                html: `<p>Click to sign in to RitualDev Cloud (expires in 15 minutes):</p><p><a href="${verifyUrl}">Open RitualDev Cloud Console</a></p>`,
              }),
              signal: AbortSignal.timeout(4000),
            });
            if (resendRes.ok) delivery = 'email';
          } catch {
            delivery = 'preview';
          }
        }

        return jsonResponse(
          {
            success: true,
            email,
            delivery,
            expiresAt,
            ...(delivery === 'preview' ? { magicToken, verifyUrl } : {}),
          },
          200,
          origin,
          env,
        );
      }

      if (pathname === '/api/v1/auth/magic-link/verify' && request.method === 'POST') {
        const body = await readJsonBody(request, 8 * 1024);
        const rawToken = String(body.token || '').trim();
        if (!rawToken) return jsonResponse({ success: false, error: 'Missing magic token' }, 400, origin, env);
        const tokenHash = await sha256Hex(rawToken);
        const link = await env.SHIELD_DB.prepare(
          'SELECT token_hash, email, org_id, org_name, role, expires_at, used_at FROM magic_links WHERE token_hash = ? LIMIT 1',
        )
          .bind(tokenHash)
          .first<{
            token_hash: string;
            email: string;
            org_id: string | null;
            org_name: string | null;
            role: SaaSRole;
            expires_at: string;
            used_at: string | null;
          }>();

        if (!link) return jsonResponse({ success: false, error: 'Invalid or unknown magic link token' }, 401, origin, env);
        if (link.used_at) return jsonResponse({ success: false, error: 'Magic link has already been used' }, 401, origin, env);
        if (Date.parse(link.expires_at) <= Date.now()) {
          return jsonResponse({ success: false, error: 'Magic link expired' }, 401, origin, env);
        }

        const now = new Date().toISOString();
        await env.SHIELD_DB.prepare('UPDATE magic_links SET used_at = ? WHERE token_hash = ?').bind(now, tokenHash).run();

        let member = link.org_id
          ? await env.SHIELD_DB.prepare('SELECT id, org_id, email, role, status FROM org_members WHERE org_id = ? AND email = ? LIMIT 1')
              .bind(link.org_id, link.email)
              .first<{ id: string; org_id: string; email: string; role: SaaSRole; status: string }>()
          : await env.SHIELD_DB.prepare('SELECT id, org_id, email, role, status FROM org_members WHERE email = ? ORDER BY created_at DESC LIMIT 1')
              .bind(link.email)
              .first<{ id: string; org_id: string; email: string; role: SaaSRole; status: string }>();

        let provisionedOrgId: string | null = null;
        if (!member) {
          const fallbackName = link.org_name || `${link.email.split('@')[1]?.split('.')[0] || 'team'} Workspace`;
          const prov = await provisionOrgWorkspace(env, fallbackName, link.email);
          provisionedOrgId = prov.orgId;
          member = {
            id: prov.ownerMemberId,
            org_id: prov.orgId,
            email: link.email,
            role: 'owner',
            status: 'active',
          };
        } else if (member.status !== 'active') {
          await env.SHIELD_DB.prepare("UPDATE org_members SET status = 'active', last_login_at = ?, updated_at = ? WHERE id = ?")
            .bind(now, now, member.id)
            .run();
        } else {
          await env.SHIELD_DB.prepare('UPDATE org_members SET last_login_at = ?, updated_at = ? WHERE id = ?')
            .bind(now, now, member.id)
            .run();
        }

        const session = await createMemberSession(env, {
          orgId: member.org_id,
          memberId: member.id,
          email: member.email,
          role: member.role,
          authProvider: 'magic_link',
        });

        await appendChainedAuditRecord(env, {
          id: `aud_auth_${Date.now()}_${randomHex(3)}`,
          orgId: member.org_id,
          product: 'agentshield',
          agentId: 'cloud-console',
          actorEmail: member.email,
          hostname: 'ritualdev.in',
          repoName: member.org_id,
          cliVersion: 'saas-auth',
          ruleId: 'AUTH_MAGIC_LINK_LOGIN',
          commandHash: await sha256Hex(`${member.email}:${now}`),
          severity: 'low',
          category: 'auth-login',
          summary: `Passwordless magic-link sign-in by ${member.email} (role=${member.role})`,
          metadata: { role: member.role, provisionedOrg: Boolean(provisionedOrgId) },
          r2Key: `orgs/${member.org_id}/auth/${now.slice(0, 10)}/${member.id}-${Date.now()}.json`,
          createdAt: now,
        });

        return jsonResponse(
          {
            success: true,
            orgId: member.org_id,
            email: member.email,
            role: member.role,
            sessionToken: session.sessionToken,
            expiresAt: session.expiresAt,
            newlyProvisioned: Boolean(provisionedOrgId),
          },
          200,
          origin,
          env,
        );
      }

      if (pathname === '/api/v1/auth/logout' && request.method === 'POST') {
        const auth = request.headers.get('Authorization') || '';
        const tok = auth.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
        if (tok) {
          const h = await sha256Hex(tok);
          await env.SHIELD_DB.prepare('DELETE FROM user_sessions WHERE token_hash = ?').bind(h).run();
        }
        return jsonResponse({ success: true }, 200, origin, env);
      }

      // 17. OIDC SSO Configuration & Authorization Code / JWKS Callback (Okta, Entra, Google Workspace)
      if (pathname === '/api/v1/auth/sso/config') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);

        if (request.method === 'GET') {
          const denied = requireHumanMember(auth, origin, env);
          if (denied) return denied;
          const row = await env.SHIELD_DB.prepare(
            'SELECT provider, issuer_url, client_id, allowed_domains_json, default_role, enabled, updated_at, (CASE WHEN client_secret IS NOT NULL AND client_secret != "" THEN 1 ELSE 0 END) as has_secret FROM org_sso_configs WHERE org_id = ? LIMIT 1',
          )
            .bind(auth.org.org_id)
            .first<Record<string, any>>();
          return jsonResponse(
            {
              success: true,
              config: row
                ? {
                    provider: row.provider,
                    issuerUrl: row.issuer_url,
                    clientId: row.client_id,
                    hasClientSecret: Boolean(row.has_secret),
                    allowedDomains: JSON.parse(row.allowed_domains_json || '[]'),
                    defaultRole: row.default_role || 'viewer',
                    enabled: Boolean(row.enabled),
                    updatedAt: row.updated_at,
                  }
                : null,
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
          const provider = ['okta', 'entra', 'google', 'oidc'].includes(String(body.provider).toLowerCase())
            ? String(body.provider).toLowerCase()
            : 'okta';
          const defaultIssuer = provider === 'google' ? 'https://accounts.google.com' : '';
          const issuerUrl = String(body.issuerUrl || body.issuer_url || defaultIssuer).trim().replace(/\/+$/, '');
          const urlCheck = validateHttpsEndpointUrl(issuerUrl, 'OIDC issuerUrl');
          if (!urlCheck.valid) return jsonResponse({ success: false, error: urlCheck.reason }, 400, origin, env);
          const clientId = String(body.clientId || body.client_id || '').trim().slice(0, 200);
          if (!clientId) return jsonResponse({ success: false, error: 'OIDC clientId is required' }, 400, origin, env);
          const clientSecret = String(body.clientSecret || body.client_secret || '').trim().slice(0, 300);
          const allowedDomains = Array.isArray(body.allowedDomains)
            ? body.allowedDomains.map((d) => String(d).trim().toLowerCase()).filter(Boolean).slice(0, 30)
            : String(body.allowedDomains || '')
                .split(',')
                .map((d) => d.trim().toLowerCase())
                .filter(Boolean)
                .slice(0, 30);
          const defaultRole = ['security_admin', 'approver', 'viewer'].includes(String(body.defaultRole))
            ? (String(body.defaultRole) as SaaSRole)
            : 'viewer';
          const enabled = body.enabled === false ? 0 : 1;
          const now = new Date().toISOString();

          await env.SHIELD_DB.prepare(
            `INSERT OR REPLACE INTO org_sso_configs
             (org_id, provider, issuer_url, client_id, client_secret, allowed_domains_json, default_role, enabled, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
            .bind(auth.org.org_id, provider, issuerUrl, clientId, clientSecret, JSON.stringify(allowedDomains), defaultRole, enabled, now)
            .run();

          return jsonResponse(
            {
              success: true,
              config: { provider, issuerUrl, clientId, allowedDomains, defaultRole, enabled: Boolean(enabled), updatedAt: now },
            },
            200,
            origin,
            env,
          );
        }
      }

      if (pathname === '/api/v1/auth/sso/start' && request.method === 'POST') {
        const body = await readJsonBody(request, 8 * 1024);
        const orgIdReq = String(body.orgId || '').trim();
        const emailReq = String(body.email || '').trim().toLowerCase();
        const domainReq = emailReq.includes('@') ? emailReq.split('@')[1] : '';

        let ssoRow: Record<string, any> | null = null;
        if (orgIdReq) {
          ssoRow = await env.SHIELD_DB.prepare('SELECT * FROM org_sso_configs WHERE org_id = ? AND enabled = 1 LIMIT 1')
            .bind(orgIdReq)
            .first<Record<string, any>>();
        } else if (domainReq) {
          const allEnabled = await env.SHIELD_DB.prepare('SELECT * FROM org_sso_configs WHERE enabled = 1 LIMIT 50').all<Record<string, any>>();
          ssoRow =
            (allEnabled.results || []).find((r) => {
              const domains = JSON.parse(String(r.allowed_domains_json || '[]')) as string[];
              return domains.includes(domainReq);
            }) || null;
        }
        if (!ssoRow) {
          return jsonResponse({ success: false, error: 'No enabled OIDC SSO configuration found for organization/domain' }, 404, origin, env);
        }

        const issuer = String(ssoRow.issuer_url).replace(/\/+$/, '');
        let authEndpoint = `${issuer}/v1/authorize`;
        let tokenEndpoint = `${issuer}/v1/token`;
        let jwksUri = `${issuer}/v1/keys`;
        try {
          const discRes = await fetch(`${issuer}/.well-known/openid-configuration`, { signal: AbortSignal.timeout(2500) });
          if (discRes.ok) {
            const disc = (await discRes.json()) as Record<string, string>;
            if (disc.authorization_endpoint) authEndpoint = disc.authorization_endpoint;
            if (disc.token_endpoint) tokenEndpoint = disc.token_endpoint;
            if (disc.jwks_uri) jwksUri = disc.jwks_uri;
          }
        } catch {
          // keep issuer-derived endpoints
        }

        const state = `sso_${randomHex(16)}`;
        const nonce = randomHex(12);
        const codeVerifier = randomHex(32);
        const codeChallenge = await sha256Base64Url(codeVerifier);
        const redirectUri = String(body.redirectUri || 'https://ritualdev.in/cloud/');

        await env.SHIELD_KV.put(
          `sso_state:${state}`,
          JSON.stringify({
            orgId: ssoRow.org_id,
            provider: ssoRow.provider,
            issuer,
            clientId: ssoRow.client_id,
            clientSecret: ssoRow.client_secret || '',
            tokenEndpoint,
            jwksUri,
            redirectUri,
            nonce,
            codeVerifier,
            allowedDomains: JSON.parse(String(ssoRow.allowed_domains_json || '[]')),
            defaultRole: ssoRow.default_role || 'viewer',
          }),
          { expirationTtl: 600 },
        );

        const authorizeParams = new URLSearchParams({
          client_id: String(ssoRow.client_id),
          response_type: 'code',
          scope: 'openid email profile',
          redirect_uri: redirectUri,
          state,
          nonce,
          code_challenge: codeChallenge,
          code_challenge_method: 'S256',
          ...(emailReq ? { login_hint: emailReq } : {}),
        });

        return jsonResponse(
          {
            success: true,
            orgId: ssoRow.org_id,
            provider: ssoRow.provider,
            state,
            redirectUri,
            authorizeUrl: `${authEndpoint}?${authorizeParams.toString()}`,
          },
          200,
          origin,
          env,
        );
      }

      if (pathname === '/api/v1/auth/sso/callback' && request.method === 'POST') {
        const body = await readJsonBody(request, 32 * 1024);
        const state = String(body.state || '').trim();
        if (!state) return jsonResponse({ success: false, error: 'Missing OIDC state parameter' }, 400, origin, env);
        const storedRaw = await env.SHIELD_KV.get(`sso_state:${state}`, 'text');
        if (!storedRaw) return jsonResponse({ success: false, error: 'Invalid or expired OIDC state' }, 401, origin, env);
        await env.SHIELD_KV.delete(`sso_state:${state}`);

        const ssoTx = JSON.parse(storedRaw) as {
          orgId: string;
          provider: string;
          issuer: string;
          clientId: string;
          clientSecret: string;
          tokenEndpoint: string;
          jwksUri: string;
          redirectUri: string;
          nonce: string;
          codeVerifier: string;
          allowedDomains: string[];
          defaultRole: SaaSRole;
        };

        let idToken = String(body.idToken || body.id_token || '').trim();
        if (!idToken && body.code) {
          const tokenForm = new URLSearchParams({
            grant_type: 'authorization_code',
            code: String(body.code),
            redirect_uri: ssoTx.redirectUri,
            client_id: ssoTx.clientId,
            code_verifier: ssoTx.codeVerifier,
            ...(ssoTx.clientSecret ? { client_secret: ssoTx.clientSecret } : {}),
          });
          const tokRes = await fetch(ssoTx.tokenEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
            body: tokenForm.toString(),
            signal: AbortSignal.timeout(4000),
          });
          if (!tokRes.ok) {
            return jsonResponse({ success: false, error: `IdP token exchange failed (${tokRes.status})` }, 401, origin, env);
          }
          const tokJson = (await tokRes.json()) as Record<string, any>;
          idToken = String(tokJson.id_token || '');
        }
        if (!idToken) return jsonResponse({ success: false, error: 'OIDC id_token missing from callback response' }, 400, origin, env);

        const verified = await verifyOidcIdToken(idToken, ssoTx.issuer, ssoTx.clientId, ssoTx.jwksUri, ssoTx.nonce);
        if (!verified.valid || !verified.claims) {
          return jsonResponse({ success: false, error: verified.error || 'OIDC token rejected' }, 401, origin, env);
        }

        const email = String(verified.claims.email || '').trim().toLowerCase();
        if (!email || !email.includes('@')) {
          return jsonResponse({ success: false, error: 'OIDC id_token missing email claim' }, 400, origin, env);
        }
        const domain = email.split('@')[1];
        if (ssoTx.allowedDomains.length > 0 && !ssoTx.allowedDomains.includes(domain)) {
          return jsonResponse({ success: false, error: `Email domain @${domain} is not permitted for this org SSO` }, 403, origin, env);
        }

        const now = new Date().toISOString();
        let member = await env.SHIELD_DB.prepare('SELECT id, role, status FROM org_members WHERE org_id = ? AND email = ? LIMIT 1')
          .bind(ssoTx.orgId, email)
          .first<{ id: string; role: SaaSRole; status: string }>();

        if (!member) {
          const newId = `mbr_${randomHex(8)}`;
          await env.SHIELD_DB.prepare(
            `INSERT INTO org_members (id, org_id, email, role, status, invited_by, last_login_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, 'active', 'oidc-sso', ?, ?, ?)`,
          )
            .bind(newId, ssoTx.orgId, email, ssoTx.defaultRole || 'viewer', now, now, now)
            .run();
          member = { id: newId, role: ssoTx.defaultRole || 'viewer', status: 'active' };
        } else {
          if (member.status !== 'active') {
            return jsonResponse({ success: false, error: 'Member account suspended by organization admin' }, 403, origin, env);
          }
          await env.SHIELD_DB.prepare('UPDATE org_members SET last_login_at = ?, updated_at = ? WHERE id = ?')
            .bind(now, now, member.id)
            .run();
        }

        const session = await createMemberSession(env, {
          orgId: ssoTx.orgId,
          memberId: member.id,
          email,
          role: member.role,
          authProvider: `oidc:${ssoTx.provider}`,
        });

        await appendChainedAuditRecord(env, {
          id: `aud_sso_${Date.now()}_${randomHex(3)}`,
          orgId: ssoTx.orgId,
          product: 'agentshield',
          agentId: 'cloud-console',
          actorEmail: email,
          hostname: 'ritualdev.in',
          repoName: ssoTx.orgId,
          cliVersion: 'oidc-sso',
          ruleId: 'AUTH_OIDC_SSO_LOGIN',
          commandHash: await sha256Hex(`${ssoTx.provider}:${email}:${now}`),
          severity: 'low',
          category: 'auth-sso',
          summary: `OIDC SSO (${ssoTx.provider}) login by ${email} (role=${member.role})`,
          metadata: { provider: ssoTx.provider, role: member.role },
          r2Key: `orgs/${ssoTx.orgId}/auth/${now.slice(0, 10)}/${member.id}-sso.json`,
          createdAt: now,
        });

        return jsonResponse(
          {
            success: true,
            orgId: ssoTx.orgId,
            email,
            role: member.role,
            provider: ssoTx.provider,
            sessionToken: session.sessionToken,
            expiresAt: session.expiresAt,
          },
          200,
          origin,
          env,
        );
      }

      // 18. Multi-User Org Members & Role Invites (Owner / Security Admin / Approver / Viewer)
      if (pathname === '/api/v1/orgs/members') {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);

        if (request.method === 'GET') {
          const denied = requireHumanMember(auth, origin, env);
          if (denied) return denied;
          const rows = await env.SHIELD_DB.prepare(
            'SELECT id, org_id, email, role, status, invited_by, last_login_at, created_at FROM org_members WHERE org_id = ? ORDER BY created_at ASC LIMIT 100',
          )
            .bind(auth.org.org_id)
            .all();
          return jsonResponse({ success: true, members: rows.results || [] }, 200, origin, env);
        }

        if (request.method === 'POST') {
          const denied = requireAdminRole(auth, origin, env);
          if (denied) return denied;
          const body = await readJsonBody(request, 8 * 1024);
          const email = String(body.email || '').trim().toLowerCase().slice(0, 140);
          const reqRole = String(body.role || 'viewer').toLowerCase() as SaaSRole;
          if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return jsonResponse({ success: false, error: 'Valid member email is required' }, 400, origin, env);
          }
          if (!['owner', 'security_admin', 'approver', 'viewer'].includes(reqRole)) {
            return jsonResponse({ success: false, error: 'role must be owner, security_admin, approver, or viewer' }, 400, origin, env);
          }
          if (reqRole === 'owner' && !OWNER_ROLES.has(auth.role || '')) {
            return jsonResponse({ success: false, error: 'Only an Owner can assign the owner role' }, 403, origin, env);
          }

          const now = new Date().toISOString();
          const existing = await env.SHIELD_DB.prepare('SELECT id FROM org_members WHERE org_id = ? AND email = ? LIMIT 1')
            .bind(auth.org.org_id, email)
            .first<{ id: string }>();
          const memberId = existing?.id || `mbr_${randomHex(8)}`;
          await env.SHIELD_DB.prepare(
            `INSERT OR REPLACE INTO org_members (id, org_id, email, role, status, invited_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
          )
            .bind(memberId, auth.org.org_id, email, reqRole, auth.userEmail || auth.org.email, now, now)
            .run();

          await appendChainedAuditRecord(env, {
            id: `aud_mbr_${Date.now()}_${randomHex(3)}`,
            orgId: auth.org.org_id,
            product: 'agentshield',
            agentId: 'cloud-console',
            actorEmail: auth.userEmail || auth.org.email,
            hostname: 'ritualdev.in',
            repoName: auth.org.org_id,
            cliVersion: 'saas-rbac',
            ruleId: 'MEMBER_INVITED',
            commandHash: await sha256Hex(`${memberId}:${email}:${reqRole}`),
            severity: 'medium',
            category: 'rbac-change',
            summary: `${auth.userEmail || auth.org.email} invited/set ${email} as ${reqRole}`,
            metadata: { memberId, email, role: reqRole },
            r2Key: `orgs/${auth.org.org_id}/rbac/${now.slice(0, 10)}/${memberId}.json`,
            createdAt: now,
          });

          return jsonResponse(
            {
              success: true,
              member: { id: memberId, org_id: auth.org.org_id, email, role: reqRole, status: 'active' },
            },
            201,
            origin,
            env,
          );
        }
      }

      const memberMatch = pathname.match(/^\/api\/v1\/orgs\/members\/([^/]+)$/);
      if (memberMatch) {
        const auth = await authenticateOrg(request, env);
        if (!auth.org) return jsonResponse({ success: false, error: auth.error }, auth.status || 401, origin, env);
        const denied = requireAdminRole(auth, origin, env);
        if (denied) return denied;
        const memberId = decodeURIComponent(memberMatch[1]);
        const existing = await env.SHIELD_DB.prepare('SELECT id, email, role FROM org_members WHERE id = ? AND org_id = ? LIMIT 1')
          .bind(memberId, auth.org.org_id)
          .first<{ id: string; email: string; role: SaaSRole }>();
        if (!existing) return jsonResponse({ success: false, error: 'Member not found' }, 404, origin, env);
        if (existing.role === 'owner' && !OWNER_ROLES.has(auth.role || '')) {
          return jsonResponse({ success: false, error: 'Only an Owner can modify another Owner' }, 403, origin, env);
        }

        if (request.method === 'PUT' || request.method === 'PATCH') {
          const body = await readJsonBody(request, 8 * 1024);
          const nextRole = String(body.role || existing.role).toLowerCase() as SaaSRole;
          if (!['owner', 'security_admin', 'approver', 'viewer'].includes(nextRole)) {
            return jsonResponse({ success: false, error: 'Invalid role' }, 400, origin, env);
          }
          if (nextRole === 'owner' && !OWNER_ROLES.has(auth.role || '')) {
            return jsonResponse({ success: false, error: 'Only an Owner can promote to owner' }, 403, origin, env);
          }
          const now = new Date().toISOString();
          await env.SHIELD_DB.prepare('UPDATE org_members SET role = ?, updated_at = ? WHERE id = ? AND org_id = ?')
            .bind(nextRole, now, memberId, auth.org.org_id)
            .run();
          return jsonResponse({ success: true, id: memberId, role: nextRole }, 200, origin, env);
        }

        if (request.method === 'DELETE') {
          await env.SHIELD_DB.prepare('DELETE FROM org_members WHERE id = ? AND org_id = ?').bind(memberId, auth.org.org_id).run();
          await env.SHIELD_DB.prepare('DELETE FROM user_sessions WHERE member_id = ? AND org_id = ?').bind(memberId, auth.org.org_id).run();
          return jsonResponse({ success: true, removed: memberId }, 200, origin, env);
        }
      }

      return jsonResponse({ success: false, error: `Not found: ${request.method} ${pathname}` }, 404, origin, env);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Internal control-plane error' }, 500, origin, env);
    }
  },

  async email(
    message: {
      from: string;
      to: string;
      headers: { get(name: string): string | null };
      forward(rcptTo: string): Promise<void>;
    },
    env: Env,
  ): Promise<void> {
    await ensureSchema(env.SHIELD_DB);
    const to = String(message.to || 'support@ritualdev.in').toLowerCase();
    const from = sanitizeAuditText(message.from || 'unknown@sender', 140);
    const subject = sanitizeAuditText(message.headers.get('subject') || '(no subject)', 200);
    const isP1 = to.startsWith('security@') || /\[\s*p1/i.test(subject);
    const isP2 = !isP1 && /\[\s*p2/i.test(subject);
    const severity = isP1 ? 'P1' : isP2 ? 'P2' : 'P3';
    const id = `tkt_${Date.now()}_${randomHex(4)}`;
    const now = new Date().toISOString();

    await env.SHIELD_DB.prepare(
      'INSERT INTO support_tickets (id, from_email, to_email, subject, severity, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
      .bind(id, from, to, subject, severity, now)
      .run();

    if (env.ONCALL_ALERT_WEBHOOK_URL) {
      try {
        await fetch(env.ONCALL_ALERT_WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: `📩 [${severity}] RitualDev Intake (${to})\nFrom: ${from}\nSubject: ${subject}\nTicket: ${id}`,
            severity,
            from,
            to,
            subject,
            ticketId: id,
            receivedAt: now,
          }),
          signal: AbortSignal.timeout(2500),
        });
      } catch {
        // non-blocking on-call notification
      }
    }

    if (env.SUPPORT_FORWARD_EMAIL) {
      try {
        await message.forward(env.SUPPORT_FORWARD_EMAIL);
      } catch {
        // forward target not yet verified in Cloudflare Email Routing
      }
    }
  },
};
