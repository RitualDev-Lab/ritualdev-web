import type { Metadata } from "next";
import type { ReactNode } from "react";

export interface RouteMetadataOptions {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
  follow?: boolean;
  canonicalOverride?: string;
  ogImage?: string;
  ogWidth?: number;
  ogHeight?: number;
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
  ogImage = "https://ritualdev.in/og-image.png",
  ogWidth = 1200,
  ogHeight = 630,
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
          url: ogImage,
          width: ogWidth,
          height: ogHeight,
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
      images: [ogImage],
    },
  };
}

export function PassthroughLayout({ children }: { children: ReactNode }) {
  return children;
}
