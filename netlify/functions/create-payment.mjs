import crypto from "node:crypto";

const PRODUCTS = {
  "Afro Groove 01": {
    amount: "100.00"
  }
};

export default async (request) => {

  if (request.method !== "POST") {
    return Response.json(
      { error: "Method not allowed" },
      { status: 405 }
    );
  }

  const apiKey = process.env.ZAFEW_API_KEY;

  if (!apiKey) {
    return Response.json(
      { error: "ZAFEW API key is missing" },
      { status: 500 }
    );
  }

  let body;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid request" },
      { status: 400 }
    );
  }

  const {
    beat,
    payment_method,
    customer_name
  } = body;

  const product = PRODUCTS[beat];

  if (!product) {
    return Response.json(
      { error: "Invalid product" },
      { status: 400 }
    );
  }

  if (!["moncash", "natcash"].includes(payment_method)) {
    return Response.json(
      { error: "Invalid payment method" },
      { status: 400 }
    );
  }

  if (
    typeof customer_name !== "string" ||
    !customer_name.trim()
  ) {
    return Response.json(
      { error: "Customer name is required" },
      { status: 400 }
    );
  }

  const referenceId = "FB-" + crypto.randomUUID();

  try {

    const response = await fetch(
      "https://zafew.com/v1/pay-create",
      {
        method: "POST",

        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "Accept": "application/json",
          "Idempotency-Key": referenceId
        },

        body: JSON.stringify({
          amount: product.amount,
          referenceId,
          paymentMethod: payment_method,
          returnUrl: "https://flankybeat.netlify.app/",
          cancelUrl: "https://flankybeat.netlify.app/"
        })
      }
    );

    const raw = await response.text();

    let payment;

    try {
      payment = JSON.parse(raw);
    } catch {
      return Response.json(
        { error: "Invalid response from ZAFEW" },
        { status: 502 }
      );
    }

    if (!response.ok || !payment.payment_url) {
      console.error(
        "ZAFEW error:",
        response.status,
        payment.error || "Payment creation failed"
      );

      return Response.json(
        {
          error: payment.error || "Payment creation failed"
        },
        { status: 502 }
      );
    }

    return Response.json({
  success: true,
  payment_url: new URL(
    payment.payment_url,
    "https://zafew.com"
  ).href,
  transaction_id: payment.transaction_id,
  reference: referenceId
});

  } catch (error) {

    console.error("Payment error:", error.message);

    return Response.json(
      { error: "Unable to contact ZAFEW" },
      { status: 502 }
    );
  }
};
