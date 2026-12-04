import HomePageClient from "@/components/HomePageClient";
import { buildRouteMetadata } from "@/lib/route-metadata";

export const metadata = buildRouteMetadata({
  title: "RitualDev — Autonomous AI Agent Defense, Sandboxing & Zero-Leak Studio",
  description:
    "Enterprise runtime secret defense, kernel sandboxing (Bubblewrap, Landlock, Seatbelt, AppContainer), database wire proxy, JIT token compaction, and 634+ verified developer tools.",
  path: "/",
});

const homeFaqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "@id": "https://ritualdev.in/#faq",
  mainEntity: [
    {
      "@type": "Question",
      name: "What is AgentShield and how does it secure AI coding agents?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "AgentShield is a runtime defense and OS-level kernel sandbox (Bubblewrap on Linux, Landlock, Seatbelt on macOS, AppContainer on Windows) designed for autonomous AI agents like Claude Code, Cursor, and Windsurf. It intercepts process execution, redacts environment credentials (.env, AWS keys, GitHub tokens) before they reach the model, and replaces sensitive tokens with synthetic decoy honeytokens.",
      },
    },
    {
      "@type": "Question",
      name: "How does DevShelf help developers find tools and MCP servers?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "DevShelf is an open-access catalog indexing 634+ verified developer tools, free APIs, and Model Context Protocol (MCP) servers with no login or paywalls, hosted at devshelf.ritualdev.in with a terminal CLI and official MCP server.",
      },
    },
    {
      "@type": "Question",
      name: "How does DBShield protect production databases from AI agent queries?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "DBShield acts as an air-gapped PostgreSQL wire proxy (protocol 3.0) and SQLite guardrail that intercepts destructive operations (DROP, TRUNCATE, UPDATE without WHERE), quarantines unindexed table scans, and triggers interactive two-man rule Slack/Teams approvals.",
      },
    },
  ],
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeFaqJsonLd) }}
      />
      <HomePageClient />
    </>
  );
}
