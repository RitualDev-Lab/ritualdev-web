import { buildRouteMetadata, PassthroughLayout } from "@/lib/route-metadata";

export const metadata = buildRouteMetadata({
  title: "DevShelf — 634+ Verified Open-Source Developer Tools & MCP Servers | RitualDev",
  description: "Zero-paywall directory indexing 634+ verified open-source developer tools, free APIs, and Model Context Protocol (MCP) servers.",
  path: "/devshelf/",
  noIndex: true,
  follow: true,
  canonicalOverride: "https://devshelf.ritualdev.in/",
});

export default PassthroughLayout;
