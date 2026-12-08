import { buildRouteMetadata, PassthroughLayout } from "@/lib/route-metadata";

export const metadata = buildRouteMetadata({
  title: "Enterprise Private VPC Pilot Program — RitualDev",
  description:
    "Deploy AgentShield, DBShield, SkillPrism, and Poly Cloud Cache in your dedicated air-gapped VPC with a 60-day commercial pilot.",
  path: "/enterprise/pilot/",
});

export default PassthroughLayout;
