import { buildRouteMetadata, PassthroughLayout } from "@/lib/route-metadata";

export const metadata = buildRouteMetadata({
  title: "Signing In — RitualDev",
  description: "Completing your Supabase authentication session for RitualDev Portal.",
  path: "/auth/callback/",
  noIndex: true,
  follow: false,
});

export default PassthroughLayout;
