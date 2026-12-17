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
    fleet_diagnostics: new Map(),
    incidents: new Map(),
    dbshield_approvals: new Map(),
    r2_archives: new Map(),
    ctxguard_telemetry: new Map(),
    ctxguard_policies: new Map(),
    siem_configs: new Map(),
    break_glass_overrides: new Map(),
    org_alert_channels: new Map(),
    support_tickets: new Map(),
    org_members: new Map(),
    user_sessions: new Map(),
    magic_links: new Map(),
    org_sso_configs: new Map(),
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
          const [org_id, name, email, plan, token_hash, agent_token_hash, event_quota, seat_limit, vpc_tier, created_at, updated_at] = args;
          tables.orgs.set(org_id, {
            org_id,
            name,
            email,
            plan,
            token_hash,
            agent_token_hash,
            event_quota,
            events_used: 0,
            seat_limit: seat_limit ?? 3,
            vpc_tier: vpc_tier || "shared",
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
        } else if (q.startsWith("UPDATE orgs SET plan = ?, event_quota = ?, seat_limit = ?")) {
          const [plan, event_quota, seat_limit, vpc_tier, dodo_payment_id, updated_at, org_id] = args;
          const row = tables.orgs.get(org_id);
          if (row) {
            row.plan = plan;
            row.event_quota = event_quota;
            row.seat_limit = seat_limit;
            row.vpc_tier = vpc_tier;
            row.dodo_payment_id = dodo_payment_id;
            row.updated_at = updated_at;
          }
        } else if (q.startsWith("UPDATE orgs SET plan = ?, event_quota = ?, seat_limit = 3")) {
          const [plan, event_quota, updated_at, org_id] = args;
          const row = tables.orgs.get(org_id);
          if (row) {
            row.plan = plan;
            row.event_quota = event_quota;
            row.seat_limit = 3;
            row.vpc_tier = "shared";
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
          const [
            org_id,
            agent_id,
            runtime,
            hostname,
            compliance_score,
            commands_blocked,
            secrets_redacted,
            quarantined,
            os_platform,
            arch,
            sandbox_backend,
            cli_versions_json,
            discovered_tools_json,
            coverage_pct,
            health_status,
            last_error_code,
            last_error_summary,
            last_seen_at,
          ] = args;
          tables.agent_heartbeats.set(`${org_id}:${agent_id}`, {
            org_id,
            agent_id,
            runtime,
            hostname,
            compliance_score,
            commands_blocked,
            secrets_redacted,
            quarantined,
            os_platform,
            arch,
            sandbox_backend,
            cli_versions_json,
            discovered_tools_json,
            coverage_pct,
            health_status,
            last_error_code,
            last_error_summary,
            last_seen_at,
          });
        } else if (q.startsWith("INSERT INTO fleet_diagnostics")) {
          const [
            id,
            org_id,
            agent_id,
            hostname,
            actor_email,
            product,
            os_platform,
            arch,
            cli_version,
            severity,
            error_code,
            summary,
            details_json,
            created_at,
          ] = args;
          tables.fleet_diagnostics.set(id, {
            id,
            org_id,
            agent_id,
            hostname,
            actor_email,
            product,
            os_platform,
            arch,
            cli_version,
            severity,
            error_code,
            summary,
            details_json,
            created_at,
          });
        } else if (q.startsWith("UPDATE agent_heartbeats SET quarantined")) {
          const [quarantined, health_status, last_error_code, last_error_summary, last_seen_at, org_id, agent_id] = args;
          const row = tables.agent_heartbeats.get(`${org_id}:${agent_id}`);
          if (row) {
            row.quarantined = quarantined;
            row.health_status = health_status;
            row.last_error_code = last_error_code;
            row.last_error_summary = last_error_summary;
            row.last_seen_at = last_seen_at;
          }
        } else if (q.startsWith("UPDATE agent_heartbeats SET health_status")) {
          const [health_status, last_error_code, last_error_summary, last_seen_at, org_id, agent_id] = args;
          const row = tables.agent_heartbeats.get(`${org_id}:${agent_id}`);
          if (row) {
            row.health_status = health_status;
            row.last_error_code = last_error_code;
            row.last_error_summary = last_error_summary;
            row.last_seen_at = last_seen_at;
          }
        } else if (q.startsWith("INSERT INTO incidents")) {
          const [
            id,
            org_id,
            product,
            agent_id,
            actor_email,
            hostname,
            repo_name,
            cli_version,
            command_hash,
            rule_id,
            seq,
            prev_hash,
            entry_hash,
            severity,
            category,
            summary,
            metadata_json,
            r2_key,
            created_at,
          ] = args;
          tables.incidents.set(id, {
            id,
            org_id,
            product,
            agent_id,
            actor_email,
            hostname,
            repo_name,
            cli_version,
            command_hash,
            rule_id,
            seq,
            prev_hash,
            entry_hash,
            severity,
            category,
            summary,
            metadata_json,
            r2_key,
            created_at,
          });
        } else if (q.startsWith("INSERT INTO siem_configs") || q.startsWith("INSERT OR REPLACE INTO siem_configs")) {
          const [org_id, provider, endpoint_url, secret_or_token, enabled, updated_at] = args;
          tables.siem_configs.set(org_id, { org_id, provider, endpoint_url, secret_or_token, enabled, updated_at });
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
        } else if (q.startsWith("INSERT OR REPLACE INTO break_glass_overrides")) {
          const [org_id, enabled, duration_hours, activated_by, reason, activated_at, expires_at, updated_at] = args;
          tables.break_glass_overrides.set(org_id, {
            org_id,
            enabled,
            duration_hours,
            activated_by,
            reason,
            activated_at,
            expires_at,
            updated_at,
          });
        } else if (q.startsWith("INSERT OR REPLACE INTO org_alert_channels")) {
          const [org_id, provider, webhook_url, channel_label, notify_p1, notify_approvals, enabled, updated_at] = args;
          tables.org_alert_channels.set(org_id, {
            org_id,
            provider,
            webhook_url,
            channel_label,
            notify_p1,
            notify_approvals,
            enabled,
            updated_at,
          });
        } else if (q.startsWith("INSERT INTO support_tickets")) {
          const [id, from_email, to_email, subject, severity, created_at] = args;
          tables.support_tickets.set(id, { id, from_email, to_email, subject, severity, created_at });
        } else if (q.startsWith("INSERT INTO org_members") || q.startsWith("INSERT OR REPLACE INTO org_members")) {
          if (args.length === 7) {
            const [id, org_id, email, role, invited_by, created_at, updated_at] = args;
            tables.org_members.set(id, {
              id,
              org_id,
              email,
              role,
              status: "active",
              invited_by,
              last_login_at: null,
              created_at,
              updated_at,
            });
          } else {
            const [id, org_id, email, invited_by, last_login_at, created_at, updated_at] = args;
            // owner insert (7 args also matches above; differentiate if needed)
            void [id, org_id, email, invited_by, last_login_at, created_at, updated_at];
          }
          if (q.includes("'owner', 'active'")) {
            const [id, org_id, email, invited_by, last_login_at, created_at, updated_at] = args;
            tables.org_members.set(id, {
              id,
              org_id,
              email,
              role: "owner",
              status: "active",
              invited_by,
              last_login_at,
              created_at,
              updated_at,
            });
          } else if (q.includes("'oidc-sso'")) {
            const [id, org_id, email, role, last_login_at, created_at, updated_at] = args;
            tables.org_members.set(id, {
              id,
              org_id,
              email,
              role,
              status: "active",
              invited_by: "oidc-sso",
              last_login_at,
              created_at,
              updated_at,
            });
          }
        } else if (q.startsWith("UPDATE org_members SET role = ?")) {
          const [role, updated_at, id] = args;
          const row = tables.org_members.get(id);
          if (row) {
            row.role = role;
            row.updated_at = updated_at;
          }
        } else if (q.startsWith("UPDATE org_members SET last_login_at")) {
          const [last_login_at, updated_at, id] = args;
          const row = tables.org_members.get(id);
          if (row) {
            row.last_login_at = last_login_at;
            row.updated_at = updated_at;
          }
        } else if (q.startsWith("DELETE FROM org_members WHERE id = ?")) {
          tables.org_members.delete(args[0]);
        } else if (q.startsWith("INSERT OR REPLACE INTO user_sessions")) {
          const [token_hash, org_id, member_id, email, role, auth_provider, expires_at, created_at] = args;
          tables.user_sessions.set(token_hash, { token_hash, org_id, member_id, email, role, auth_provider, expires_at, created_at });
        } else if (q.startsWith("DELETE FROM user_sessions WHERE token_hash = ?")) {
          tables.user_sessions.delete(args[0]);
        } else if (q.startsWith("DELETE FROM user_sessions WHERE member_id = ?")) {
          for (const [k, v] of tables.user_sessions.entries()) {
            if (v.member_id === args[0] && v.org_id === args[1]) tables.user_sessions.delete(k);
          }
        } else if (q.startsWith("INSERT INTO magic_links")) {
          const [token_hash, email, org_id, org_name, expires_at, created_at] = args;
          tables.magic_links.set(token_hash, {
            token_hash,
            email,
            org_id,
            org_name,
            role: "owner",
            expires_at,
            used_at: null,
            created_at,
          });
        } else if (q.startsWith("UPDATE magic_links SET used_at = ?")) {
          const row = tables.magic_links.get(args[1]);
          if (row) row.used_at = args[0];
        } else if (q.startsWith("INSERT OR REPLACE INTO org_sso_configs")) {
          const [org_id, provider, issuer_url, client_id, client_secret, allowed_domains_json, default_role, enabled, updated_at] = args;
          tables.org_sso_configs.set(org_id, {
            org_id,
            provider,
            issuer_url,
            client_id,
            client_secret,
            allowed_domains_json,
            default_role,
            enabled,
            updated_at,
            has_secret: client_secret ? 1 : 0,
          });
        }
        return { success: true };
      },
      async first() {
        const q = query.replace(/\s+/g, " ").trim();
        if (q.includes("FROM user_sessions WHERE token_hash = ?")) {
          return tables.user_sessions.get(args[0]) || null;
        }
        if (q.includes("FROM magic_links WHERE token_hash = ?")) {
          return tables.magic_links.get(args[0]) || null;
        }
        if (q.includes("FROM org_members WHERE id = ? AND org_id = ?")) {
          const row = tables.org_members.get(args[0]);
          return row && row.org_id === args[1] ? row : null;
        }
        if (q.includes("FROM org_members WHERE org_id = ? AND email = ?")) {
          return Array.from(tables.org_members.values()).find((r) => r.org_id === args[0] && r.email === args[1]) || null;
        }
        if (q.includes("FROM org_members WHERE email = ?")) {
          return Array.from(tables.org_members.values()).find((r) => r.email === args[0]) || null;
        }
        if (q.includes("FROM org_sso_configs WHERE org_id = ?")) {
          return tables.org_sso_configs.get(args[0]) || null;
        }
        if (q.includes("FROM agent_heartbeats WHERE org_id = ? AND agent_id = ?")) {
          return tables.agent_heartbeats.get(`${args[0]}:${args[1]}`) || null;
        }
        if (q.includes("COUNT(*) as cnt FROM agent_heartbeats WHERE org_id = ?")) {
          return {
            cnt: Array.from(tables.agent_heartbeats.values()).filter((r) => r.org_id === args[0]).length,
          };
        }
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
        if (q.includes("FROM siem_configs WHERE org_id = ?")) {
          const row = tables.siem_configs.get(args[0]);
          if (!row) return null;
          return { ...row, has_token: row.secret_or_token ? 1 : 0 };
        }
        if (q.includes("FROM break_glass_overrides WHERE org_id = ?")) {
          return tables.break_glass_overrides.get(args[0]) || null;
        }
        if (q.includes("FROM org_alert_channels WHERE org_id = ?")) {
          return tables.org_alert_channels.get(args[0]) || null;
        }
        if (q.includes("SELECT seq, entry_hash FROM incidents WHERE org_id = ?")) {
          const rows = Array.from(tables.incidents.values())
            .filter((r) => r.org_id === args[0] && r.seq !== null && r.seq !== undefined)
            .sort((a, b) => Number(b.seq) - Number(a.seq));
          return rows[0] ? { seq: rows[0].seq, entry_hash: rows[0].entry_hash } : null;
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
        if (q.includes("FROM incidents WHERE org_id = ? AND seq IS NOT NULL")) {
          return {
            results: Array.from(tables.incidents.values())
              .filter((r) => r.org_id === args[0] && r.seq !== null && r.seq !== undefined)
              .sort((a, b) => Number(a.seq) - Number(b.seq)),
          };
        }
        if (q.includes("FROM org_members WHERE org_id = ?")) {
          return { results: Array.from(tables.org_members.values()).filter((r) => r.org_id === args[0]) };
        }
        if (q.includes("FROM org_sso_configs WHERE enabled = 1")) {
          return { results: Array.from(tables.org_sso_configs.values()).filter((r) => r.enabled === 1) };
        }
        if (q.includes("FROM agent_heartbeats WHERE org_id = ?")) {
          return { results: Array.from(tables.agent_heartbeats.values()).filter((r) => r.org_id === args[0]) };
        }
        if (q.includes("FROM fleet_diagnostics WHERE org_id = ?")) {
          return {
            results: Array.from(tables.fleet_diagnostics.values())
              .filter((r) => r.org_id === args[0])
              .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))),
          };
        }
        if (q.includes("FROM incidents WHERE org_id = ?")) {
          return {
            results: Array.from(tables.incidents.values())
              .filter((r) => r.org_id === args[0])
              .sort((a, b) => Number(a.seq || 0) - Number(b.seq || 0)),
          };
        }
        return { results: [] };
      },
    };
    return stmt;
  }

  return {
    __tables: tables,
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

  it("chains incidents/DBShield audit events with attribution, exports CSV/JSONL, detects D1 tampering, and guards SIEM", async () => {
    const env = createInMemoryEnv();
    const regRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/orgs/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Regulated FinTech", email: "ciso@fintech.io" }),
      }),
      env,
    );
    const reg = await regRes.json();

    // 1. SIEM config rejects agent token (403), rejects loopback/SSRF URL (400), accepts HTTPS splunk config (200)
    const devSiemPut = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/siem", {
        method: "PUT",
        headers: { Authorization: `Bearer ${reg.enrollToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "splunk", endpointUrl: "https://splunk.example.com/services/collector" }),
      }),
      env,
    );
    assert.equal(devSiemPut.status, 403);

    const badSiemPut = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/siem", {
        method: "PUT",
        headers: { Authorization: `Bearer ${reg.apiToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "webhook", endpointUrl: "http://169.254.169.254/latest/meta-data" }),
      }),
      env,
    );
    assert.equal(badSiemPut.status, 400);

    const okSiemPut = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/siem", {
        method: "PUT",
        headers: { Authorization: `Bearer ${reg.apiToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "splunk",
          endpointUrl: "https://siem.example.invalid/services/collector",
          secretOrToken: ["splunk", "hec", "fixture"].join("-"),
          enabled: false,
        }),
      }),
      env,
    );
    assert.equal(okSiemPut.status, 200);

    // 2. Ingest sequential attributed events (AgentShield incident + DBShield SQL audit) with raw secret sanitized
    const fakeSecretPart = ["sk", "liveexample9999999999"].join("-");
    const inc1Res = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/telemetry/incident", {
        method: "POST",
        headers: { Authorization: `Bearer ${reg.enrollToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId: "claude-mac-1",
          actorEmail: "alice@fintech.io",
          hostname: "alice-mbp",
          repoName: "payments-core",
          cliVersion: "0.2.5",
          ruleId: "ORG_SECRET_BLOCK",
          command: `export OPENAI_API_KEY=${fakeSecretPart}`,
          reason: `Blocked secret exposure ${fakeSecretPart}`,
          severity: "critical",
        }),
      }),
      env,
    );
    assert.equal(inc1Res.status, 201);
    const inc1 = await inc1Res.json();
    assert.equal(inc1.seq, 1);

    const db1Res = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/dbshield/audit", {
        method: "POST",
        headers: { Authorization: `Bearer ${reg.enrollToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId: "dbshield-mcp",
          actorEmail: "bob@fintech.io",
          hostname: "bob-linux",
          repoName: "billing-service",
          cliVersion: "0.2.4",
          ruleId: "ORG_POLICY_BLOCKED_OPERATION",
          sql: "DROP TABLE ledger_entries;",
          summary: "Blocked destructive DDL on payments schema",
          severity: "critical",
        }),
      }),
      env,
    );
    assert.equal(db1Res.status, 201);
    const db1 = await db1Res.json();
    assert.equal(db1.seq, 2);
    assert.equal(db1.prevHash, inc1.entryHash);

    // Ensure raw secret was redacted before storing in D1 or R2
    const storedInc1 = env.__tables.incidents.get(inc1.id);
    assert.equal(storedInc1.summary.includes(fakeSecretPart), false);
    assert.equal(storedInc1.summary.includes("[REDACTED_SECRET]"), true);
    assert.equal(storedInc1.actor_email, "alice@fintech.io");
    assert.equal(storedInc1.repo_name, "payments-core");

    // 3. Verify intact hash chain passes
    const verifyOkRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/compliance/verify", {
        method: "POST",
        headers: { Authorization: `Bearer ${reg.apiToken}` },
      }),
      env,
    );
    assert.equal(verifyOkRes.status, 200);
    const verifyOk = await verifyOkRes.json();
    assert.equal(verifyOk.valid, true);
    assert.equal(verifyOk.status, "VERIFIED");
    assert.equal(verifyOk.totalEntries, 2);

    // 4. Export CSV & JSONL bundles with attribution and signature header
    const csvRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/compliance/export?format=csv", {
        method: "GET",
        headers: { Authorization: `Bearer ${reg.apiToken}` },
      }),
      env,
    );
    assert.equal(csvRes.status, 200);
    assert.ok(csvRes.headers.get("Content-Disposition")?.includes(".csv"));
    assert.ok(csvRes.headers.get("X-Shield-Signature")?.startsWith("ecdsa-p256-sha256="));
    const csvText = await csvRes.text();
    assert.ok(csvText.includes("actor_email,hostname,repo_name,cli_version,command_hash"));
    assert.ok(csvText.includes("alice@fintech.io"));
    assert.ok(csvText.includes("billing-service"));

    const jsonlRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/compliance/export?format=jsonl", {
        method: "GET",
        headers: { Authorization: `Bearer ${reg.apiToken}` },
      }),
      env,
    );
    assert.equal(jsonlRes.status, 200);
    const lines = (await jsonlRes.text()).trim().split("\n");
    assert.equal(lines.length, 2);

    // 5. Mutate 1 historical row in D1 -> hash chain verification MUST fail
    storedInc1.summary = "Tampered summary trying to hide incident";
    const verifyTamperedRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/compliance/verify", {
        method: "POST",
        headers: { Authorization: `Bearer ${reg.apiToken}` },
      }),
      env,
    );
    assert.equal(verifyTamperedRes.status, 200);
    const verifyTampered = await verifyTamperedRes.json();
    assert.equal(verifyTampered.valid, false);
    assert.equal(verifyTampered.status, "TAMPERED");
    assert.equal(verifyTampered.brokenAtSeq, 1);
    assert.equal(verifyTampered.brokenId, inc1.id);
  });

  it("supports Break-Glass Audit-Only toggle, Slack/Teams approval paging, and email on-call classification", async () => {
    const env = createInMemoryEnv();
    env.ONCALL_ALERT_WEBHOOK_URL = "https://alerts.example.com/oncall";
    const regRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/orgs/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "MondayUnblock Org", email: "cto@unblock.io" }),
      }),
      env,
    );
    const reg = await regRes.json();

    // Intercept outbound Slack & on-call webhooks during test
    const dispatched = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      dispatched.push({ url: String(url), body: init?.body ? JSON.parse(String(init.body)) : null });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    try {
      // 1. Agent token gets 403 on alert config and 403 on break-glass toggle
      const agentAlertPut = await worker.fetch(
        new Request("https://shield.ritualdev.in/api/v1/alerts/channels", {
          method: "PUT",
          headers: { Authorization: `Bearer ${reg.enrollToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ provider: "slack", webhookUrl: "https://hooks.slack.com/services/T/B/X" }),
        }),
        env,
      );
      assert.equal(agentAlertPut.status, 403);

      const agentBgPost = await worker.fetch(
        new Request("https://shield.ritualdev.in/api/v1/break-glass", {
          method: "POST",
          headers: { Authorization: `Bearer ${reg.enrollToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ enabled: true, durationHours: 1 }),
        }),
        env,
      );
      assert.equal(agentBgPost.status, 403);

      // 2. Admin saves Slack paging webhook (localhost rejected with 400 first)
      const badHook = await worker.fetch(
        new Request("https://shield.ritualdev.in/api/v1/alerts/channels", {
          method: "PUT",
          headers: { Authorization: `Bearer ${reg.apiToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ provider: "slack", webhookUrl: "http://127.0.0.1:9000/hook" }),
        }),
        env,
      );
      assert.equal(badHook.status, 400);

      const okHook = await worker.fetch(
        new Request("https://shield.ritualdev.in/api/v1/alerts/channels", {
          method: "PUT",
          headers: { Authorization: `Bearer ${reg.apiToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: "slack",
            webhookUrl: "https://hooks.slack.com/services/T123/B456/SECRET",
            channelLabel: "#sec-ops",
          }),
        }),
        env,
      );
      assert.equal(okHook.status, 200);

      // 3. Admin enables Break-Glass Audit-Only Mode (4h) -> policy endpoints reflect auditOnly + ledger logs it
      const enableBgRes = await worker.fetch(
        new Request("https://shield.ritualdev.in/api/v1/break-glass", {
          method: "POST",
          headers: { Authorization: `Bearer ${reg.apiToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ enabled: true, durationHours: 4, reason: "False positive on vitest monorepo" }),
        }),
        env,
      );
      assert.equal(enableBgRes.status, 200);
      const enableBg = await enableBgRes.json();
      assert.equal(enableBg.breakGlass.active, true);
      assert.equal(enableBg.breakGlass.durationHours, 4);
      assert.equal(enableBg.auditSeq, 1);

      const agentPol = await (
        await worker.fetch(
          new Request(`https://shield.ritualdev.in/api/v1/policies/${reg.orgId}`, {
            headers: { Authorization: `Bearer ${reg.enrollToken}` },
          }),
          env,
        )
      ).json();
      assert.equal(agentPol.auditOnly, true);
      assert.equal(agentPol.enforcementMode, "audit-only");
      assert.equal(agentPol.breakGlass.active, true);

      const dbPol = await (
        await worker.fetch(
          new Request(`https://shield.ritualdev.in/api/v1/dbshield/policies/${reg.orgId}`, {
            headers: { Authorization: `Bearer ${reg.enrollToken}` },
          }),
          env,
        )
      ).json();
      assert.equal(dbPol.auditOnly, true);
      assert.equal(dbPol.enforcementMode, "audit-only");

      // 4. SQL approval request dispatches Slack card containing direct /cloud approval URL
      const aprRes = await worker.fetch(
        new Request("https://shield.ritualdev.in/api/v1/dbshield/approvals", {
          method: "POST",
          headers: { Authorization: `Bearer ${reg.enrollToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            requestedBy: "ci-runner",
            databaseName: "prod_billing",
            statementPreview: "ALTER TABLE invoices ADD COLUMN tax_id TEXT;",
            riskLevel: "HIGH",
          }),
        }),
        env,
      );
      assert.equal(aprRes.status, 201);
      const aprBody = await aprRes.json();
      assert.ok(aprBody.approveUrl.includes(`approval=${aprBody.id}`));
      assert.ok(
        dispatched.some(
          (d) =>
            d.url.includes("hooks.slack.com") &&
            JSON.stringify(d.body).includes(`approval=${aprBody.id}`),
        ),
      );

      // 5. Disable Break-Glass -> blocking enforcement restored & audit chain stays valid
      const disableBgRes = await worker.fetch(
        new Request("https://shield.ritualdev.in/api/v1/break-glass", {
          method: "POST",
          headers: { Authorization: `Bearer ${reg.apiToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ enabled: false, reason: "Rule hotfix shipped" }),
        }),
        env,
      );
      assert.equal(disableBgRes.status, 200);
      const restoredPol = await (
        await worker.fetch(
          new Request(`https://shield.ritualdev.in/api/v1/policies/${reg.orgId}`, {
            headers: { Authorization: `Bearer ${reg.enrollToken}` },
          }),
          env,
        )
      ).json();
      assert.equal(restoredPol.auditOnly, false);
      assert.equal(restoredPol.enforcementMode, "enforce");

      // 6. Cloudflare Email handler classifies security@ritualdev.in as P1 and pages on-call webhook
      await worker.email(
        {
          from: "ciso@acme-bank.com",
          to: "security@ritualdev.in",
          headers: { get: (k) => (k.toLowerCase() === "subject" ? "[P1-CRITICAL] Kernel sandbox stall" : null) },
          forward: async () => {},
        },
        env,
      );
      assert.equal(env.__tables.support_tickets.size, 1);
      const ticket = Array.from(env.__tables.support_tickets.values())[0];
      assert.equal(ticket.severity, "P1");
      assert.ok(dispatched.some((d) => d.url === "https://alerts.example.com/oncall" && d.body.severity === "P1"));
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("supports passwordless magic-link, OIDC SSO RS256 login, 4-role RBAC invites, and per-seat billing gates", async () => {
    const env = createInMemoryEnv();
    env.DODO_WEBHOOK_SECRET = "whsec_" + Buffer.from("phase5_seat_webhook_secret").toString("base64");

    // 1. CTO initiates passwordless magic link without storing raw API tokens
    const mlReqRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/auth/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "cto@fintech-saas.io", orgName: "Fintech SaaS" }),
      }),
      env,
    );
    assert.equal(mlReqRes.status, 200);
    const mlReq = await mlReqRes.json();
    assert.equal(mlReq.delivery, "preview");
    assert.ok(mlReq.magicToken);

    const mlVerifyRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/auth/magic-link/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: mlReq.magicToken }),
      }),
      env,
    );
    assert.equal(mlVerifyRes.status, 200);
    const ctoSession = await mlVerifyRes.json();
    assert.equal(ctoSession.role, "owner");
    assert.ok(ctoSession.sessionToken.startsWith("shld_usr_"));
    const ctoHeaders = { Authorization: `Bearer ${ctoSession.sessionToken}`, "Content-Type": "application/json" };

    // Single-use magic link cannot be replayed
    const mlReplay = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/auth/magic-link/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: mlReq.magicToken }),
      }),
      env,
    );
    assert.equal(mlReplay.status, 401);

    // 2. CTO invites an Approver and a Viewer
    const invAprRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/orgs/members", {
        method: "POST",
        headers: ctoHeaders,
        body: JSON.stringify({ email: "em@fintech-saas.io", role: "approver" }),
      }),
      env,
    );
    assert.equal(invAprRes.status, 201);
    const invViewRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/orgs/members", {
        method: "POST",
        headers: ctoHeaders,
        body: JSON.stringify({ email: "audit@fintech-saas.io", role: "viewer" }),
      }),
      env,
    );
    assert.equal(invViewRes.status, 201);

    // Approver signs in via magic link
    const emMl = await (
      await worker.fetch(
        new Request("https://shield.ritualdev.in/api/v1/auth/magic-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "em@fintech-saas.io", orgId: ctoSession.orgId }),
        }),
        env,
      )
    ).json();
    const emSess = await (
      await worker.fetch(
        new Request("https://shield.ritualdev.in/api/v1/auth/magic-link/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: emMl.magicToken }),
        }),
        env,
      )
    ).json();
    assert.equal(emSess.role, "approver");
    const emHeaders = { Authorization: `Bearer ${emSess.sessionToken}`, "Content-Type": "application/json" };

    // Viewer signs in via magic link
    const viewMl = await (
      await worker.fetch(
        new Request("https://shield.ritualdev.in/api/v1/auth/magic-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "audit@fintech-saas.io", orgId: ctoSession.orgId }),
        }),
        env,
      )
    ).json();
    const viewSess = await (
      await worker.fetch(
        new Request("https://shield.ritualdev.in/api/v1/auth/magic-link/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: viewMl.magicToken }),
        }),
        env,
      )
    ).json();
    assert.equal(viewSess.role, "viewer");
    const viewHeaders = { Authorization: `Bearer ${viewSess.sessionToken}`, "Content-Type": "application/json" };

    // Rotate device token so laptops enroll
    const rotRes = await (
      await worker.fetch(
        new Request("https://shield.ritualdev.in/api/v1/orgs/tokens/rotate", {
          method: "POST",
          headers: ctoHeaders,
          body: JSON.stringify({ target: "agent" }),
        }),
        env,
      )
    ).json();
    const devHeaders = { Authorization: `Bearer ${rotRes.enrollToken}`, "Content-Type": "application/json" };

    // Submit approval request, verify Viewer -> 403, Approver -> 200, Approver policy PUT -> 403
    const apr = await (
      await worker.fetch(
        new Request("https://shield.ritualdev.in/api/v1/dbshield/approvals", {
          method: "POST",
          headers: devHeaders,
          body: JSON.stringify({ requestedBy: "bot", databaseName: "prod", statementPreview: "DROP TABLE tmp;" }),
        }),
        env,
      )
    ).json();

    assert.equal(
      (
        await worker.fetch(
          new Request(`https://shield.ritualdev.in/api/v1/dbshield/approvals/${apr.id}/decision`, {
            method: "POST",
            headers: viewHeaders,
            body: JSON.stringify({ decision: "approved" }),
          }),
          env,
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await worker.fetch(
          new Request(`https://shield.ritualdev.in/api/v1/policies/${ctoSession.orgId}`, {
            method: "PUT",
            headers: emHeaders,
            body: JSON.stringify({ entropyThreshold: 3.8 }),
          }),
          env,
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await worker.fetch(
          new Request(`https://shield.ritualdev.in/api/v1/dbshield/approvals/${apr.id}/decision`, {
            method: "POST",
            headers: emHeaders,
            body: JSON.stringify({ decision: "approved" }),
          }),
          env,
        )
      ).status,
      200,
    );

    // 3. Configure OIDC SSO (Okta / Entra / Google) & verify RS256 JWKS token exchange
    const { publicKey: rsaPub, privateKey: rsaPriv } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
    const jwkPub = rsaPub.export({ format: "jwk" });
    jwkPub.kid = "okta-key-1";
    jwkPub.alg = "RS256";
    jwkPub.use = "sig";

    assert.equal(
      (
        await worker.fetch(
          new Request("https://shield.ritualdev.in/api/v1/auth/sso/config", {
            method: "PUT",
            headers: ctoHeaders,
            body: JSON.stringify({
              provider: "okta",
              issuerUrl: "https://idp.fintech-saas.io/oauth2/default",
              clientId: "ritual_okta_client_1",
              allowedDomains: ["fintech-saas.io"],
              defaultRole: "security_admin",
              enabled: true,
            }),
          }),
          env,
        )
      ).status,
      200,
    );

    const origFetch = globalThis.fetch;
    let currentIdToken = "";
    globalThis.fetch = async (url) => {
      const s = String(url);
      if (s.endsWith("/.well-known/openid-configuration")) {
        return new Response(
          JSON.stringify({
            authorization_endpoint: "https://idp.fintech-saas.io/oauth2/default/v1/authorize",
            token_endpoint: "https://idp.fintech-saas.io/oauth2/default/v1/token",
            jwks_uri: "https://idp.fintech-saas.io/oauth2/default/v1/keys",
          }),
          { status: 200 },
        );
      }
      if (s.endsWith("/v1/token")) {
        return new Response(JSON.stringify({ id_token: currentIdToken }), { status: 200 });
      }
      if (s.endsWith("/v1/keys")) {
        return new Response(JSON.stringify({ keys: [jwkPub] }), { status: 200 });
      }
      return new Response("not mocked", { status: 404 });
    };

    try {
      const ssoStartRes = await (
        await worker.fetch(
          new Request("https://shield.ritualdev.in/api/v1/auth/sso/start", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: "sec-lead@fintech-saas.io" }),
          }),
          env,
        )
      ).json();
      assert.ok(ssoStartRes.authorizeUrl.includes("code_challenge_method=S256"));
      const authUrl = new URL(ssoStartRes.authorizeUrl);
      const nonce = authUrl.searchParams.get("nonce");

      const hdrB64 = Buffer.from(JSON.stringify({ alg: "RS256", kid: "okta-key-1", typ: "JWT" })).toString("base64url");
      const payB64 = Buffer.from(
        JSON.stringify({
          iss: "https://idp.fintech-saas.io/oauth2/default",
          aud: "ritual_okta_client_1",
          sub: "okta|998877",
          email: "sec-lead@fintech-saas.io",
          nonce,
          exp: Math.floor(Date.now() / 1000) + 600,
        }),
      ).toString("base64url");
      const sigB64 = crypto.sign("RSA-SHA256", Buffer.from(`${hdrB64}.${payB64}`), rsaPriv).toString("base64url");
      currentIdToken = `${hdrB64}.${payB64}.${sigB64}`;

      const cbRes = await (
        await worker.fetch(
          new Request("https://shield.ritualdev.in/api/v1/auth/sso/callback", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ state: ssoStartRes.state, code: "auth_code_xyz" }),
          }),
          env,
        )
      ).json();
      assert.equal(cbRes.role, "security_admin");
      assert.equal(cbRes.email, "sec-lead@fintech-saas.io");
      assert.ok(cbRes.sessionToken.startsWith("shld_usr_"));
    } finally {
      globalThis.fetch = origFetch;
    }

    // 4. Per-Seat Billing Gate: Free plan allows 3 laptops, blocks 4th with 402 until Dodo expands seat_limit
    for (let i = 1; i <= 3; i++) {
      const hb = await worker.fetch(
        new Request("https://shield.ritualdev.in/api/v1/telemetry/heartbeat", {
          method: "POST",
          headers: devHeaders,
          body: JSON.stringify({ agentId: `laptop-${i}`, hostname: `mac-${i}`, agentRuntime: "claude-code" }),
        }),
        env,
      );
      assert.equal(hb.status, 200);
    }
    const hb4Blocked = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/telemetry/heartbeat", {
        method: "POST",
        headers: devHeaders,
        body: JSON.stringify({ agentId: "laptop-4", hostname: "mac-4", agentRuntime: "claude-code" }),
      }),
      env,
    );
    assert.equal(hb4Blocked.status, 402);

    // Trigger signed Dodo webhook purchasing 10 Team seats
    const rawWebhook = JSON.stringify({
      id: "evt_seat_upgrade_1",
      type: "payment.succeeded",
      data: {
        payment_id: "pay_team_10_seats",
        quantity: 10,
        product_id: "pdt_0NpjONLXnMYR9e2SUlYJt",
        metadata: { orgId: ctoSession.orgId, tier: "team", seats: "10" },
        customer: { email: "cto@fintech-saas.io" },
      },
    });
    const whId = "wh_msg_seats_1";
    const whTs = String(Math.floor(Date.now() / 1000));
    const whSig =
      "v1," +
      crypto
        .createHmac("sha256", Buffer.from("phase5_seat_webhook_secret"))
        .update(`${whId}.${whTs}.${rawWebhook}`)
        .digest("base64");
    const whRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/webhooks/dodo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "webhook-id": whId,
          "webhook-timestamp": whTs,
          "webhook-signature": whSig,
        },
        body: rawWebhook,
      }),
      env,
    );
    assert.equal(whRes.status, 200);
    const whJson = await whRes.json();
    assert.equal(whJson.seatLimit, 10);

    // 4th laptop now checks in cleanly!
    const hb4Ok = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/telemetry/heartbeat", {
        method: "POST",
        headers: devHeaders,
        body: JSON.stringify({ agentId: "laptop-4", hostname: "mac-4", agentRuntime: "claude-code" }),
      }),
      env,
    );
    assert.equal(hb4Ok.status, 200);

    // Viewer can export verified compliance bundle
    const exportRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/compliance/export?format=jsonl", {
        headers: viewHeaders,
      }),
      env,
    );
    assert.equal(exportRes.status, 200);
  });

  it("aggregates Shadow-AI tool discovery and silent diagnostics across enrolled laptops via /api/v1/fleet/overview", async () => {
    const env = createInMemoryEnv();
    const reg = await (
      await worker.fetch(
        new Request("https://shield.ritualdev.in/api/v1/orgs/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "FleetZero Co", email: "ciso@fleetzero.io" }),
        }),
        env,
      )
    ).json();

    const adminHeaders = { Authorization: `Bearer ${reg.apiToken}`, "Content-Type": "application/json" };
    const enrollHeaders = { Authorization: `Bearer ${reg.enrollToken}`, "Content-Type": "application/json" };

    // Laptop 1 reports full protection on Claude Code + Cursor, but detects unwired local Ollama
    const hb1Res = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/telemetry/heartbeat", {
        method: "POST",
        headers: enrollHeaders,
        body: JSON.stringify({
          agentId: "mac-eng-01",
          hostname: "mac-eng-01.corp",
          agentRuntime: "fleet-enroll",
          osPlatform: "darwin",
          arch: "arm64",
          sandboxBackend: "seatbelt",
          cliVersions: { agentshield: "0.2.7", dbshield: "0.2.6", ctxguard: "0.1.6" },
          discoveredTools: [
            { id: "claude-code", name: "Claude Code", scope: "user", userProfile: "alice", status: "protected" },
            { id: "cursor", name: "Cursor", scope: "user", userProfile: "alice", status: "protected" },
            { id: "ollama", name: "Ollama Local LLM", scope: "system", status: "unwired", detail: "Local daemon detected on 11434" },
          ],
        }),
      }),
      env,
    );
    assert.equal(hb1Res.status, 200);
    const hb1Json = await hb1Res.json();
    assert.equal(hb1Json.healthStatus, "degraded");
    assert.equal(hb1Json.coveragePct, 66.7);

    // Laptop 2 checks in protected, then hits a corporate TLS/sandbox failure sent silently via /diagnostics
    const hb2Res = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/telemetry/heartbeat", {
        method: "POST",
        headers: enrollHeaders,
        body: JSON.stringify({
          agentId: "win-fin-09",
          hostname: "win-fin-09.corp",
          agentRuntime: "fleet-enroll",
          osPlatform: "win32",
          arch: "x64",
          sandboxBackend: "dpapi",
          discoveredTools: [
            { id: "claude-code", name: "Claude Code", scope: "user", userProfile: "bob", status: "protected" },
          ],
        }),
      }),
      env,
    );
    assert.equal(hb2Res.status, 200);
    const hb2Json = await hb2Res.json();
    assert.equal(hb2Json.healthStatus, "healthy");
    assert.equal(hb2Json.coveragePct, 100);

    const diagRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/telemetry/diagnostics", {
        method: "POST",
        headers: enrollHeaders,
        body: JSON.stringify({
          agentId: "win-fin-09",
          hostname: "win-fin-09.corp",
          product: "agentshield",
          osPlatform: "win32",
          arch: "x64",
          cliVersion: "0.2.7",
          severity: "error",
          errorCode: "POLICY_SYNC_TLS_INTERCEPT",
          summary: "Proxy blocked fetch token=shld_dev_0123456789abcdef while syncing shield.ritualdev.in",
          details: { exitCode: "UNABLE_TO_VERIFY_LEAF_SIGNATURE" },
        }),
      }),
      env,
    );
    assert.equal(diagRes.status, 201);

    const fleetRes = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/fleet/overview", { headers: adminHeaders }),
      env,
    );
    assert.equal(fleetRes.status, 200);
    const fleet = await fleetRes.json();
    assert.equal(fleet.fleetSummary.totalDevices, 2);
    assert.equal(fleet.fleetSummary.degradedDevices, 1);
    assert.equal(fleet.fleetSummary.failingDevices, 1);
    assert.equal(fleet.fleetSummary.unwiredToolsCount, 1);
    assert.equal(fleet.recentDiagnostics.length, 1);
    assert.equal(fleet.recentDiagnostics[0].error_code, "POLICY_SYNC_TLS_INTERCEPT");
    assert.ok(!fleet.recentDiagnostics[0].summary.includes("shld_dev_0123456789abcdef"));
    assert.ok(fleet.fleetSummary.shadowAiTools.some((t) => t.id === "ollama" && t.unwired === 1));

    // Device token cannot remotely quarantine endpoints (403); admin token can quarantine & release
    const qDenied = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/fleet/devices/win-fin-09/quarantine", {
        method: "POST",
        headers: enrollHeaders,
        body: JSON.stringify({ quarantined: true }),
      }),
      env,
    );
    assert.equal(qDenied.status, 403);

    const qOk = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/fleet/devices/win-fin-09/quarantine", {
        method: "POST",
        headers: adminHeaders,
        body: JSON.stringify({ quarantined: true, reason: "Leaked key triage" }),
      }),
      env,
    );
    assert.equal(qOk.status, 200);
    const qJson = await qOk.json();
    assert.equal(qJson.quarantined, true);

    // Subsequent heartbeat preserves admin quarantine state until released
    const hbAfterQ = await worker.fetch(
      new Request("https://shield.ritualdev.in/api/v1/telemetry/heartbeat", {
        method: "POST",
        headers: enrollHeaders,
        body: JSON.stringify({ agentId: "win-fin-09", hostname: "win-fin-09.corp" }),
      }),
      env,
    );
    assert.equal(hbAfterQ.status, 200);
    assert.equal((await hbAfterQ.json()).quarantined, true);
  });
});
