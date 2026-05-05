import { supabase, TOSS_CLIENT_KEY } from './supabase-client.js';

// Toss Payments SDK is loaded via <script src="https://js.tosspayments.com/v2/standard"></script>

function makeOrderId() {
  // Toss requires orderId 6-64 chars, alphanumeric + - _
  return 'order_' + crypto.randomUUID().replace(/-/g, '');
}

export async function startCheckout(product, user) {
  if (!window.TossPayments) {
    throw new Error('Toss SDK not loaded');
  }
  const orderId = makeOrderId();

  // 1) Insert pending order row first
  const { error: insertErr } = await supabase.from('orders').insert({
    user_id: user.id,
    user_email: user.email,
    product_id: product.id,
    product_name: product.name,
    amount: product.price,
    toss_order_id: orderId,
    status: 'pending',
  });
  if (insertErr) throw insertErr;

  // 2) Open Toss payment widget
  const tossPayments = window.TossPayments(TOSS_CLIENT_KEY);
  const payment = tossPayments.payment({ customerKey: user.id });
  const origin = location.origin + location.pathname.replace(/[^/]+$/, '');
  await payment.requestPayment({
    method: 'CARD',
    amount: { currency: 'KRW', value: product.price },
    orderId,
    orderName: product.name,
    successUrl: origin + 'success.html',
    failUrl:    origin + 'fail.html',
    customerEmail: user.email,
  });
}
