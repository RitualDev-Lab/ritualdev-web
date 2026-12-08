import { buildRouteMetadata, PassthroughLayout } from "@/lib/route-metadata";

export const metadata = buildRouteMetadata({
  title: "ctxguard — Enterprise Context Optimization, AST Skeletons & Prompt-Cache Gateway | RitualDev",
  description:
    "Cut prompt Cache read explosions by 70%+ with Rust Tree-sitter AST skeletons, SHA-256 diff caching, secret redaction, TOML sandbox policies, and Go/TypeScript LLM prompt-cache reverse proxies.",
  path: "/ctxguard/",
});

export default PassthroughLayout;
