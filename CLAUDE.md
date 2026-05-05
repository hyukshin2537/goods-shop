# CLAUDE.md

This file provides guidance to Claude Code when working with this repository.

## Project

**Goods Shop** — a tiny Korean-language goods-selling site built as a learning project.
Static frontend (HTML/CSS/JS) hosted on **GitHub Pages**, with **Supabase** for auth + database + serverless functions, and **Toss Payments (test mode)** for checkout.

Live URL: `https://hyukshin2537.github.io/goods-shop/`

## Pages

| File           | Purpose                                                                  |
|----------------|--------------------------------------------------------------------------|
| `index.html`   | Product list with "구매" (buy) buttons                                   |
| `signup.html`  | Email/password sign up (no email confirmation — autoconfirm enabled)     |
| `login.html`   | Email/password login                                                     |
| `orders.html`  | Logged-in user's own purchase history                                    |
| `admin.html`   | Admin-only view of every order across all users                          |
| `success.html` | Toss `successUrl` callback — calls `confirm-payment` Edge Function       |
| `fail.html`    | Toss `failUrl` callback                                                  |

## Stack

- **Frontend:** plain HTML + CSS + ES module JS. No bundler, no framework. Supabase JS SDK loaded from `cdn.jsdelivr.net`. Toss SDK loaded from `js.tosspayments.com/v2/standard`.
- **Auth + DB:** Supabase project `goods-shop` (ref `qudhwnhthcldenbvtmlq`, region `ap-northeast-2`).
- **Server logic:** one Supabase Edge Function `confirm-payment` (Deno) — required because Toss payment confirmation needs the secret key, which can never live in the browser.
- **Payments:** Toss Payments **test mode**, using Toss's public docs test keys.

## Admin

- Account: **`admin@admin.com`** / **`superadmin`** (created in Supabase Auth at setup).
- Authorization is enforced **two places**:
  1. `auth.js` `isAdmin()` checks the user's email — used to show/hide the admin nav link and gate `admin.html`.
  2. The `orders` RLS policy allows full SELECT only when `auth.jwt() ->> 'email' = 'admin@admin.com'`. Even if a non-admin reaches `admin.html` directly, they cannot read other users' orders.

This is intentionally a simple hardcoded-email check suitable for a small learning project. For production, switch to a `roles` table or `is_admin` column.

## Running locally

Open files via a static server (file:// won't work because of ES module CORS):
```
python -m http.server 8080
# then visit http://localhost:8080/
```
The `successUrl` / `failUrl` Toss redirects to are derived from `location.origin + path`, so local testing redirects back to your local server.

## Deploying

- **Frontend:** push to the `main` branch of GitHub repo `hyukshin2537/goods-shop`. GitHub Pages serves from branch root.
- **Edge Function:** `supabase functions deploy confirm-payment --project-ref qudhwnhthcldenbvtmlq`
- **Secrets:** `supabase secrets set TOSS_SECRET_KEY=... --project-ref qudhwnhthcldenbvtmlq`

## Key files / non-obvious behaviour

- **`js/supabase-client.js`** holds the Supabase URL + anon key as constants. The anon key is **safe to expose** publicly — RLS protects the data. Never paste the `service_role` key here.
- **Toss client key vs secret key:** the client key (`test_ck_docs_...`) is in `supabase-client.js` and used by the browser SDK. The secret key (`test_sk_docs_...`) lives **only** in the Edge Function's `TOSS_SECRET_KEY` env var.
- **Order creation flow** is two-step: browser inserts a `pending` order row first, then opens Toss. The Edge Function later flips the row to `paid`. This means **abandoned/failed orders leave `pending` rows** in the DB — they're useful for debugging but if they accumulate you can sweep them with a cron/cleanup script.
- **Email confirmation is disabled** project-wide (`mailer_autoconfirm = true`). Signup → immediate login.
- The seed includes 4 mock products. Re-running the migration is safe because of `on conflict do nothing`.

See `ARCH.md` for the database schema, RLS policies, and payment-flow sequence diagram.
