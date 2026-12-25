export interface ComparisonDimension {
  aspect: string;
  ritualdev: string;
  competitor: string;
}

export interface SecurityComparison {
  slug: string;
  title: string;
  shortLabel: string;
  ritualProduct: "AgentShield" | "DBShield";
  competitorName: string;
  tagline: string;
  summary: string;
  metaDescription: string;
  commandSnippet: string;
  rows: ComparisonDimension[];
  whySwitch: string[];
  whenCompetitorFits: string;
}

export const SECURITY_COMPARISONS: SecurityComparison[] = [
  {
    slug: "gitleaks-trufflehog",
    shortLabel: "AgentShield vs. Gitleaks & TruffleHog",
    ritualProduct: "AgentShield",
    competitorName: "Gitleaks & TruffleHog",
    title: "AgentShield vs. Gitleaks & TruffleHog",
    tagline: "Runtime PreToolUse hard deny wall & fake-token proxy vs. post-commit secret scanning",
    summary:
      "Gitleaks and TruffleHog inspect git diffs and commit history after secrets already touched disk and model prompts. AgentShield stops AI agents from reading .env files in the first place and masks keys via shld_proxy_... decoys.",
    metaDescription:
      "Compare AgentShield runtime PreToolUse deny walls and shld_proxy_... outbound proxy against post-commit secret scanners like Gitleaks and TruffleHog.",
    commandSnippet: "npx -y @ritualdev-lab/agentshield protect && npx -y @ritualdev-lab/agentshield proxy-run -- curl https://api.stripe.com/v1/charges",
    rows: [
      {
        aspect: "When protection runs",
        ritualdev: "Inline at runtime (PreToolUse hook + syscall/proxy boundary)",
        competitor: "Post-write / pre-commit / CI diff after agent already read the secret",
      },
      {
        aspect: "AI reading .env / ~/.ssh",
        ritualdev: "Hard blocked (exit 2) via .claudeignore, .cursorignore & deny rules",
        competitor: "Not blocked — AI agent can still cat .env or inspect env vars",
      },
      {
        aspect: "Live API key usage by agents",
        ritualdev: "AI only receives shld_proxy_... fake tokens; real key injected only to allowlisted domains",
        competitor: "Requires putting real keys in agent process env or avoiding them",
      },
      {
        aspect: "Outbound exfiltration firewall",
        ritualdev: "Blocks curl/wget/POST payloads sending secrets to unknown hosts",
        competitor: "None (static file/git history scanner only)",
      },
      {
        aspect: "Audit & git pre-commit",
        ritualdev: "Includes agentshield scan + hook check + HMAC ledger",
        competitor: "Deep git commit history forensics across legacy branches",
      },
    ],
    whySwitch: [
      "Prevent a prompt-injected agent from reading .env or ~/.ssh before a commit ever exists.",
      "Keep real Stripe, OpenAI, and AWS tokens out of the LLM context window with shld_proxy_... surrogates.",
      "Combine static repo scanning with runtime PreToolUse hard blocks in one CLI (`agentshield protect`).",
    ],
    whenCompetitorFits:
      "Pair Gitleaks or TruffleHog alongside AgentShield if you need deep historical commit scanning and live credential verification across years of existing git history.",
  },
  {
    slug: "docker-devcontainers",
    shortLabel: "AgentShield vs. Docker & DevContainers",
    ritualProduct: "AgentShield",
    competitorName: "Docker & DevContainers",
    title: "AgentShield vs. Docker & DevContainers",
    tagline: "Kernel Landlock/Seatbelt containment & <1ms redaction vs. mounted .env & socket exposure",
    summary:
      "Developer containers frequently bind-mount the repo, .env files, git credentials, and Docker sockets directly inside the container—leaving secrets exposed to prompt injection. AgentShield isolates at the OS kernel and masks secrets in sub-millisecond memory.",
    metaDescription:
      "Compare AgentShield Landlock, Bubblewrap, and Seatbelt sandboxing with <1ms secret redaction against Docker and DevContainers for coding agents.",
    commandSnippet: "npx -y @ritualdev-lab/agentshield doctor && npx -y @ritualdev-lab/agentshield exec -- npm test",
    rows: [
      {
        aspect: "Mounted .env & host secrets",
        ritualdev: "Blocked via PreToolUse deny wall & <1ms volatile redaction",
        competitor: "Workspace bind-mounts expose .env, .npmrc & mounted SSH sockets",
      },
      {
        aspect: "Sandbox startup & daemon overhead",
        ritualdev: "OS-native Landlock / bwrap / Seatbelt / AppContainer (<1ms, zero daemon)",
        competitor: "Requires container daemon, image builds & VM layer on macOS/Windows",
      },
      {
        aspect: "IDE agent workflow integration",
        ritualdev: "Drops straight into local Claude Code, Cursor & Windsurf sessions",
        competitor: "Forces entire toolchain & language runtimes into container images",
      },
      {
        aspect: "SQL mutation & PII wire firewall",
        ritualdev: "Built-in DBShield dry-run rollback & wire PII masking",
        competitor: "Unrestricted TCP access to local/dev DB ports",
      },
      {
        aspect: "MDM fleet rollout",
        ritualdev: "Zero-Node .msi / .pkg / .deb installers with fleet-enroll",
        competitor: "Requires Docker Desktop licensing & per-repo devcontainer.json",
      },
    ],
    whySwitch: [
      "Zero Docker Desktop licensing or VM overhead on macOS and Windows developer laptops.",
      "Protect secrets and local databases even inside everyday host IDE workflows (Cursor, Claude Code, Windsurf).",
      "Roll out uniformly to 1,000+ employee workstations with signed .msi/.pkg/.deb MDM packages.",
    ],
    whenCompetitorFits:
      "Use Docker alongside AgentShield when you also need reproducible Linux OS rootfs images or custom multi-service network stacks.",
  },
  {
    slug: "saas-guardrails",
    shortLabel: "AgentShield vs. SaaS Guardrails (Lakera / NeMo)",
    ritualProduct: "AgentShield",
    competitorName: "SaaS AI Guardrails (Lakera / NeMo Guardrails)",
    title: "AgentShield vs. SaaS AI Guardrails (Lakera / NeMo)",
    tagline: "100% air-gapped local OS, DB & egress enforcement vs. sending prompts to third-party APIs",
    summary:
      "Prompt-only guardrails evaluate text through external SaaS APIs or heavyweight LLM middleware—never enforcing filesystem permissions, shell execution, outbound curl blocks, or SQL rollbacks on developer machines.",
    metaDescription:
      "Compare AgentShield 100% air-gapped local kernel, DB, and egress enforcement against external SaaS AI guardrails like Lakera and NeMo Guardrails.",
    commandSnippet: "AGENTSHIELD_AIR_GAPPED=1 npx -y @ritualdev-lab/agentshield scan .",
    rows: [
      {
        aspect: "Data sovereignty & egress",
        ritualdev: "100% local determinism (`--air-gapped`); zero code/prompts leave host",
        competitor: "SaaS guardrails send prompts to external cloud APIs",
      },
      {
        aspect: "Filesystem & bash containment",
        ritualdev: "OS kernel sandboxing + PreToolUse deny rules + outbound URL firewall",
        competitor: "Inspects LLM prompt/response text only; zero OS or filesystem control",
      },
      {
        aspect: "Database write protection",
        ritualdev: "DBShield Postgres/MySQL/SQLite proxy blocks DROP/DELETE with dry-run diff",
        competitor: "No SQL AST or wire-protocol enforcement",
      },
      {
        aspect: "Latency overhead",
        ritualdev: "<1ms local deterministic scanning & linear DFA matching",
        competitor: "Network RTT (50–300ms+) per external guardrail call",
      },
      {
        aspect: "Auditability",
        ritualdev: "Local HMAC-SHA256 hash-chained ledger + optional SIEM CEF",
        competitor: "Third-party SaaS dashboard retention",
      },
    ],
    whySwitch: [
      "Satisfy strict CISO zero-egress mandates without uploading proprietary repos or customer prompts to another vendor.",
      "Defend the actual execution surface (shell commands, file reads, outbound curl, SQL queries) rather than text prompts alone.",
      "Sub-millisecond deterministic checks never rate-limit or stall tight coding loops.",
    ],
    whenCompetitorFits:
      "SaaS prompt classifiers remain useful for consumer-facing B2C chatbot moderation; AgentShield & DBShield secure local coding agents and engineering pipelines.",
  },
  {
    slug: "dbshield-vs-postgres",
    shortLabel: "DBShield vs. Raw Postgres Roles & ORMs",
    ritualProduct: "DBShield",
    competitorName: "Raw Postgres Roles & ORMs (Prisma / Drizzle)",
    title: "DBShield vs. Raw Postgres Roles & ORMs",
    tagline: "Interactive dry-run row-count diffs, PII wire masking & Slack approvals before writes commit",
    summary:
      "Static SQL permissions are all-or-nothing and ORMs don't block an agent running raw SQL, unindexed SELECT * scans, or broad DELETE WHERE clauses inside a permitted schema. DBShield wraps sessions with role bans, rolled-back previews, PII masking, and two-man Slack/Teams approvals.",
    metaDescription:
      "Compare DBShield wire-protocol SQL firewall, dry-run rollback diffs, PII masking, and Slack approvals against raw Postgres roles and ORMs.",
    commandSnippet: "npx -y @ritualdev-lab/dbshield create-ai-role --dialect postgres --no-delete && npx -y @ritualdev-lab/dbshield run -- node app.js",
    rows: [
      {
        aspect: "Destructive DDL / bulk DELETE bans",
        ritualdev: "dbshield protect bans DROP/TRUNCATE/DELETE + generates restricted SQL role",
        competitor: "Manual GRANT/REVOKE setup; standard app roles allow destructive writes",
      },
      {
        aspect: "Dry-run rollback preview",
        ritualdev: "Runs risky UPDATE/DELETE inside rolled-back tx and shows exact affected rows",
        competitor: "No automatic pre-commit row-count blast-radius gate",
      },
      {
        aspect: "Human-in-the-loop approvals",
        ritualdev: "Blocks over maxMutationRows and dispatches HMAC Slack/MS Teams approval card",
        competitor: "Executes immediately once SQL reaches database",
      },
      {
        aspect: "Live PII response masking",
        ritualdev: "Wire masker scrubs returned emails, phones & tokens before agent reads them",
        competitor: "Returns raw production/staging PII rows verbatim",
      },
      {
        aspect: "Runaway query cost kill switch",
        ritualdev: "Blocks unindexed full-table scans & enforces maxRows / maxQueryMs",
        competitor: "No built-in agent EXPLAIN guard",
      },
    ],
    whySwitch: [
      "Prevent accidental bulk deletions while still letting AI agents inspect schemas and run safe diagnostics.",
      "Wrap any Node/Python app in one command (`dbshield run -- <cmd>`) with zero manual proxy port wiring.",
      "Generate scoped Postgres/MySQL `ai_agent_safe` roles (`dbshield create-ai-role`) for defense-in-depth at the DB engine level.",
    ],
    whenCompetitorFits:
      "Use DBShield alongside Postgres least-privilege roles and Prisma/Drizzle—DBShield even outputs least-privilege SQL grants (`create-ai-role`) for your database.",
  },
];

export function getSecurityComparison(slug: string): SecurityComparison | undefined {
  return SECURITY_COMPARISONS.find((item) => item.slug === slug);
}
