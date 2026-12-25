import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AgentShield & RitualDev Pricing — Community OSS ($0), Team ($19/seat) & Enterprise VPC ($49/seat)",
  description:
    "Clear pricing for AgentShield, DBShield, and SkillPrism: Community OSS ($0 forever), Cloud Team & Policy Gate ($19/seat/mo), Team Infra Hub ($99/mo), and Enterprise VPC Fleet ($49/seat/mo), plus optional add-ons.",
  alternates: {
    canonical: "https://ritualdev.in/pricing/",
  },
  openGraph: {
    title: "AgentShield & RitualDev Defense Suite Pricing",
    description:
      "Transparent plans: Community OSS CLI ($0), Cloud Team & Policy Gate ($19/seat/mo), Team Infra Hub ($99/mo), and Enterprise VPC Fleet ($49/seat/mo).",
    url: "https://ritualdev.in/pricing/",
    siteName: "RitualDev",
    type: "website",
  },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
