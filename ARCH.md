# ARCH.md — Goods Shop Architecture

Technical reference complementing `CLAUDE.md`.

---

## 1. Topology

```
┌──────────────────────────┐         ┌────────────────────────────────────┐
│  Browser                 │         │  Supabase project goods-shop       │
│  (GitHub Pages static)   │         │  (qudhwnhthcldenbvtmlq, Seoul)     │
│                          │         │                                    │
│  index/login/signup/     │ ──auth──►  Auth (email+pw, autoconfirm)      │
│  orders/admin/success/   │ ──REST──►  PostgREST → public.products       │
│  fail .html + JS modules │ ──REST──►  PostgREST → public.orders (+RLS)  │
│                          │ ──fetch─►  Edge Function /confirm-payment ───┐
└─────┬────────────────────┘         └────────────────────────────────────┘
      │                                                                   │
      │ requestPayment()                                                  │ Basic auth
      ▼                                                                   ▼
┌──────────────────────────┐                              ┌─────────────────────────────┐
│ Toss Payments (test)     │ ───redirect successUrl────►  │ Toss confirm API            │
│ (browser widget)         │                              │ /v1/payments/confirm        │
└──────────────────────────┘                              └─────────────────────────────┘
```

---

## 2. Database schema

### `products`
| column      | type        | notes                                  |
|-------------|-------------|----------------------------------------|
| id          | uuid PK     | `gen_random_uuid()`                    |
| name        | text        |                                        |
| price       | int         | KRW, `>= 0`                            |
| description | text        |                                        |
| stock       | int         | not enforced at checkout (demo only)   |
| emoji       | text        | rendered as the product "image"        |
| bg_color    | text        | thumbnail background                   |
| created_at  | timestamptz |                                        |

### `orders`
| column           | type        | notes                                                |
|------------------|-------------|------------------------------------------------------|
| id               | uuid PK     |                                                      |
| user_id          | uuid FK     | → `auth.users(id) on delete cascade`                 |
| user_email       | text        | denormalized so admin view doesn't need joins        |
| product_id       | uuid FK     | → `public.products(id)`                              |
| product_name     | text        | denormalized snapshot at order time                  |
| amount           | int         | KRW snapshot of price at order time                  |
| toss_order_id    | text UNIQUE | the orderId we generate and send to Toss             |
| toss_payment_key | text NULL   | filled in by Edge Function on confirm                |
| status           | text        | `pending` \| `paid` \| `failed` \| `cancelled`        |
| created_at       | timestamptz |                                                      |
| paid_at          | timestamptz | filled in by Edge Function on confirm                |

Indexes: `orders_user_id_idx`, `orders_status_idx`.

---

## 3. RLS policies

`products`:
- `SELECT` allowed for `anon, authenticated` — products page works for logged-out visitors too.

`orders`:
- `SELECT` for `authenticated`: `auth.uid() = user_id OR auth.jwt() ->> 'email' = 'admin@admin.com'`
- `INSERT` for `authenticated`: `auth.uid() = user_id`
- No client-side `UPDATE` — the Edge Function uses the `service_role` key, which bypasses RLS.

---

## 4. Payment sequence

```
┌──────┐       ┌──────────┐         ┌────┐        ┌─────────────┐    ┌────────────┐
│ User │       │ Browser  │         │Toss│        │ orders table│    │ Edge Func  │
└──┬───┘       └────┬─────┘         └─┬──┘        └──────┬──────┘    └─────┬──────┘
   │ click 구매     │                  │                  │                 │
   │───────────────►│                  │                  │                 │
   │                │ INSERT pending   │                  │                 │
   │                │─────────────────────────────────────►                 │
   │                │ requestPayment(orderId, amount)                       │
   │                │─────────────────►│                  │                 │
   │                │                  │ ── (widget UX) ──►                 │
   │                │                  │                  │                 │
   │                │                  │ redirect successUrl?paymentKey,…   │
   │                │◄──────────────────                  │                 │
   │                │ POST /confirm-payment {paymentKey, orderId, amount}   │
   │                │──────────────────────────────────────────────────────►│
   │                │                  │                  │ check pending   │
   │                │                  │                  │◄────────────────│
   │                │                  │ POST Toss /confirm (Basic auth)    │
   │                │                  │◄───────────────────────────────────│
   │                │                  │ 200 OK           │                 │
   │                │                  │───────────────────────────────────►│
   │                │                  │                  │ UPDATE → paid   │
   │                │                  │                  │◄────────────────│
   │                │ 200 OK                                                │
   │                │◄──────────────────────────────────────────────────────│
   │                │ "결제 완료"                                            │
   │◄───────────────│                                                       │
```

---

## 5. Edge Function contract

`POST /functions/v1/confirm-payment`

Request:
```json
{ "paymentKey": "...", "orderId": "order_...", "amount": 15000 }
```

Behaviour:
1. Look up `orders` row by `toss_order_id = orderId`.
2. Reject if not found (`404`), if `amount` mismatches (`400`), or if already `paid` (returns `200 {alreadyPaid: true}`).
3. Call Toss `POST /v1/payments/confirm` with `Basic ${base64(secretKey + ':')}`.
4. On Toss success: `UPDATE orders SET status='paid', toss_payment_key=…, paid_at=now() WHERE toss_order_id = …`.
5. On Toss failure: `UPDATE orders SET status='failed' …` and forward Toss's status code + body.

Required env: `TOSS_SECRET_KEY`, `SUPABASE_URL` (auto), `SUPABASE_SERVICE_ROLE_KEY` (auto).
CORS: `*` allowed (GitHub Pages origin).

---

## 6. Frontend module map

```
js/supabase-client.js   ── single Supabase client + URL/anon-key/Toss-client-key constants
js/auth.js              ── signUp / signIn / signOut / getUser / requireAuth / isAdmin
js/nav.js               ── renders the top nav based on session + admin status
js/products.js          ── loadProducts() + renderProducts() with buy buttons
js/checkout.js          ── startCheckout(): inserts pending order, then Toss requestPayment
```

`success.html` is the only page that calls the Edge Function directly — every other page talks only to PostgREST + Auth.

---

## 7. Known limitations (deliberate, demo scope)

- **No stock decrement.** `products.stock` is informational only; orders don't reduce it.
- **No cart.** One product → one order, no quantity field.
- **Pending rows accumulate** if users abandon the Toss widget. Add a sweeper cron if this becomes noisy.
- **Hardcoded admin email.** Replace with a roles table for production.
- **Test-mode Toss keys are public.** Real merchant keys must replace them, and `TOSS_SECRET_KEY` must be rotated.
