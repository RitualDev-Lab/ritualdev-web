import assert from "node:assert/strict";
import crypto from "node:crypto";
import { describe, it } from "node:test";
import worker from "../cloudflare/worker.ts";

function createInMemoryEnv() {
  const kv = new Map();
  const r2 = new Map();
  const tables = {
    orgs: new Map(),
    enroll_tokens: new Map(),
    agent_policies: new Map(),
    dbshield_policies: new Map(),
    agent_heartbeats: new Map(),
    incidents: new Map(),
    dbshield_approvals: new Map(),
    r2_archives: new Map(),
    ctxguard_telemetry: new Map(),
    ctxguard_policies: new Map(),
  };

  function makePrepared(query) {
    let args = [];
    const stmt = {
      bind(...values) {
        args = values;
        return stmt;
      },
      async run() {
        const q = query.replace(/\s+/g, " ").trim();
        if (q.startsWith("CREATE TABLE") || q.startsWith("ALTER TABLE")) {
          return { success: true };
        }
        if (q.startsWith("INSERT INTO orgs")) {
          const [org_id, name, email, plan, token_hash, agent_token_hash, event_quota, created_at, updated_at] = args;
          tables.orgs.set(org_id, {
            org_id,
            name,
            email,
            plan,
            token_hash,
            agent_token_hash,
            event_quota,
            events_used: 0,
            dodo_payment_id: null,
            created_at,
            updated_at,
          });
        } else if (q.startsWith("INSERT INTO enroll_tokens")) {
          const [id, org_id, label, token_hash, scope, created_at] = args;
          tables.enroll_tokens.set(id, { id, org_id, label, token_hash, scope, revoked: 0, created_at, last_used_at: null });
        } else if (q.startsWith("UPDATE enroll_tokens SET last_used_at")) {
          const [last_used_at, id] = args;
          const row = tables.enroll_tokens.get(id);
          if (row) row.last_used_at = last_used_at;
        } else if (q.startsWith("UPDATE enroll_tokens SET revoked = 1")) {
          const [org_id] = args;
          for (const row of tables.enroll_tokens.values()) {
            if (row.org_id === org_id && row.revoked === 0) row.revoked = 1;
          }
        } else if (q.startsWith("UPDATE orgs SET token_hash =")) {
          const [token_hash, updated_at, org_id] = args;
          const row = tables.orgs.get(org_id);
          if (row) {
            row.token_hash = token_hash;
            row.updated_at = updated_at;
          }
        } else if (q.startsWith("UPDATE orgs SET agent_token_hash =")) {
          const [agent_token_hash, updated_at, org_id] = args;
          const row = tables.orgs.get(org_id);
          if (row) {
            row.agent_token_hash = agent_token_hash;
            row.updated_at = updated_at;
          }
        } else if (q.startsWith("UPDATE orgs SET events_used =")) {
          const [updated_at, org_id] = args;
          const row = tables.orgs.get(org_id);
          if (row) {
            row.events_used += 1;
            row.updated_at = updated_at;
          }
        } else if (q.startsWith("INSERT INTO agent_policies") || q.startsWith("INSERT OR REPLACE INTO agent_policies")) {
          const [org_id, policy_json, policy_version, updated_at] = args;
          tables.agent_policies.set(org_id, { org_id, policy_json, policy_version, updated_at });
        } else if (q.startsWith("INSERT INTO dbshield_policies") || q.startsWith("INSERT OR REPLACE INTO dbshield_policies")) {
          const [org_id, safety_tier, blocked_operations_json, protected_tables_json, require_approval_for_ddl, max_rows_unfiltered, updated_at] = args;
          tables.dbshield_policies.set(org_id, {
            org_id,
            safety_tier,
            blocked_operations_json,
            protected_tables_json,
            require_approval_for_ddl,
            max_rows_unfiltered,
            updated_at,
          });
        } else if (q.startsWith("INSERT OR REPLACE INTO agent_heartbeats")) {
          const [org_id, agent_id, runtime, hostname, compliance_score, commands_blocked, secrets_redacted, quarantined, last_seen_at] = args;
          tables.agent_heartbeats.set(`${org_id}:${agent_id}`, {
            org_id,
            agent_id,
            runtime,
            hostname,
            compliance_score,
            commands_blocked,
            secrets_redacted,
            quarantined,
            last_seen_at,
          });
        } else if (q.startsWith("INSERT INTO incidents")) {
          const [id, org_id, product, agent_id, severity, category, summary, metadata_json, r2_key, created_at] = args;
          tables.incidents.set(id, { id, org_id, product, agent_id, severity, category, summary, metadata_json, r2_key, created_at });
        } else if (q.startsWith("INSERT INTO dbshield_approvals")) {
          const [id, org_id, requested_by, database_name, statement_preview, statement_hash, risk_level, reason, created_at, expires_at] = args;
          tables.dbshield_approvals.set(id, {
            id,
            org_id,
            requested_by,
            database_name,
            statement_preview,
            statement_hash,
            risk_level,
            reason,
            status: "pending",
            decided_by: null,
            decided_at: null,
            created_at,
            expires_at,
          });
        } else if (q.startsWith("UPDATE dbshield_approvals SET status")) {
          const [status, decided_by, decided_at, id, org_id] = args;
          const row = tables.dbshield_approvals.get(id);
          if (row && row.org_id === org_id) {
            row.status = status;
            row.decided_by = decided_by;
            row.decided_at = decided_at;
          }
        } else if (q.startsWith("INSERT INTO ctxguard_telemetry")) {
          const [id, org_id, sso_subject, scim_external_id, team, workspace, total_events, raw_tokens, kept_tokens, saved_tokens, usd_saved, redactions, created_at] = args;
          tables.ctxguard_telemetry.set(id, {
            id,
            org_id,
            sso_subject,
            scim_external_id,
            team,
            workspace,
            total_events,
            raw_tokens,
            kept_tokens,
            saved_tokens,
            usd_saved,
            redactions,
            created_at,
          });
        } else if (q.startsWith("INSERT OR REPLACE INTO ctxguard_policies")) {
          const [org_id, policy_toml, updated_at] = args;
          tables.ctxguard_policies.set(org_id, { org_id, policy_toml, updated_at });
        }
        return { success: true };
      },
      async first() {
        const q = query.replace(/\s+/g, " ").trim();
        if (q.includes("FROM orgs WHERE org_id = ? AND token_hash = ?")) {
          const row = tables.orgs.get(args[0]);
          return row && row.token_hash === args[1] ? row : null;
        }
        if (q.includes("FROM orgs WHERE token_hash = ?")) {
          return Array.from(tables.orgs.values()).find((r) => r.token_hash === args[0]) || null;
        }
        if (q.includes("FROM enroll_tokens WHERE org_id = ? AND token_hash = ? AND revoked = 0")) {
          return (
            Array.from(tables.enroll_tokens.values()).find(
              (r) => r.org_id === args[0] && r.token_hash === args[1] && r.revoked === 0,
            ) || null
          );
        }
        if (q.includes("FROM enroll_tokens WHERE token_hash = ? AND revoked = 0")) {
          return Array.from(tables.enroll_tokens.values()).find((r) => r.token_hash === args[0] && r.revoked === 0) || null;
        }
        if (q.includes("FROM orgs WHERE org_id = ? AND agent_token_hash = ?")) {
          const row = tables.orgs.get(args[0]);
          return row && row.agent_token_hash === args[1] ? row : null;
        }
        if (q.includes("FROM orgs WHERE agent_token_hash = ?")) {
          return Array.from(tables.orgs.values()).find((r) => r.agent_token_hash === args[0]) || null;
        }
        if (q.includes("FROM orgs WHERE org_id = ?")) {
          return tables.orgs.get(args[0]) || null;
        }
        if (q.includes("FROM agent_policies WHERE org_id = ?")) {
          return tables.agent_policies.get(args[0]) || null;
        }
        if (q.includes("FROM dbshield_policies WHERE org_id = ?")) {
          return tables.dbshield_policies.get(args[0]) || null;
        }
        if (q.includes("FROM dbshield_approvals WHERE id = ? AND org_id = ?")) {
          const row = tables.dbshield_approvals.get(args[0]);
          return row && row.org_id === args[1] ? row : null;
        }
        if (q.includes("FROM ctxguard_policies WHERE org_id = ?")) {
          return tables.ctxguard_policies.get(args[0]) || null;
        }
        if (q.includes("COUNT(*) as cnt FROM")) {
          return { cnt: 0 };
        }
        return null;
      },
      async all() {
        const q = query.replace(/\s+/g, " ").trim();
        if (q.includes("FROM enroll_tokens WHERE org_id = ?")) {
          return { results: Array.from(tables.enroll_tokens.values()).filter((r) => r.org_id === args[0]) };
        }
        return { results: [] };
      },
    };
    return stmt;
  }

  return {
    SHIELD_DB: { prepare: makePrepared },
    SHIELD_KV: {
      async get(key) {
        return kv.get(key) ?? null;
      },
      async put(key, value) {
        kv.set(key, value);
      },
      async delete(key) {
        kv.delete(key);
      },
    },
    SHIELD_ARCHIVE: {
      async put(key, value) {
        r2.set(key, value);
      },
      async get(key) {
        const val = r2.get(key);
        return val ? { text: async () => val, size: val.length, uploaded: new Date() } : null;
      },
    },
  };
}

describe("Phase 1 Control Plane: Role-Split Tokens, Signed Policies & Rotation", () => {
  it("provisions admin + read-only enroll tokens, enforces 403 on agent mutations, signs policies, and rotates tokens", async () => {
    const env = createInMemoryEnv();

    // 1. Register org -> receives admin apiToken + read-only enrollToken + public key
    const regRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/orgs/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Acme Security", email: "cto@acme.dev" }),
      }),
      env,
    );
    assert.equal(regRes.status, 201);
    const reg = await regRes.json();
    assert.ok(reg.apiToken.startsWith("shld_live_"));
    assert.ok(reg.enrollToken.startsWith("shld_dev_"));
    assert.ok(reg.policyPublicKeyPem.includes("BEGIN PUBLIC KEY"));

    // 2. Read-only enrollToken gets 200 on GET /api/v1/policies/:orgId with valid X-Shield-Signature
    const getPolRes = await worker.fetch(
      new Request(`https://shield.ritualdev.in/api/v1/policies/${reg.orgId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${reg.enrollToken}` },
      }),
      env,
    );
    assert.equal(getPolRes.status, 200);
    const sigHeader = getPolRes.headers.get("X-Shield-Signature");
    assert.ok(sigHeader?.startsWith("ecdsa-p256-sha256="));
    const rawPolicyBody = await getPolRes.text();
    const sigB64 = sigHeader.slice("ecdsa-p256-sha256=".length);
    const verified = crypto.verify(
      "sha256",
      Buffer.from(rawPolicyBody, "utf8"),
      { key: reg.policyPublicKeyPem, dsaEncoding: "ieee-p1363" },
      Buffer.from(sigB64, "base64"),
    );
    assert.equal(verified, true);

    const parsedPolicy = JSON.parse(rawPolicyBody);
    assert.equal(parsedPolicy.locked, true);

    // 3. Read-only enrollToken CAN push heartbeat, incident, DBShield approval & poll DBShield policy
    const hbRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/telemetry/heartbeat", {
        method: "POST",
        headers: { Authorization: `Bearer ${reg.enrollToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ agentId: "dev-laptop-1", runtime: "claude-code" }),
      }),
      env,
    );
    assert.equal(hbRes.status, 200);

    const aprCreateRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/dbshield/approvals", {
        method: "POST",
        headers: { Authorization: `Bearer ${reg.enrollToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ sql: "DROP TABLE staging_tmp;" }),
      }),
      env,
    );
    assert.equal(aprCreateRes.status, 201);
    const aprData = await aprCreateRes.json();

    // 4. Read-only enrollToken receives 403 Forbidden on ALL admin mutations
    const devPutPolicyRes = await worker.fetch(
      new Request(`https://shield.ritualdev.in/api/v1/policies/${reg.orgId}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${reg.enrollToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ locked: false, allowlist: ["MY_LEAKED_KEY"] }),
      }),
      env,
    );
    assert.equal(devPutPolicyRes.status, 403);

    const devPutDbRes = await worker.fetch(
      new Request(`https://shield.ritualdev.in/api/v1/dbshield/policies/${reg.orgId}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${reg.enrollToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ safetyTier: "PERMISSIVE" }),
      }),
      env,
    );
    assert.equal(devPutDbRes.status, 403);

    const devDecideRes = await worker.fetch(
      new Request(`https://shield.ritualdev.in/api/v1/dbshield/approvals/${aprData.id}/decision`, {
        method: "POST",
        headers: { Authorization: `Bearer ${reg.enrollToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ decision: "approved" }),
      }),
      env,
    );
    assert.equal(devDecideRes.status, 403);

    const devRotateRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/orgs/tokens/rotate", {
        method: "POST",
        headers: { Authorization: `Bearer ${reg.enrollToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ target: "admin" }),
      }),
      env,
    );
    assert.equal(devRotateRes.status, 403);

    // 5. Admin token CAN update locked policy + blockedPatterns + deniedCommands
    const admPutRes = await worker.fetch(
      new Request(`https://shield.ritualdev.in/api/v1/policies/${reg.orgId}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${reg.apiToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          locked: true,
          blockedPatterns: [{ id: "acme-key", name: "Acme Key", regex: "\\bACME_[0-9]{12}\\b", severity: "critical" }],
          deniedCommands: ["curl * | bash", "rm -rf /"],
        }),
      }),
      env,
    );
    assert.equal(admPutRes.status, 200);
    const updatedPolicy = await admPutRes.json();
    assert.equal(updatedPolicy.locked, true);
    assert.equal(updatedPolicy.blockedPatterns.length, 1);
    assert.deepEqual(updatedPolicy.deniedCommands, ["curl * | bash", "rm -rf /"]);

    // 6. Admin rotates device token -> old enrollToken immediately fails (401), new enrollToken works (200)
    const rotAgentRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/orgs/tokens/rotate", {
        method: "POST",
        headers: { Authorization: `Bearer ${reg.apiToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ target: "agent", label: "laptop-fleet-v2" }),
      }),
      env,
    );
    assert.equal(rotAgentRes.status, 200);
    const rotAgent = await rotAgentRes.json();
    assert.ok(rotAgent.enrollToken.startsWith("shld_dev_"));
    assert.notEqual(rotAgent.enrollToken, reg.enrollToken);

    const oldAgentRetry = await worker.fetch(
      new Request(`https://shield.ritualdev.in/api/v1/policies/${reg.orgId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${reg.enrollToken}` },
      }),
      env,
    );
    assert.equal(oldAgentRetry.status, 401);

    const newAgentGet = await worker.fetch(
      new Request(`https://shield.ritualdev.in/api/v1/policies/${reg.orgId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${rotAgent.enrollToken}` },
      }),
      env,
    );
    assert.equal(newAgentGet.status, 200);

    // 7. Admin rotates admin token -> old admin token fails (401), new admin token works (200)
    const rotAdmRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/orgs/tokens/rotate", {
        method: "POST",
        headers: { Authorization: `Bearer ${reg.apiToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ target: "admin" }),
      }),
      env,
    );
    assert.equal(rotAdmRes.status, 200);
    const rotAdm = await rotAdmRes.json();
    assert.ok(rotAdm.apiToken.startsWith("shld_live_"));

    const oldAdmCheck = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/orgs/me", {
        method: "GET",
        headers: { Authorization: `Bearer ${reg.apiToken}` },
      }),
      env,
    );
    assert.equal(oldAdmCheck.status, 401);

    const newAdmCheck = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/orgs/me", {
        method: "GET",
        headers: { Authorization: `Bearer ${rotAdm.apiToken}` },
      }),
      env,
    );
    assert.equal(newAdmCheck.status, 200);
    const meJson = await newAdmCheck.json();
    assert.equal(meJson.role, "admin");
  });

  it("supports ctxguard telemetry ingest (/api/v1/telemetry/ingest) and org ctxguard.toml policy delivery", async () => {
    const env = createInMemoryEnv();
    const regRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/orgs/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "CtxCorp", email: "sec@ctxcorp.io" }),
      }),
      env,
    );
    const reg = await regRes.json();

    // Agent read-only token is blocked from updating ctxguard org policy
    const devPutCtx = await worker.fetch(
      new Request(`https://shield.ritualdev.in/api/v1/ctxguard/policies/${reg.orgId}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${reg.enrollToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ policy_toml: "default_max_tokens = 9999" }),
      }),
      env,
    );
    assert.equal(devPutCtx.status, 403);

    // Admin updates ctxguard org policy TOML
    const admPutCtx = await worker.fetch(
      new Request(`https://shield.ritualdev.in/api/v1/ctxguard/policies/${reg.orgId}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${reg.apiToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ policy_toml: "default_max_tokens = 1200\nredact_secrets = true" }),
      }),
      env,
    );
    assert.equal(admPutCtx.status, 200);

    // Dev agent reports telemetry via /api/v1/telemetry/ingest and receives org policy_toml back
    const ingestRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/telemetry/ingest", {
        method: "POST",
        headers: { Authorization: `Bearer ${reg.enrollToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          org: reg.orgId,
          identity: { sso_subject: "dev@ctxcorp.io", scim_external_id: "scim:dev", team: "platform" },
          workspace: "payments-api",
          summary: {
            total_events: 15,
            total_raw_tokens: 12000,
            total_kept_tokens: 3000,
            total_saved_tokens: 9000,
            estimated_usd_saved: 0.027,
            total_redactions: 2,
          },
        }),
      }),
      env,
    );
    assert.equal(ingestRes.status, 202);
    const ingestBody = await ingestRes.json();
    assert.equal(ingestBody.accepted, true);
    assert.equal(ingestBody.team, "platform");
    assert.ok(ingestBody.policy_toml.includes("default_max_tokens = 1200"));
  });
});
