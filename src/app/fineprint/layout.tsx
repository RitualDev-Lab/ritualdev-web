import { buildRouteMetadata, PassthroughLayout } from "@/lib/route-metadata";

export const metadata = buildRouteMetadata({
  title: "FinePrint AI — Local In-Browser Contract & NDA Redline Scanner | RitualDev",
  description: "Audit SaaS contracts, leases, and NDAs across 60+ legal rules 100% locally in browser memory with zero document uploads.",
  path: "/fineprint/",
  ogImage: "https://ritualdev.in/og/fineprint.png",
  ogWidth: 1280,
  ogHeight: 640,
});

export default PassthroughLayout;
