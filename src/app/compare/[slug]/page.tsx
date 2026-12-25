import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Shield, Terminal, Server } from "lucide-react";
import { SECURITY_COMPARISONS, getSecurityComparison } from "@/lib/security-comparisons";

export function generateStaticParams() {
  return SECURITY_COMPARISONS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = getSecurityComparison(slug);
  if (!item) {
    return { title: "Comparison Not Found | RitualDev" };
  }
  return {
    title: `${item.title} | RitualDev Comparison`,
    description: item.metaDescription,
    alternates: {
      canonical: `https://ritualdev.in/compare/${item.slug}/`,
    },
    openGraph: {
      title: item.title,
      description: item.metaDescription,
      url: `https://ritualdev.in/compare/${item.slug}/`,
      siteName: "RitualDev",
      type: "website",
    },
  };
}

export default async function SecurityComparisonDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = getSecurityComparison(slug);
  if (!item) notFound();

  const others = SECURITY_COMPARISONS.filter((c) => c.slug !== item.slug);

  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-12">
      <div className="flex items-center gap-2 text-xs font-mono text-slate-400 border-b border-slate-800 pb-4">
        <Link href="/compare/" className="inline-flex items-center gap-1.5 hover:text-brand-neon transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>All Comparisons</span>
        </Link>
        <span>/</span>
        <span className="text-slate-200">{item.title}</span>
      </div>

      {/* Header */}
      <section className="space-y-4 max-w-4xl">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-green/10 border border-brand-green/30 text-brand-neon text-xs font-mono">
          <Shield className="w-3.5 h-3.5" />
          <span>1-ON-1 TECHNICAL COMPARISON</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
          {item.title}
        </h1>
        <p className="text-sm font-mono text-brand-cyan">{item.tagline}</p>
        <p className="text-base sm:text-lg text-slate-300 leading-relaxed">{item.summary}</p>
      </section>

      {/* Reproducible Command */}
      <section className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-2">
        <div className="text-xs font-mono text-brand-neon uppercase tracking-wider flex items-center gap-1.5">
          <Terminal className="w-3.5 h-3.5" />
          <span>Try the Difference Locally in 10 Seconds</span>
        </div>
        <pre className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs sm:text-sm font-mono text-slate-200 overflow-x-auto">
          $ {item.commandSnippet}
        </pre>
      </section>

      {/* 1v1 Matrix */}
      <section className="glass-panel rounded-3xl border border-slate-700/80 overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/70 text-xs font-mono uppercase tracking-wider text-slate-400">
                <th className="py-4 px-5">Evaluation Criteria</th>
                <th className="py-4 px-5 text-brand-neon bg-brand-green/5 border-x border-brand-green/20">
                  {item.ritualProduct} (RitualDev)
                </th>
                <th className="py-4 px-5 text-slate-200">{item.competitorName}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-sm">
              {item.rows.map((row) => (
                <tr key={row.aspect} className="hover:bg-slate-900/40 transition-colors">
                  <td className="py-4 px-5 font-semibold text-white">{row.aspect}</td>
                  <td className="py-4 px-5 bg-brand-green/5 border-x border-brand-green/15 text-emerald-200">
                    {row.ritualdev}
                  </td>
                  <td className="py-4 px-5 text-slate-300">{row.competitor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Decision Guidance */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-panel rounded-2xl p-6 border border-emerald-500/30 space-y-3">
          <h2 className="text-lg font-bold text-white">Why Engineering Teams Choose {item.ritualProduct}</h2>
          <ul className="space-y-2.5 text-sm text-slate-300">
            {item.whySwitch.map((pt) => (
              <li key={pt} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-brand-neon shrink-0 mt-0.5" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="glass-panel rounded-2xl p-6 border border-slate-800 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-white">When {item.competitorName} Still Fits</h2>
            <p className="text-sm text-slate-300 leading-relaxed">{item.whenCompetitorFits}</p>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/playground/"
              className="px-4 py-2.5 rounded-xl bg-brand-neon text-slate-950 font-mono text-xs font-bold hover:opacity-95 transition-opacity inline-flex items-center gap-1.5"
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Open Playground</span>
            </Link>
            <Link
              href="/enterprise/pilot/"
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-brand-cyan font-mono text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Server className="w-3.5 h-3.5" />
              <span>Book Fleet Pilot</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Other Comparisons */}
      <section className="space-y-4 border-t border-slate-800 pt-8">
        <h3 className="text-lg font-bold text-white">More 1-on-1 Security Comparisons</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {others.map((other) => (
            <Link
              key={other.slug}
              href={`/compare/${other.slug}/`}
              className="glass-panel rounded-2xl p-4 border border-slate-800 hover:border-brand-cyan/50 transition-colors flex flex-col justify-between gap-2"
            >
              <div>
                <div className="text-sm font-bold text-white">{other.shortLabel}</div>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2">{other.tagline}</p>
              </div>
              <span className="text-xs font-mono text-brand-neon inline-flex items-center gap-1">
                <span>Read comparison</span>
                <ArrowRight className="w-3 h-3" />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
