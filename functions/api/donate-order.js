import { buildDonateCheckoutUrl } from "../../src/lib/checkout-urls.js";
import {
  corsPreflightResponse,
  dispatchOrderWebhook,
  jsonResponse,
  methodNotAllowedResponse,
} from "../../src/lib/cf-webhook.js";

export async function onRequestOptions() {
  return corsPreflightResponse();
}

export async function onRequestGet() {
  return methodNotAllowedResponse();
}

export async function onRequestPost(context) {
  try {
    const body = await context.request.json();
    const numericAmount = Number(body?.amount);
    const currency = String(body?.currency || "USD").toUpperCase() === "INR" ? "INR" : "USD";
    const donorName = String(body?.donorName || "").trim().slice(0, 80) || "Anonymous Backer";
    const donorEmail = String(body?.donorEmail || "").trim().toLowerCase().slice(0, 120);
    const donorMessage = String(body?.donorMessage || "").trim().slice(0, 280);
    const showOnWall = body?.showOnWall !== false;
    const donationId =
      String(body?.donationId || "")
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, "")
        .slice(0, 64) || `DON-${Date.now()}`;

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return jsonResponse({ error: "A positive donation amount is required." }, 400);
    }

    const checkoutUrl = buildDonateCheckoutUrl({
      amount: numericAmount,
      currency,
      donorName,
      donorEmail,
      donorMessage,
      donationId,
      showOnWall,
      inrPerUsd: body?.inrPerUsd,
    });

    if (context.env?.LICENSES_KV && donorMessage) {
      try {
        await context.env.LICENSES_KV.put(
          `donate_pending:${donationId}`,
          JSON.stringify({
            donationId,
            donorName,
            amount: numericAmount,
            currency,
            message: donorMessage,
            showOnWall,
            createdAt: new Date().toISOString(),
          }),
          { expirationTtl: 60 * 60 * 24 * 7 }
        );
      } catch (kvErr) {
        console.warn("KV pending donation message write warning:", kvErr);
      }
    }

    const summary = [
      `❤️ **New Donation Checkout Started [${donationId}]**`,
      `• **Amount:** ${currency === "INR" ? `₹${numericAmount}` : `$${numericAmount}`}`,
      `• **Donor:** ${donorName}${donorEmail ? ` (${donorEmail})` : ""}`,
      donorMessage ? `• **Message:** "${donorMessage}"` : "",
      `• **Wall Opt-in:** ${showOnWall ? "Yes" : "Private"}`,
    ]
      .filter(Boolean)
      .join("\n");

    await dispatchOrderWebhook(context.env, summary);

    return jsonResponse({
      success: true,
      donationId,
      checkoutUrl,
    });
  } catch (err) {
    console.error("CF Pages Donate Order Error:", err);
    return jsonResponse({ error: "Failed to record donation note." }, 500);
  }
}
