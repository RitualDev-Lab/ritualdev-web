import { buildRouteMetadata, PassthroughLayout } from "@/lib/route-metadata";

export const metadata = buildRouteMetadata({
  title: "Poly — Universal Polyglot CLI & Dependency Orchestrator | RitualDev",
  description: "Unified package & dependency orchestrator across npm, PyPI/uv, Cargo, and Go Modules with OSV auditing.",
  path: "/poly/",
  noIndex: true,
  follow: true,
  canonicalOverride: "https://poly.ritualdev.in/",
});

export default PassthroughLayout;
