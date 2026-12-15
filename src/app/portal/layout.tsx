import { buildRouteMetadata, PassthroughLayout } from "@/lib/route-metadata";

export const metadata = buildRouteMetadata({
  title: "Customer License Portal — RitualDev",
  description:
    "Look up, verify, and re-deliver your RitualDev software license keys using your Dodo Payments receipt ID.",
  path: "/portal/",
  noIndex: true,
  follow: true,
});

export default PassthroughLayout;
