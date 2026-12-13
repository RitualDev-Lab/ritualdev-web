import type { Metadata } from "next";
import PackagesClient from "./PackagesClient";

export const metadata: Metadata = {
  title: "npm & PyPI Packages (@ritualdev-lab) | RitualDev",
  description:
    "Official @ritualdev-lab npm and PyPI packages for AI coding agent context optimization (ctxguard), secret sandboxing (AgentShield), SQL guardrails (DBShield), MCP tools, and polyglot monorepos (Poly).",
  alternates: {
    canonical: "https://ritualdev.in/packages/",
  },
};

export default function PackagesPage() {
  return <PackagesClient />;
}
