import { buildRouteMetadata, PassthroughLayout } from "@/lib/route-metadata";

export const metadata = buildRouteMetadata({
  title: "AgentShield & DBShield Cloud Control Plane — RitualDev",
  description:
    "Managed Cloudflare Workers, D1, KV, and R2 control plane for AgentShield fleet heartbeats, DBShield SQL approvals, audit logs, and compliance exports.",
  path: "/cloud/",
});

export default PassthroughLayout;
