# DripLink Backend API

Production-ready Node.js/TypeScript backend for **DripLink** — an Instagram AutoDM + Link-in-Bio SaaS platform for Indian creators.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 20 LTS |
| Language | TypeScript 5 |
| Framework | Express 4 |
| Database | Supabase (PostgreSQL) |
| Validation | Zod |
| Logging | Pino |
| Auth | Supabase JWT |
| AI | OpenAI GPT-4o-mini |
| Payments | Razorpay (INR) + Stripe (USD) |
| Containerization | Docker + Docker Compose |

---

## Project Structure

```
src/
├── app.ts                    # Express app factory
├── server.ts                 # Entry point + graceful shutdown
├── config/
│   ├── index.ts              # Typed config from env vars
│   ├── logger.ts             # Pino logger
│   └── supabase.ts           # Supabase admin + anon clients
├── database/
│   └── types.ts              # TypeScript types mirroring DB schema
├── common/
│   ├── middleware/
│   │   └── auth.middleware.ts    # JWT verification + profile load
│   ├── guards/
│   │   └── plan.guard.ts         # Plan tier enforcement
│   ├── pipes/
│   │   └── validate.pipe.ts      # Zod validation middleware
│   ├── filters/
│   │   └── error.filter.ts       # Global error handler
│   └── utils/
│       ├── errors.ts             # AppError hierarchy
│       ├── pagination.ts         # Pagination helpers
│       ├── plan-limits.ts        # Plan feature/limit constants
│       └── response.ts           # sendSuccess/sendCreated helpers
└── modules/
    ├── profile/              # Profile, notifications, billing
    ├── instagram/            # Instagram account OAuth + management
    ├── automations/          # AutoDM keyword triggers
    ├── leads/                # Lead capture + CRM
    ├── analytics/            # Dashboard analytics
    ├── ai-concierge/         # AI-powered DM replies (GPT-4o-mini)
    ├── bio/                  # Link-in-Bio pages
    ├── comments/             # Comment inbox + routing rules
    ├── reports/              # Brand campaign PDF reports
    └── webhooks/             # Meta IG + Razorpay + Stripe webhooks

migrations/
└── 001_additional_tables.sql  # All new tables (run after schema.sql)

docs/
└── postman_collection.json    # Importable Postman collection
```

---

## Local Development

### 1. Prerequisites

- Node.js 20+
- A Supabase project (free tier works)
- (Optional) Docker Desktop

### 2. Clone and install

```bash
git clone https://github.com/your-org/driplink-backend.git
cd driplink-backend
npm install
```

### 3. Configure environment

```bash
cp .env.example .env
```

Fill in all values in `.env`. Required:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_JWT_SECRET`
- `JWT_SECRET` (generate: `openssl rand -base64 32`)

### 4. Run migrations

In Supabase Dashboard → SQL Editor, run in order:
1. Your existing `supabase/schema.sql`
2. `migrations/001_additional_tables.sql`

### 5. Start the server

```bash
npm run dev
```

The API will be available at `http://localhost:3001`.
Swagger UI: `http://localhost:3001/docs`
Health check: `http://localhost:3001/health`

---

## Docker Development

```bash
# Copy and fill .env
cp .env.example .env

# Start API + Redis
docker compose up --build

# View logs
docker compose logs -f api
```

---

## Environment Variables

See `.env.example` for all variables with inline documentation.

**Minimum required:**
```
SUPABASE_URL
SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
SUPABASE_JWT_SECRET
JWT_SECRET
CORS_ORIGINS
```

---

## API Documentation

- **Swagger UI (dev):** `http://localhost:3001/docs`
- **Frontend integration guide:** `FRONTEND_INTEGRATION.md`
- **Postman collection:** `docs/postman_collection.json`

---

## Database Migrations

Migrations must be run against Supabase in order.

```
migrations/
└── 001_additional_tables.sql   # Creates all new tables + functions + RLS
```

Run via Supabase SQL Editor or the Supabase CLI:

```bash
supabase db push
```

---

## Deployment

### Railway (Recommended)

1. Connect GitHub repo to Railway
2. Add environment variables in Railway dashboard
3. Railway auto-detects `Dockerfile` and deploys
4. Set `PORT=3001` (Railway injects `PORT` automatically)
5. Add health check path: `/health`

### Google Cloud Run

```bash
# Build
docker build -t gcr.io/PROJECT_ID/driplink-api:latest --target production .

# Push
docker push gcr.io/PROJECT_ID/driplink-api:latest

# Deploy
gcloud run deploy driplink-api \
  --image gcr.io/PROJECT_ID/driplink-api:latest \
  --platform managed \
  --region asia-south1 \
  --port 3001 \
  --allow-unauthenticated \
  --set-env-vars NODE_ENV=production \
  --set-secrets "SUPABASE_SERVICE_ROLE_KEY=driplink-supabase-key:latest"
```

### Render

1. New Web Service → Connect repo
2. Build command: `npm install && npm run build`
3. Start command: `npm start`
4. Add environment variables
5. Health check path: `/health`

### VPS (Ubuntu + Nginx)

```bash
# Build production image
docker build -t driplink-api:latest --target production .

# Start with production compose
docker compose -f docker-compose.prod.yml up -d

# Nginx config (save to /etc/nginx/sites-available/api.driplink.in)
```

```nginx
server {
    listen 443 ssl;
    server_name api.driplink.in;

    ssl_certificate /etc/letsencrypt/live/api.driplink.in/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.driplink.in/privkey.pem;

    location / {
        proxy_pass http://localhost:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

## Meta Webhook Setup

1. Go to [Meta Developer Console](https://developers.facebook.com)
2. Your App → Webhooks → Instagram
3. Callback URL: `https://api.driplink.in/v1/webhooks/meta`
4. Verify Token: value of `META_WEBHOOK_VERIFY_TOKEN` in your `.env`
5. Subscribe to: `comments`, `messages`

---

## Razorpay Integration

When creating a Razorpay payment order from the frontend, include user context in `notes`:

```js
const order = await razorpay.orders.create({
  amount: 199900, // ₹1,999 in paise
  currency: 'INR',
  notes: {
    user_id: session.user.id,   // Required for webhook to activate plan
    plan: 'creator_pro'          // Required
  }
})
```

The webhook at `/v1/webhooks/razorpay` will activate the plan automatically on `payment.captured`.

---

## Security Architecture

| Concern | Implementation |
|---|---|
| Auth | Supabase JWT, verified server-side with `SUPABASE_JWT_SECRET` |
| Authorization | Plan guard middleware enforces feature gating per route |
| Row Level Security | All Supabase tables have RLS policies |
| Input validation | Zod schemas on all request bodies and query params |
| SQL injection | Supabase JS client uses parameterized queries — no raw SQL |
| XSS | Helmet sets `X-Content-Type-Options`, `X-Frame-Options`, etc. |
| CSRF | Stateless JWT (no cookies) — CSRF not applicable |
| Rate limiting | express-rate-limit: 100 req/15min global, 10 req/15min on auth routes |
| Secrets | Environment variables only — never committed |
| Webhook integrity | HMAC-SHA256 signature verification on Meta + Razorpay webhooks |

---

## Plan Feature Matrix

| Feature | Free | Link Pro | DM Starter | Creator | Creator Pro | Agency |
|---|---|---|---|---|---|---|
| Link-in-Bio | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| AutoDM triggers | 1 | 0 | 5 | 10 | 20 | ∞ |
| DMs/month | 500 | 0 | 3K | 8K | 20K | ∞ |
| Lead capture | ❌ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Analytics | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ |
| Per-post analytics | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ |
| AI Concierge | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Comment inbox | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Brand reports | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| White-label reports | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Custom domain | ❌ | ✅ | ❌ | ✅ | ✅ | ✅ |
| IG accounts | 1 | 1 | 1 | 1 | 1 | 5 |

---

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start with ts-node-dev (hot reload) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run compiled production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run Jest tests |

---

## Phase 2 — What Was Added

### New Modules

| Module | Path | Description |
|---|---|---|
| Payments | `src/modules/payments/` | Full Razorpay + Stripe with country routing |
| Referrals | `src/modules/referrals/` | Referral program with fraud detection |
| Coupons | `src/modules/coupons/` | Customer coupon validation + history |
| Team | `src/modules/team/` | Agency workspace team management |
| Support | `src/modules/support/` | Support tickets with email confirmation |
| Admin | `src/modules/admin/` | Complete founder/super admin system |
| Scheduler | `src/modules/scheduler/` | Bull queue + cron for payment reminders |

### New Common Services

| Service | Path | Description |
|---|---|---|
| Claude AI | `src/common/services/claude.service.ts` | Anthropic Claude — replaces OpenAI |
| Email | `src/common/services/email.service.ts` | Nodemailer with 8 templated emails |
| WhatsApp | `src/common/services/whatsapp.service.ts` | Meta Cloud API + Twilio fallback |
| Redis Cache | `src/config/redis.ts` | Singleton with typed cache helpers |
| Rate Limiter | `src/common/middleware/rate-limit.middleware.ts` | Redis-backed distributed rate limiting |
| Payment Router | `src/common/utils/payment-router.ts` | Country → gateway routing with GeoIP |

### New API Routes

| Route | Description |
|---|---|
| `GET /v1/payments/detect-provider` | Auto-detect Razorpay vs Stripe |
| `POST /v1/payments/create-order` | Create Razorpay order or Stripe session |
| `POST /v1/payments/verify-razorpay` | Verify + activate after Razorpay |
| `PATCH /v1/payments/subscription/pause` | Pause subscription |
| `PATCH /v1/payments/subscription/resume` | Resume subscription |
| `DELETE /v1/payments/subscription` | Cancel subscription |
| `GET /v1/referrals/me` | Referral code, stats, share links |
| `POST /v1/referrals/track-click` | Track referral link clicks |
| `POST /v1/coupons/validate` | Validate coupon before checkout |
| `GET /v1/coupons/available` | List applicable coupons |
| `GET /v1/coupons/history` | Coupon redemption history |
| `GET/POST /v1/team` | Team member management |
| `GET/POST /v1/support` | Support tickets |
| `POST /v1/admin/auth/login` | Admin login (separate JWT) |
| `POST /v1/admin/auth/setup` | One-time admin account creation |
| `GET/PUT /v1/admin/config` | Platform-wide feature flags |
| `GET /v1/admin/users` | Admin customer list |
| `GET/PATCH /v1/admin/users/:id` | Customer management |
| `GET/POST/PATCH/DELETE /v1/admin/coupons` | Full coupon CRUD |
| `POST /v1/admin/coupons/bulk` | Bulk coupon generation |
| `GET /v1/admin/referrals` | Referral dashboard |
| `GET /v1/admin/finance/overview` | MRR, ARR, churn |
| `GET /v1/admin/infra/health` | DB + Redis + Queue health |
| `GET /v1/admin/infra/live` | Live ops metrics |
| `GET /v1/admin/queue/failed` | Failed jobs |
| `POST /v1/admin/queue/retry/:id` | Retry failed jobs |
| `GET/PUT /v1/admin/ai/prompts` | Prompt template management |
| `GET /v1/admin/audit` | Complete audit log |

### Database Changes (Migration 002)

New tables: `admin_users`, `admin_sessions`, `coupons`, `coupon_redemptions`, `referrals`, `referral_events`, `affiliates`, `payment_orders`, `subscription_events`, `payment_reminders`, `team_members`, `support_tickets`, `login_history`, `platform_config`, `audit_logs`, `ai_prompt_templates`

New columns on `profiles`: `referral_code`, `referred_by`, `billing_country`, `phone`, `subscription_status`, `subscription_paused_at`, `subscription_cancelled_at`, `trial_ends_at`, `free_months_credit`

New DB functions: `validate_and_apply_coupon`, `increment_coupon_count`

### AI Model Change

All AI features now use **Anthropic Claude** (`claude-sonnet-4-6`) instead of OpenAI.
Set `ANTHROPIC_API_KEY` in environment. The `OPENAI_API_KEY` variable is no longer needed.

### Payment Reminders (Automated)

The scheduler runs every minute and sends reminders via email + WhatsApp at:
- **1 hour** after abandoned checkout
- **24 hours** if still unpaid
- **72 hours** if still unpaid
- **7 days** if still unpaid
- **7 days**, **3 days**, **1 day** before subscription renewal

### First-Time Setup

After deployment, create the super admin account:

```bash
curl -X POST https://api.driplink.in/v1/admin/auth/setup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "founder@driplink.in",
    "password": "strong-password",
    "display_name": "Founder",
    "setup_secret": "value-from-ADMIN_SETUP_SECRET-env"
  }'
```

This endpoint is permanently disabled after the first admin is created.
