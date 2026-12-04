import { buildRouteMetadata, PassthroughLayout } from "@/lib/route-metadata";

export const metadata = buildRouteMetadata({
  title: "MCP Server Security Grades & Vulnerability Audits | RitualDev",
  description: "Audited security posture, CWE risk breakdown, and mitigation controls across popular Model Context Protocol (MCP) servers.",
  path: "/mcp-security/",
});

export default PassthroughLayout;
