import crypto from "node:crypto";

/**
 * Tranzak signed webhook receiver.
 * This endpoint verifies and acknowledges notifications only.
 * It does NOT fulfil orders or release beat downloads yet.
 */
export default async (request) => {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const secret = process.env.TRANZAK_WEBHOOK_SECRET;
  if (!secret) {
    return new Response("Webhook is not configured", { status: 500 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-tranzak-signature") || "";
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");

  const a = Buffer.from(signature, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return new Response("Invalid signature", { status: 403 });
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  const allowed = ["payment.success", "payment.failed", "payment.refunded"];
  if (!allowed.includes(event.event)) {
    return new Response("Event ignored", { status: 200 });
  }

  console.info("Verified Tranzak webhook received:", event.event);
  return new Response("Webhook received", { status: 200 });
};
