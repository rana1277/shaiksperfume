# Production deployment plan — The Shaik’s Perfume

For a **step-by-step production checklist** (Vercel env vars, Supabase, Stripe webhooks, assets, shipping scaffolding), see **`DEPLOY.md`** in the repo root.

This guide gets auth emails, redirects, and the Next.js app aligned for a reliable production launch.

---

## 1. Email: show “The Shaik’s Perfume” (not Supabase)

Supabase sends sign-up, magic link, password reset, etc. You control **subject** and **HTML body** in the dashboard. The **From** line is limited until you add **custom SMTP**.

### A. Subject and heading (quick — no SMTP)

1. Open **Supabase Dashboard** → your project → **Authentication** → **Email Templates**.
2. For each template (**Confirm signup**, **Magic link**, **Reset password**, etc.):
   - Set **Subject** to something like: `Confirm your email — The Shaik’s Perfume`.
   - In the **Body**, replace generic titles with your brand, e.g. wrap content in a heading: `The Shaik’s Perfume` and match your tone.
3. Save. New emails use your copy; the **From** address may still show Supabase’s infrastructure domain until you add SMTP (below).

### B. From name and domain (recommended for production)

1. **Authentication** → **SMTP Settings** (or **Project Settings** → Auth, depending on UI version).
2. Enable **custom SMTP** using a provider you control, for example:
   - [Resend](https://resend.com), [SendGrid](https://sendgrid.com), [Postmark](https://postmarkapp.com), or your domain host’s SMTP.
3. Set:
   - **Sender email**: e.g. `hello@theshaiksperfume.com` (must be allowed by the provider).
   - **Sender name**: `The Shaik’s Perfume`.
4. Add the DNS records (SPF, DKIM, etc.) your provider requires so mail lands in inbox and not spam.

After this, both **subject/body** (templates) and **From** (SMTP) reflect your brand.

### C. Confirm link must not use localhost in production

Confirmation links are built from **Site URL** and **Redirect URLs**.

1. **Authentication** → **URL configuration**.
2. **Site URL**: set to your live site, e.g. `https://www.yourdomain.com` (no trailing slash unless you standardize on it everywhere).
3. **Redirect URLs**: add:
   - `https://www.yourdomain.com/auth/callback`
   - `http://localhost:3000/auth/callback` (optional, for local dev only).
4. Remove or deprioritize old localhost-only entries if you no longer need them for production traffic.

Your app’s callback route (`/auth/callback`) exchanges the code for a session and redirects to `next` — that must stay allowed in **Redirect URLs** if you pass `next` from signup/login flows.

---

## 2. Environment variables (production)

Set these in your host (e.g. **Vercel → Project → Settings → Environment Variables**), scoped to **Production**:

| Variable | Notes |
|----------|--------|
| `NEXT_PUBLIC_SUPABASE_URL` | Production Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Production **anon** key (safe to expose to the browser). |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only.** Never expose. Used for admin APIs / scripts. |

Stripe (when you enable card checkout):

| Variable | Notes |
|----------|--------|
| `STRIPE_SECRET_KEY` | Secret key (`sk_live_…` or `sk_test_…`). Server-only. |
| `STRIPE_WEBHOOK_SECRET` | From **Developers → Webhooks** after you add the endpoint (signing secret `whsec_…`). |
| `NEXT_PUBLIC_SITE_URL` | Recommended in production: `https://yourdomain.com` so Stripe success/cancel URLs work if `Origin` is missing. |
| `NEXT_PUBLIC_ENABLE_DEMO_CHECKOUT` | Set to `true` only if you need “Skip payment (test only)” alongside live Stripe (default: hidden when Stripe is configured). |

Apply the SQL migration `20260202120000_stripe_checkout.sql` in Supabase (pending checkouts + `orders.stripe_checkout_session_id`).

**Stripe Dashboard**

1. **Developers → API keys** — copy the secret key into `STRIPE_SECRET_KEY`.
2. **Developers → Webhooks → Add endpoint**  
   - URL: `https://YOUR_PRODUCTION_DOMAIN/api/stripe/webhook`  
   - Events: `checkout.session.completed`  
   - Copy the **Signing secret** into `STRIPE_WEBHOOK_SECRET`.
3. Local testing: install [Stripe CLI](https://stripe.com/docs/stripe-cli), run `stripe listen --forward-to localhost:3000/api/stripe/webhook`, and use the CLI’s `whsec_…` in `.env.local`.

Optional but useful:

| Variable | Notes |
|----------|--------|
| `NEXT_PUBLIC_SITE_URL` | Canonical site URL for absolute links in emails or metadata (add in code if you start using it). |

**Do not** commit `.env` or `.env.local` with real keys. Use the host’s secret store.

---

## 3. Deploy the Next.js app (typical: Vercel + Git)

1. Push the repo to GitHub (or GitLab / Bitbucket).
2. **Import project** in Vercel (or similar) and select the repo.
3. **Framework preset**: Next.js.
4. Add the environment variables above for **Production** (and **Preview** if you want staging).
5. Deploy. Fix any build errors (run `npm run build` locally first).

**Custom domain**: Vercel → Domains → add `www` and apex; follow DNS instructions (CNAME / A records).

---

## 4. Supabase project strategy

- **Option A — one project**: Use the same Supabase project for dev and prod only if you accept shared data and careful RLS; not ideal for real customer data.
- **Option B — two projects** (recommended): **Dev** and **Prod** Supabase projects. Production keys and URLs only in Vercel Production. Run migrations / seed SQL on **Prod** when you cut over.

Apply the same SQL migrations (`supabase/migrations/`) to production before going live, then import catalog if you use DB-backed products.

---

## 5. Pre-launch checklist

- [ ] **URL configuration**: Site URL + Redirect URLs point to production domain.
- [ ] **Email templates**: Subjects and bodies branded; SMTP configured if you need a custom From domain.
- [ ] **Env vars**: All three Supabase variables set on the host for Production.
- [ ] **Admin user**: `profiles.is_admin = true` for your operator account (SQL in Supabase).
- [ ] **Database**: Migrations applied; catalog data present if storefront reads from DB.
- [ ] **Smoke test**: Sign up → confirm email → login → `/admin` (if admin) → one booking + one lead + one `page_view` in Supabase tables.
- [ ] **HTTPS** only in production; cookies and auth expect secure context on most setups.

---

## 6. After launch

- Monitor **Supabase** logs and **Vercel** function logs for auth/API errors.
- Rotate **service role** key if it was ever leaked; update the host env var.
- Keep **Preview** deployments on a separate Supabase project or non-production data so previews don’t touch real users.

---

## 7. Quick reference — where things live

| Concern | Where to change it |
|--------|---------------------|
| Email subject / HTML | Supabase → Authentication → Email Templates |
| From name / domain | Supabase → Custom SMTP + DNS |
| Confirm link host | Supabase → Authentication → URL configuration → Site URL |
| Allowed redirect origins | Same → Redirect URLs |
| App secrets | Vercel (or host) Environment Variables |
