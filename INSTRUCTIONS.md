# The Shaik's Perfume — Setup & Operations Guide

Everything needed to fully configure, launch, and maintain the store.

---

## 1. Environment Variables

All variables go in **Vercel → Project → Settings → Environment Variables** for the **Production** environment. Redeploy (without cache) after adding them.

| Variable                        | Required      | Where to get it                                                    |
| ------------------------------- | ------------- | ------------------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`      | ✅            | Supabase → Project Settings → API → Project URL                    |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅            | Supabase → Project Settings → API → anon public key                |
| `SUPABASE_SERVICE_ROLE_KEY`     | ✅            | Supabase → Project Settings → API → service_role key (keep secret) |
| `NEXT_PUBLIC_SITE_URL`          | ✅            | Your production URL e.g. `https://yourdomain.com`                  |
| `STRIPE_SECRET_KEY`             | ✅ (payments) | Stripe Dashboard → Developers → API Keys → Secret key              |
| `STRIPE_WEBHOOK_SECRET`         | ✅ (payments) | Stripe Dashboard → Developers → Webhooks → Signing secret          |
| `BREVO_API_KEY`                 | ✅ (emails)   | Brevo → Settings → API Keys → Generate                             |
| `BREVO_FROM_EMAIL`              | ✅ (emails)   | Your verified sender email in Brevo                                |
| `BREVO_FROM_NAME`               | optional      | Display name, defaults to "The Shaik's Perfume"                    |

---

## 2. Supabase Setup - If you are not using Supabase then you need to manage auth yourself

- I have built all the scaffolding for auth, but you need to set it up with whatever DB setup you use.

### 2.1 Run Migrations

All migrations live in `supabase/migrations/`. Run them in order against your Supabase project:

**Option A — Supabase CLI (recommended):**

```bash
npx supabase db push
```

**Option B — SQL Editor (manual):**
Copy-paste each `.sql` file into Supabase → SQL Editor → Run, in filename order.

Migration order:

1. `20250330120000_initial_schema.sql` — core tables, profiles trigger, RLS
2. `20250330120000_seed_demo_catalog.sql` — seed catalog data (if not imported via CSV)
3. `20260201120000_cart_loyalty_voucher_orders.sql` — cart, loyalty, vouchers
4. `20260201120001_excel_catalog_upsert.sql` — catalog upsert helper
5. `20260202120000_stripe_checkout.sql` — Stripe pending checkouts
6. `20260203120000_shipping_scaffolding.sql` — shipping structure
7. `20260204120000_ugc_video_reviews.sql` — UGC video support
8. `20260205120000_ugc_video_uploads.sql` — UGC upload storage policies
9. `20260408120000_catalog_15ml_and_tier_pricing.sql` — 15ml size + tier pricing
10. `20260408120002_product_image_url.sql` — product image URL column
11. `20260409000000_live_product_stats.sql` — live rating + sold_count triggers

### 2.2 Create Your Admin Account

1. Sign up through the site (`/auth/signup`) or Supabase → Authentication → Users → Add user
2. Run in **Supabase → SQL Editor**:

```sql
INSERT INTO public.profiles (id, email, is_admin)
SELECT id, email, true
FROM auth.users
WHERE email = 'your-admin@email.com'
ON CONFLICT (id) DO UPDATE SET is_admin = true;
```

Admin panel is at `/admin`. Only accounts with `is_admin = true` can access it.

### 2.3 Auth URL Configuration

In **Supabase → Authentication → URL Configuration**:

- **Site URL**: `https://yourdomain.com`
- **Redirect URLs**: `https://yourdomain.com/**`

### 2.4 Email (Supabase Auth Emails)

To send auth emails (verify, reset password) from your brand instead of Supabase:

Supabase → Project Settings → Authentication → SMTP Settings:

| Field              | Value                      |
| ------------------ | -------------------------- |
| Enable custom SMTP | ON                         |
| Sender name        | The Shaik's Perfume        |
| Sender email       | Your verified Brevo sender |
| Host               | `smtp-relay.brevo.com`     |
| Port               | `587`                      |
| Username           | Your Brevo account email   |
| Password           | Your Brevo SMTP key        |

### 2.5 Storage Bucket (UGC Videos)

If using UGC video reviews, create the storage bucket in **Supabase → Storage**:

```sql
INSERT INTO storage.buckets (id, name, public)
VALUES ('ugc-videos', 'ugc-videos', true);
```

The RLS policies for the bucket are included in migration `20260205120000_ugc_video_uploads.sql`.

---

## 3. Stripe Setup

### 3.1 Get API Keys

1. Go to [dashboard.stripe.com](https://dashboard.stripe.com) → **Developers → API Keys**
2. Copy the **Secret key** (`sk_live_...`)
3. Add to Vercel as `STRIPE_SECRET_KEY`

Use `sk_test_...` keys during development/testing.

### 3.2 Set Up Webhook

1. Stripe → **Developers → Webhooks → Add endpoint**
2. **Endpoint URL**: `https://yourdomain.com/api/stripe/webhook`
3. **Event**: `checkout.session.completed` (only this one is needed)
4. Copy the **Signing secret** (`whsec_...`)
5. Add to Vercel as `STRIPE_WEBHOOK_SECRET`

The webhook fulfils orders after Stripe payment is confirmed. Without it, card payments won't create orders.

### 3.3 Test Payments

Use Stripe test mode (`sk_test_...`) with card number `4242 4242 4242 4242`, any future expiry, any CVC.

---

## 4. Brevo (Order Confirmation Emails)

1. Go to [brevo.com](https://brevo.com) → **Settings → API Keys → Generate a new API key**
2. Copy the key → add to Vercel as `BREVO_API_KEY`
3. In Brevo → **Senders & IP → Senders → Add a sender**, verify your from email
4. Add that email to Vercel as `BREVO_FROM_EMAIL`

Order confirmation emails are sent automatically after every successful "Place order". Guest orders (no account) don't get emails.

---

## 5. Importing / Updating the Catalog

The catalog is imported from a CSV. The script lives at `scripts/import-catalog-from-csv.mjs`.

```bash
# Set env vars first (local .env or inline)
NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-catalog-from-csv.mjs path/to/catalog.csv
```

After importing, product prices are set via the migrations (standard: SGD 14/29/49, premium slugs starting with `x`: 16/34/59). Override specific prices in **Supabase → Table Editor → product_sizes**.

---

## 6. Admin Panel

URL: `/admin` (requires `is_admin = true` in the profiles table)

| Section    | What it does                                                    |
| ---------- | --------------------------------------------------------------- |
| Overview   | Live counts: bookings, leads, analytics events, active products |
| Orders     | All orders with line items, totals, payment status              |
| Products   | View/edit product details, upload images                        |
| Bookings   | Scent testing appointment submissions                           |
| CRM Leads  | Contact form and lead capture                                   |
| Reviews    | Approve/hide customer product reviews                           |
| TikTok UGC | Manage UGC video reviews                                        |

---

## 7. Product Stats (Ratings, Sold Count)

Product cards show live data from the DB:

- **Rating**: auto-updated when a review is approved/rejected via the admin panel
- **Sold count**: auto-updated when an order is placed (via Place Order or Stripe webhook)
- **Saved**: hidden until a wishlist/saves feature is implemented

The triggers are installed by migration `20260409000000_live_product_stats.sql`. Run this migration to initialise stats from existing data.

---

## 8. Shipping

Shipping is handled manually. When an order is placed:

1. The order appears in **Admin → Orders** with customer email and full line items
2. Contact the customer manually to arrange delivery and collect shipping details
3. Mark orders as `fulfilled` directly in **Supabase → Table Editor → orders** when shipped

---

## 9. What Still Needs To Be Done

### Must-do before going live

- [ ] Run all Supabase migrations in order
- [ ] Set all environment variables in Vercel (Production environment)
- [ ] Set Supabase Auth URL configuration (Site URL + Redirect URLs)
- [ ] Configure Brevo SMTP in Supabase for auth emails
- [ ] Set up Stripe webhook pointing to your production URL
- [ ] Create your admin account and set `is_admin = true`
- [ ] Verify the Brevo sender email address
- [ ] Import full product catalog via CSV or seed SQL

### Optional / future

- [ ] Custom domain — add in Vercel → Domains, then update Site URL everywhere
- [ ] Product saves / wishlist — add a `product_saves` table and UI
- [ ] Automated shipping confirmation emails when order is fulfilled
- [ ] Loyalty points redemption at checkout (schema exists, checkout logic is not wired)
- [ ] Voucher management UI in admin (vouchers table exists, currently edit via SQL)
- [ ] Analytics dashboard in admin (events are tracked, no UI to display them)
- [ ] Low stock / inventory tracking (not currently implemented)
- [ ] Order status emails (currently only order confirmation is sent)

---

## 10. Local Development

```bash
# Install dependencies
npm install

# Copy env file and fill in values
cp .env.example .env.local

# Run dev server
npm run dev
```

See `.env.example` for all variables. Use Supabase local development or point to your cloud project.

---

## 11. Using a Different Database

The entire backend uses Supabase (Postgres + Auth + Storage). To replace it:

- **Auth**: Replace `@supabase/ssr` and `@supabase/supabase-js` with your auth provider. Update `lib/supabase/server.ts`, `lib/supabase/client.ts`, `lib/supabase/middleware.ts`, and `lib/auth/require-admin.ts`.
- **Database**: Replace Supabase client calls in `lib/data/`, `lib/cart-server.ts`, `lib/checkout-fulfill.ts`, `lib/checkout-pricing.ts`, `app/api/` with your ORM/client (Drizzle, Prisma, etc.). The schema is standard Postgres — migrations in `supabase/migrations/` can be adapted.
- **Storage**: Replace Supabase Storage in `app/admin/products/` and `app/admin/ugc-reviews/` with S3, Cloudflare R2, etc. Update `lib/storage-public-url.ts`.
- **Email**: Already decoupled — `lib/email.ts` uses Brevo API directly. Swap the fetch call to any transactional email provider (Resend, Postmark, SendGrid).
