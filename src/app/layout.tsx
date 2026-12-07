import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";

export const metadata: Metadata = {
  title: "RitualDev — Autonomous AI Agent Defense, Sandboxing & Zero-Leak Studio",
  description: "Enterprise runtime secret defense, kernel sandboxing (Bubblewrap, Landlock, Seatbelt, AppContainer), database wire proxy, JIT token compaction, and 634+ verified developer tools.",
  metadataBase: new URL("https://ritualdev.in"),
  keywords: [
    "AI agent security",
    "AI agent defense",
    "kernel sandbox",
    "AgentShield",
    "DBShield",
    "SkillPrism",
    "DevShelf",
    "WebSecAuditor",
    "MCPBuilderKit",
    "Model Context Protocol",
    "MCP servers directory",
    "Claude Code security hooks",
    "Cursor AI sandbox",
    "Windsurf extension",
    "database guardrail proxy",
    "token compaction",
    "prompt injection defense",
    "egress filtering",
    "Bubblewrap Landlock",
    "Seatbelt macOS",
    "AppContainer Windows",
    "zero-leak secret redactor",
    "agentshield-defense PyPI",
    "free developer tools",
    "open source alternatives to Postman Datadog Sentry"
  ],
  authors: [
    { name: "Divyanshu Jethi", url: "https://ritualdev.in/about/" },
    { name: "Sakshi Sharma", url: "https://ritualdev.in/about/" }
  ],
  creator: "RitualDev",
  publisher: "RitualDev",
  verification: {
    google: "4F91SuqID1yRYtZu5m-RhX-nuwt91lW7g-utrYMc5jY",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
      { url: "/favicon-48x48.png", type: "image/png", sizes: "48x48" },
      { url: "/favicon-192x192.png", type: "image/png", sizes: "192x192" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    shortcut: ["/favicon.ico"],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/site.webmanifest",
  openGraph: {
    title: "RitualDev — Autonomous AI Agent Defense Suite",
    description: "Enterprise runtime zero-leak defense, database guardrail proxy, and 96.7% context compaction for AI coding agents.",
    url: "https://ritualdev.in",
    siteName: "RitualDev",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "RitualDev Lab Official Logo",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "RitualDev — Autonomous AI Agent Defense",
    description: "Enterprise zero-leak sandbox and database guardrails for AI coding agents.",
    images: ["/og-image.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://ritualdev.in/#organization",
        "name": "RitualDev",
        "url": "https://ritualdev.in",
        "logo": {
          "@type": "ImageObject",
          "url": "https://ritualdev.in/logo.png",
          "width": 384,
          "height": 384
        },
        "sameAs": [
          "https://github.com/RitualDev-Lab",
          "https://open-vsx.org/namespace/ritualdev-lab",
          "https://marketplace.visualstudio.com/items?itemName=ritualdev.agentshield-defense",
          "https://pypi.org/project/agentshield-defense/"
        ],
        "description": "Independent software engineering studio specializing in autonomous AI agent defense, kernel sandboxing, database wire proxies, and offline-first developer tools.",
        "contactPoint": [
          {
            "@type": "ContactPoint",
            "email": "support@ritualdev.in",
            "contactType": "customer support"
          },
          {
            "@type": "ContactPoint",
            "email": "developer@ritualdev.in",
            "contactType": "technical support"
          },
          {
            "@type": "ContactPoint",
            "email": "security@ritualdev.in",
            "contactType": "security"
          },
          {
            "@type": "ContactPoint",
            "email": "hello@ritualdev.in",
            "contactType": "sales"
          }
        ],
        "founders": [
          {
            "@type": "Person",
            "name": "Divyanshu Jethi"
          },
          {
            "@type": "Person",
            "name": "Sakshi Sharma"
          }
        ]
      },
      {
        "@type": "WebSite",
        "@id": "https://ritualdev.in/#website",
        "url": "https://ritualdev.in",
        "name": "RitualDev",
        "alternateName": ["RitualDev Lab", "RitualDev.in"],
        "publisher": {
          "@id": "https://ritualdev.in/#organization"
        }
      },
      {
        "@type": "BreadcrumbList",
        "@id": "https://ritualdev.in/#breadcrumb",
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "RitualDev",
            "item": "https://ritualdev.in/"
          }
        ]
      },
      {
        "@type": "SoftwareApplication",
        "name": "AgentShield",
        "operatingSystem": "Linux, macOS, Windows",
        "applicationCategory": "SecurityApplication",
        "description": "Zero-leak secret defense & OS kernel sandboxing for autonomous AI coding agents (Claude Code, Cursor, Windsurf).",
        "url": "https://ritualdev.in/agentshield/",
        "codeRepository": "https://github.com/RitualDev-Lab/AgentShield",
        "sameAs": [
          "https://github.com/RitualDev-Lab/AgentShield",
          "https://www.npmjs.com/package/@ritualdev-lab/agentshield",
          "https://pypi.org/project/agentshield-defense/"
        ],
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "USD"
        }
      },
      {
        "@type": "SoftwareApplication",
        "name": "DBShield",
        "operatingSystem": "Cross-platform",
        "applicationCategory": "DeveloperApplication",
        "description": "Database guardrail wire proxy, virtual schema masking, and ChatOps approval bot.",
        "url": "https://ritualdev.in/dbshield/",
        "codeRepository": "https://github.com/RitualDev-Lab/DBShield",
        "sameAs": [
          "https://github.com/RitualDev-Lab/DBShield",
          "https://www.npmjs.com/package/@ritualdev-lab/dbshield",
          "https://glama.ai/mcp/servers/@RitualDev-Lab/dbshield"
        ],
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "USD"
        }
      },
      {
        "@type": "SoftwareApplication",
        "name": "SkillPrism",
        "operatingSystem": "Cross-platform",
        "applicationCategory": "DeveloperApplication",
        "description": "Context compaction engine cutting LLM tool prompt bloat by 96.7% using JIT progressive disclosure.",
        "url": "https://ritualdev.in/skillprism/",
        "codeRepository": "https://github.com/RitualDev-Lab/SkillPrism",
        "sameAs": [
          "https://github.com/RitualDev-Lab/SkillPrism",
          "https://www.npmjs.com/package/@ritualdev-lab/skillprism",
          "https://glama.ai/mcp/servers/@RitualDev-Lab/skillprism"
        ],
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "USD"
        }
      },
      {
        "@type": "SoftwareApplication",
        "name": "DevShelf",
        "operatingSystem": "Web, CLI (npx @ritualdev-lab/devshelf)",
        "applicationCategory": "DeveloperApplication",
        "description": "Curated catalog of 634+ verified developer tools, free APIs, and Model Context Protocol (MCP) servers with zero paywalls.",
        "url": "https://devshelf.ritualdev.in/",
        "codeRepository": "https://github.com/RitualDev-Lab/DevShelf",
        "sameAs": [
          "https://github.com/RitualDev-Lab/DevShelf",
          "https://www.npmjs.com/package/@ritualdev-lab/devshelf",
          "https://github.com/marketplace/actions/devshelf-auto-sync"
        ],
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "USD"
        }
      },
      {
        "@type": "SoftwareApplication",
        "name": "MCPShelf",
        "operatingSystem": "Web, Node.js, Python",
        "applicationCategory": "DeveloperApplication",
        "description": "Verified Model Context Protocol (MCP) server registry, AI agent stack builder, and trust scoring catalog.",
        "url": "https://mcp.ritualdev.in/",
        "codeRepository": "https://github.com/RitualDev-Lab/MCPShelf",
        "sameAs": [
          "https://github.com/RitualDev-Lab/MCPShelf",
          "https://www.npmjs.com/package/@ritualdev-lab/mcpshelf",
          "https://pypi.org/project/mcpshelf/"
        ],
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "USD"
        }
      },
      {
        "@type": "SoftwareApplication",
        "name": "Poly",
        "operatingSystem": "Linux, macOS, Windows",
        "applicationCategory": "DeveloperApplication",
        "softwareVersion": "0.7.0",
        "description": "Universal polyglot CLI package and dependency orchestrator across 60 ecosystems (Languages, Containers/OCI, Terraform/OpenTofu, Nix, Bazel BCR, Guix, Editors, MCP, Game Engines & OS Package Managers).",
        "url": "https://poly.ritualdev.in/",
        "codeRepository": "https://github.com/RitualDev-Lab/poly",
        "sameAs": [
          "https://github.com/RitualDev-Lab/poly",
          "https://www.npmjs.com/package/@ritualdev-lab/poly"
        ],
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "USD"
        }
      },
      {
        "@type": "SoftwareApplication",
        "name": "PromptShield",
        "operatingSystem": "Chrome, Edge, Brave (Manifest V3), CLI",
        "applicationCategory": "SecurityApplication",
        "description": "In-browser AI Data Loss Prevention (DLP) extension stopping secrets and PII before they enter LLM web chats.",
        "url": "https://ritualdev.in/promptshield/",
        "codeRepository": "https://github.com/RitualDev-Lab/PromptShield",
        "sameAs": [
          "https://github.com/RitualDev-Lab/PromptShield",
          "https://github.com/marketplace/actions/promptshield-ai-dlp-secret-firewall-gate"
        ],
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "USD"
        }
      },
      {
        "@type": "SoftwareApplication",
        "name": "FinePrintAI",
        "operatingSystem": "Web, Node.js, Python, Chrome MV3",
        "applicationCategory": "BusinessApplication",
        "description": "Local-first contract, lease, and NDA risk scanner evaluating 60+ legal risk rules with interactive redlines.",
        "url": "https://ritualdev.in/fineprint/",
        "codeRepository": "https://github.com/RitualDev-Lab/FinePrintAI",
        "sameAs": [
          "https://github.com/RitualDev-Lab/FinePrintAI",
          "https://www.npmjs.com/package/@ritualdev-lab/fineprint"
        ],
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "USD"
        }
      },
      {
        "@type": "SoftwareApplication",
        "name": "MCPBuilderKit",
        "operatingSystem": "Cross-platform (Node.js)",
        "applicationCategory": "DeveloperApplication",
        "description": "OpenAPI-to-MCP compiler generating typed Model Context Protocol servers, CLI wrappers, and test suites.",
        "url": "https://ritualdev.in/mcp-builder/",
        "codeRepository": "https://github.com/RitualDev-Lab/mcp-builder-kit",
        "sameAs": [
          "https://github.com/RitualDev-Lab/mcp-builder-kit",
          "https://www.npmjs.com/package/@ritualdev-lab/mcp-builder-kit"
        ],
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "USD"
        }
      }
    ]
  };

  return (
    <html lang="en" className="dark">
      <head>
        <link rel="icon" type="image/svg+xml" href="https://ritualdev.in/favicon.svg" />
        <link rel="icon" type="image/png" sizes="48x48" href="https://ritualdev.in/favicon-48x48.png" />
        <link rel="icon" type="image/png" sizes="96x96" href="https://ritualdev.in/favicon-96x96.png" />
        <link rel="icon" type="image/png" sizes="192x192" href="https://ritualdev.in/favicon-192x192.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="https://ritualdev.in/apple-touch-icon.png" />
        <link rel="shortcut icon" href="https://ritualdev.in/favicon.ico" />
        <link rel="alternate" type="text/plain" href="https://ritualdev.in/llms.txt" title="LLM Documentation" />
        <link rel="alternate" type="text/plain" href="https://ritualdev.in/llms-full.txt" title="Full LLM System Documentation" />
        <link rel="alternate" type="text/plain" href="https://ritualdev.in/llms-small.txt" title="Compact LLM Documentation" />
        <link rel="alternate" type="text/plain" href="https://ritualdev.in/.well-known/llms.txt" title="RFC LLM Documentation" />
        <link rel="ard" type="application/json" href="https://ritualdev.in/.well-known/ard.json" title="Agentic Resource Discovery" />
        <link rel="alternate" type="application/rss+xml" href="https://ritualdev.in/feed.xml" title="DevShelf RSS Feed" />
        <link rel="alternate" type="application/atom+xml" href="https://ritualdev.in/atom.xml" title="DevShelf Atom Feed" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-screen flex flex-col bg-background text-slate-100 antialiased selection:bg-brand-green/30 selection:text-brand-neon">
        <Navbar />
        <main className="flex-1">
          {children}
        </main>
        <Footer />
        <BackToTop />
      </body>
    </html>
  );
}
