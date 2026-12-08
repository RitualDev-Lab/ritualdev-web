"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, ShieldCheck, Mail, ArrowRight, Cloud, KeyRound } from "lucide-react";
import { TEAM_PRODUCT_CONFIG } from "@/lib/checkout-urls.js";

function PricingSuccessContent() {
  const searchParams = useSearchParams();
  const paymentId = searchParams.get("payment_id") || searchParams.get("id") || "PENDING_WEBHOOK";
  const product = (searchParams.get("product") || "team_relay_29").toLowerCase();

  const isPrivateKit =
    product.includes("private") ||
    product.includes("compliance") ||
    product.includes("promptshield") ||
    product.includes("mockforge") ||
    product.includes("fineprint");
  const isMcpPack = product.includes("mcp_pack");
  const matchedCfg = TEAM_PRODUCT_CONFIG[product];
  const isTeamHub = product.includes("hub") || product.includes("99");

  const title =
    matchedCfg?.label ||
    (isPrivateKit
      ? "Private Enterprise Compliance & Deployment Kit"
      : isTeamHub
        ? "Hosted Team Hub + Shared Redis Cache"
        : "Hosted Team Relay Starter");

  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-10">
      <div className="flex items-center gap-2 text-xs font-mono text-slate-400 border-b border-slate-800/80 pb-4">
        <Link href="/" className="hover:text-brand-green transition-colors">Home</Link>
        <span>/</span>
        <Link href="/pricing/" className="hover:text-brand-green transition-colors">Pricing</Link>
        <span>/</span>
        <span className="text-brand-neon font-bold">Provisioning Status</span>
      </div>

      <div className="text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <span className="text-xs font-mono font-bold px-3.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-slate-300">
            Checkout Completed • Ref #{paymentId}
          </span>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            Thank You! Provisioning Queued
          </h1>
          <p className="text-slate-300 text-sm sm:text-base font-mono">
            Plan: <strong className="text-white">{title}</strong>
          </p>
        </div>
      </div>

      <div className="glass-panel rounded-3xl p-7 border border-slate-800 space-y-5 text-xs font-mono">
        <div className="flex items-center gap-2 text-white font-bold text-sm">
          {isPrivateKit ? (
            <KeyRound className="w-4 h-4 text-purple-400" />
          ) : (
            <Cloud className="w-4 h-4 text-brand-cyan" />
          )}
          <span>What Happens Next (Direct Pay — No Account Login Required)</span>
        </div>

        {isPrivateKit ? (
          <ul className="space-y-2.5 text-slate-300 leading-relaxed">
            <li>1. <strong>Zero account required:</strong> Dodo Payments emails your official GST/VAT invoice &amp; payment receipt directly to your checkout email.</li>
            <li>2. Our signed webhook (<code className="text-brand-cyan">/api/webhooks/dodo</code>) automatically mints your offline-verifiable Ed25519 License JWT and invites your GitHub username (if provided at checkout) to the private repository.</li>
            <li>3. Did not add your GitHub username or need a re-send? Forward your Dodo receipt ID (<code className="text-white">{paymentId}</code>) to <a href="mailto:hello@ritualdev.in" className="text-brand-neon underline">hello@ritualdev.in</a> and we will provision within 2 hours.</li>
          </ul>
        ) : isMcpPack ? (
          <ul className="space-y-2.5 text-slate-300 leading-relaxed">
            <li>1. <strong>Zero account required:</strong> Dodo Payments verifies your payment and sends your official PDF GST/VAT receipt.</li>
            <li>2. Your signed download archive and repository access for the selected MCP Connector Pack are dispatched straight to your checkout email.</li>
            <li>3. Need custom API endpoints wrapped too? Forward your receipt to <a href="mailto:hello@ritualdev.in" className="text-brand-neon underline">hello@ritualdev.in</a> or visit <Link href="/mcp-builder/" className="text-brand-cyan underline">/mcp-builder</Link>.</li>
          </ul>
        ) : (
          <ul className="space-y-2.5 text-slate-300 leading-relaxed">
            <li>1. <strong>Zero account required:</strong> You do not need a RitualDev password or web portal login. Dodo Payments handles your billing, tax receipt, and cancellation link by email.</li>
            <li>2. Our signed webhook (<code className="text-brand-cyan">/api/webhooks/dodo</code>) mints an offline-verifiable Ed25519 License JWT (<code className="text-emerald-300">/api/v1/license/verify</code>) and queues provisioning for your tenant relay URL, Slack/Teams webhook, or Redis cache credentials to your checkout email.</li>
            <li>3. Meanwhile, activate a workstation anytime at <Link href="/device" className="text-brand-cyan underline">/device</Link>, use the free open-source CLIs without keys (<code className="text-brand-neon">npx @ritualdev-lab/agentshield init-claude</code> or <code className="text-brand-neon">npx @ritualdev-lab/ctxguard init</code>), or email receipt <code className="text-white">{paymentId}</code> to <a href="mailto:hello@ritualdev.in" className="text-brand-neon underline">hello@ritualdev.in</a>.</li>
          </ul>
        )}
      </div>

      <div className="p-6 rounded-3xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-slate-400">
        <div className="flex items-center gap-2">
          <Mail className="w-4 h-4 text-brand-green shrink-0" />
          <span>Need priority Slack setup? Email <a href="mailto:hello@ritualdev.in" className="text-white underline font-bold">hello@ritualdev.in</a></span>
        </div>
        <Link href="/pricing/" className="inline-flex items-center gap-1.5 text-brand-cyan hover:text-white font-bold">
          <ShieldCheck className="w-4 h-4" />
          <span>View All Plans &amp; Products</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}

export default function PricingSuccessPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center font-mono text-slate-500">Loading provisioning status...</div>}>
      <PricingSuccessContent />
    </Suspense>
  );
}
