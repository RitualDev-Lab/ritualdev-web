import { buildRouteMetadata, PassthroughLayout } from "@/lib/route-metadata";

export const metadata = buildRouteMetadata({
  title: "SkillPrism — JIT Tool Context Compaction (96.7% Token Reduction) | RitualDev",
  description: "Cut LLM tool-calling prompt bloat by 96.7% with progressive JIT schema disclosure and Redis VPC caching.",
  path: "/skillprism/",
  ogImage: "https://ritualdev.in/og/skillprism.png",
  ogWidth: 1280,
  ogHeight: 640,
});

export default PassthroughLayout;
