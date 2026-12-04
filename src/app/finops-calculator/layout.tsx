import { buildRouteMetadata, PassthroughLayout } from "@/lib/route-metadata";

export const metadata = buildRouteMetadata({
  title: "LLM Token FinOps Calculator — SkillPrism Context Compaction ROI | RitualDev",
  description: "Estimate monthly Claude, GPT-4o, and Gemini API spend savings with SkillPrism JIT context compaction and schema progressive disclosure.",
  path: "/finops-calculator/",
});

export default PassthroughLayout;
