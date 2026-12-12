import { NextResponse } from "next/server";
import { handlePortalLookup } from "../../../../../lib/license-portal.js";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ found: false, error: "Malformed JSON payload" }, { status: 400 });
  }

  const result = await handlePortalLookup({
    env: process.env,
    paymentId: String(body.paymentId || body.payment_id || ""),
    email: String(body.email || ""),
    redeliver: body.redeliver === true,
  });

  return NextResponse.json(result.body, { status: result.status });
}
