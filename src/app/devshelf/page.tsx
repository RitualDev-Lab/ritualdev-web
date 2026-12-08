"use client";

import { useEffect } from "react";
import { Layers, ArrowRight } from "lucide-react";

export default function DevShelfRedirectPage() {
  useEffect(() => {
    const query = typeof window !== "undefined" ? window.location.search : "";
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    window.location.replace(`https://devshelf.ritualdev.in/${query}${hash}`);
  }, []);

  return (
    <div className="min-h-screen bg-[#070A10] text-slate-100 flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 mb-4 animate-pulse">
        <Layers className="w-8 h-8" />
      </div>
      <h1 className="text-2xl sm:text-3xl font-extrabold mb-2 text-white">
        Redirecting to DevShelf (devshelf.ritualdev.in)...
      </h1>
      <p className="text-slate-400 mb-6 max-w-md text-sm">
        The Zero-Paywall Directory of 650+ Open-Source Developer Tools, Free APIs, and MCP Servers has moved to its dedicated subdomain.
      </p>
      <a
        href="https://devshelf.ritualdev.in/"
        className="px-6 py-3 rounded-xl bg-gradient-to-r from-brand-green to-emerald-500 text-slate-950 font-bold text-sm hover:opacity-95 transition inline-flex items-center gap-2"
      >
        <span>Open devshelf.ritualdev.in</span>
        <ArrowRight className="w-4 h-4" />
      </a>
    </div>
  );
}
