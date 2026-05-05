// Edge Function: confirm-payment
//
// Receives { paymentKey, orderId, amount } from the browser after Toss redirects
// to success.html, calls Toss "confirm" API server-side using the secret key,
// then updates the matching `orders` row to status='paid'.
//
// Secrets required:
//   TOSS_SECRET_KEY      e.g. test_sk_docs_OaPz8L5KdmQXkzRz3y47BMw6
//   SUPABASE_URL         (auto-injected)
//   SUPABASE_SERVICE_ROLE_KEY (auto-injected)

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST")    return json(405, { error: "Method not allowed" });

  let body: { paymentKey?: string; orderId?: string; amount?: number };
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Invalid JSON" });
  }
  const { paymentKey, orderId, amount } = body;
  if (!paymentKey || !orderId || typeof amount !== "number") {
    return json(400, { error: "paymentKey, orderId, amount are required" });
  }

  const tossSecret = Deno.env.get("TOSS_SECRET_KEY");
  if (!tossSecret) return json(500, { error: "TOSS_SECRET_KEY not configured" });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // Defense in depth: verify the orderId+amount match what we recorded as pending
  const { data: order, error: fetchErr } = await supabase
    .from("orders")
    .select("id, amount, status")
    .eq("toss_order_id", orderId)
    .single();
  if (fetchErr || !order) return json(404, { error: "Order not found" });
  if (order.amount !== amount) return json(400, { error: "Amount mismatch" });
  if (order.status === "paid") return json(200, { ok: true, alreadyPaid: true });

  // Call Toss confirm API
  const basicAuth = btoa(`${tossSecret}:`);
  const tossResp = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ paymentKey, orderId, amount }),
  });
  const tossBody = await tossResp.json();

  if (!tossResp.ok) {
    await supabase
      .from("orders")
      .update({ status: "failed" })
      .eq("toss_order_id", orderId);
    return json(tossResp.status, { error: "Toss confirm failed", toss: tossBody });
  }

  await supabase
    .from("orders")
    .update({
      status: "paid",
      toss_payment_key: paymentKey,
      paid_at: new Date().toISOString(),
    })
    .eq("toss_order_id", orderId);

  return json(200, { ok: true, toss: tossBody });
});
