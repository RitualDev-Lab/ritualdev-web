import type { Metadata } from "next";
import type { ReactNode } from "react";

export interface RouteMetadataOptions {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
  follow?: boolean;
  canonicalOverride?: string;
}

/**
 * Builds consistent per-route Metadata with an explicit canonical URL so pages
 * never inherit the root canonical or fall into duplicate-canonical exclusions.
 */
export function buildRouteMetadata({
  title,
  description,
  path,
  noIndex = false,
  follow = !noIndex,
  canonicalOverride,
}: RouteMetadataOptions): Metadata {
  const normalized = path === "/" ? "/" : `/${path.replace(/^\/+|\/+$/g, "")}/`;
  const canonical = canonicalOverride ?? `https://ritualdev.in${normalized}`;
  return {
    title,
    description,
    alternates: { canonical },
    ...(noIndex ? { robots: { index: false, follow } } : {}),
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: "RitualDev",
      images: [
        {
          url: "https://ritualdev.in/og-image.png",
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
      locale: "en_US",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["https://ritualdev.in/og-image.png"],
    },
  };
}

export function PassthroughLayout({ children }: { children: ReactNode }) {
  return children;
}
