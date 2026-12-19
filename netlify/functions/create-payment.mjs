import crypto from "node:crypto";

const PRODUCTS = {
  "Afro Groove 01": {
    amount: 100,
    currency: "HTG"
  }
};

export default async (request) => {
  if (request.method !== "POST") {
    return Response.json(
      { error: "Method not allowed" },
      { status: 405 }
    );
  }

  const apiKey = process.env.TRANZAK_API_KEY;

  if (!apiKey) {
    return Response.json(
      { error: "Payment service is not configured" },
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
    customer_name,
    customer_phone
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
    !customer_name.trim() ||
    customer_name.length > 100
  ) {
    return Response.json(
      { error: "Customer name is required" },
      { status: 400 }
    );
  }

  const reference = "FB-" + crypto.randomUUID();

  try {
    const response = await fetch(
      "https://api.tranzak.co/api/gateway/v1/payments",
      {
        method: "POST",
        headers: {
          "X-Api-Key": apiKey,
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          amount: product.amount,
          currency: product.currency,
          payment_method,
          customer_name: customer_name.trim(),
          customer_phone:
            typeof customer_phone === "string"
              ? customer_phone.trim()
              : undefined,
          reference,
          description: "FLANKY BEAT - " + beat,
          metadata: {
            product: beat,
            order_reference: reference
          }
        })
      }
    );

    const payment = await response.json();

    if (!response.ok || !payment.payment_url) {
      return Response.json(
        {
          error: payment.message || "Payment creation failed"
        },
        { status: response.status || 502 }
      );
    }

    return Response.json({
      success: true,
      payment_url: payment.payment_url,
      transaction_id: payment.transaction_id,
      reference
    });

  } catch {
    return Response.json(
      { error: "Unable to contact Tranzak" },
      { status: 502 }
    );
  }
};
