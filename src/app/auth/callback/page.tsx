"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { getSupabaseClient, sanitizeNextPath, trackTelemetryBeacon } from "@/lib/supabase-browser";

function AuthCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState("");
  const [statusText, setStatusText] = useState("Completing sign-in via Supabase Auth…");

  useEffect(() => {
    let active = true;

    async function completeAuth() {
      const supabase = await getSupabaseClient();
      if (!supabase) {
        if (active) setError("Supabase Auth is not configured on this environment.");
        return;
      }

      const storedNext = (() => {
        try {
          return window.localStorage.getItem("ritualdev_auth_next") || "";
        } catch {
          return "";
        }
      })();
      const nextTarget = sanitizeNextPath(searchParams.get("next") || storedNext, "/portal/");
      const authError = searchParams.get("error_description") || searchParams.get("error");
      if (authError) {
        if (active) setError(authError);
        return;
      }

      const code = searchParams.get("code");
      if (code) {
        const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeErr) {
          if (active) setError(exchangeErr.message);
          return;
        }
      }

      const { data } = await supabase.auth.getSession();
      if (!data?.session) {
        if (active) setError("No active session was returned. Please try signing in again.");
        return;
      }

      try {
        window.localStorage.removeItem("ritualdev_auth_next");
      } catch {
        // ignore
      }

      trackTelemetryBeacon("auth.signed_in", {
        email: data.session.user?.email || "",
        summary: `User signed in via ${data.session.user?.app_metadata?.provider || "oauth"}`,
      });

      if (active) {
        setStatusText("Signed in! Redirecting…");
        router.replace(nextTarget);
      }
    }

    completeAuth();
    return () => {
      active = false;
    };
  }, [router, searchParams]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="max-w-md w-full rounded-2xl bg-slate-900/70 border border-slate-800 p-8 text-center space-y-4">
        {error ? (
          <>
            <AlertCircle className="w-10 h-10 text-red-400 mx-auto" />
            <h1 className="text-xl font-bold text-white">Sign-in could not finish</h1>
            <p className="text-sm text-red-300">{error}</p>
            <div className="pt-2 flex justify-center gap-3">
              <Link
                href="/portal/"
                className="px-4 py-2 rounded-lg bg-brand-neon text-slate-950 font-mono text-xs font-bold"
              >
                Back to Portal
              </Link>
              <Link
                href="/ceo/"
                className="px-4 py-2 rounded-lg border border-slate-700 text-slate-200 font-mono text-xs font-bold"
              >
                CEO Console
              </Link>
            </div>
          </>
        ) : (
          <>
            {statusText.startsWith("Signed in") ? (
              <CheckCircle2 className="w-10 h-10 text-brand-neon mx-auto" />
            ) : (
              <Loader2 className="w-10 h-10 text-brand-neon animate-spin mx-auto" />
            )}
            <h1 className="text-xl font-bold text-white">RitualDev Account</h1>
            <p className="text-sm text-slate-400 font-mono">{statusText}</p>
          </>
        )}
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[70vh] flex items-center justify-center px-4">
          <Loader2 className="w-8 h-8 text-brand-neon animate-spin" />
        </div>
      }
    >
      <AuthCallbackInner />
    </Suspense>
  );
}
