import { buildRouteMetadata, PassthroughLayout } from "@/lib/route-metadata";

export const metadata = buildRouteMetadata({
  title: "CEO Subscription & Telemetry Console — RitualDev",
  description:
    "Founder executive console for tracking active Dodo subscriptions, MRR, license deliveries, and telemetry logs.",
  path: "/ceo/",
  noIndex: true,
  follow: false,
});

export default PassthroughLayout;
