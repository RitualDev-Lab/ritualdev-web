import { buildRouteMetadata, PassthroughLayout } from "@/lib/route-metadata";

export const metadata = buildRouteMetadata({
  title: "AI Agent Defense Benchmarks — Kernel Sandbox vs Cloud Containers | RitualDev",
  description: "Side-by-side security & latency benchmarks comparing AgentShield + DBShield kernel sandboxing against cloud containers and API proxies.",
  path: "/benchmarks/",
});

export default PassthroughLayout;
