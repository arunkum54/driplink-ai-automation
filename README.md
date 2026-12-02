<div align="center">

<img src="docs/images/01-landing-hero.png" alt="DripLink landing page" width="100%" />

<br/><br/>

# ✨ DripLink

### Turn Instagram comments into leads — automatically.

**India's first AutoDM + AI DM platform for Instagram creators, coaches, D2C brands and agencies.**
Comment a keyword on a Reel → follower gets an AutoDM → AI answers follow-ups → you capture their email / phone.

<br/>

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js_20+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)

![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Claude](https://img.shields.io/badge/Claude_AI-D97757?style=for-the-badge&logo=anthropic&logoColor=white)
![Razorpay](https://img.shields.io/badge/Razorpay-0C2451?style=for-the-badge&logo=razorpay&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-635BFF?style=for-the-badge&logo=stripe&logoColor=white)

<br/>

[Features](#-features) •
[Screenshots](#-screenshots) •
[Architecture](#-architecture) •
[Tech Stack](#-tech-stack) •
[Getting Started](#-getting-started) •
[API](#-api-overview) •
[Pricing](#-plans--pricing)

</div>

---

## 📖 Table of Contents

- [About](#-about)
- [Features](#-features)
- [Screenshots](#-screenshots)
- [How It Works](#-how-it-works)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [Database Migrations](#-database-migrations)
- [Docker Deployment](#-docker-deployment)
- [API Overview](#-api-overview)
- [Background Jobs](#-background-jobs)
- [Plans & Pricing](#-plans--pricing)
- [Security](#-security)
- [Admin Console](#-admin-console)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🚀 About

**DripLink** is a full-stack SaaS that automates the Instagram growth funnel end to end. When a follower comments a trigger keyword on a Reel, post or Story, DripLink sends a personalised DM through **Meta's official Graph API**, routes them to a lead-capture bio page, and lets an **AI concierge** (powered by Claude) answer follow-up questions in the follower's own language.

Built **India-first**: INR pricing, UPI and Razorpay checkout, Hindi/English AI replies, GST/TDS invoicing support, and no USD card required.

> 💡 **Why DripLink?** Creators lose leads every day to unanswered comments. DripLink turns each comment into a tracked, attributed, qualified lead — all in a single tool, starting at **₹199/month**.

---

## 🎯 Features

<table>
<tr>
<td width="50%" valign="top">

### ⚡ AutoDM Engine
- Keyword-triggered DMs on **Reels, Posts, Carousels**
- **Story Reply** and **Story Mention** triggers
- Follower gate (*Everyone* / *Followers only*)
- `{name}` personalisation tokens
- Smart **DM queue** that respects Meta's 1,000 DMs/day limit and sends extras over following days
- Per-rule on/off toggle and status badges

</td>
<td width="50%" valign="top">

### 🤖 AI Concierge
- Auto-answers follow-up DMs, trained on **your own FAQ** (Q&A format)
- Replies in the **same language** as the follower (Hindi / English)
- Tone control: *Formal · Friendly · Regional*
- Questions outside the FAQ are **flagged for manual reply**
- Live conversation feed with *AI replied* / *needs review* states

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🧠 DripIQ — Lead Qualification
- AI qualifies followers into **🔥 Hot / 🟡 Warm / 🔵 Cold** leads
- Configurable business context, opening message, up to **8 qualification questions** and closing message
- Coin-based usage (**15 coins** per qualified lead, starter coins included)
- **Campaign Generator** builds keywords, AutoDM copy, bio page, lead form and FAQ from a single brief

</td>
<td width="50%" valign="top">

### 🔗 Smart Link-in-Bio
- Drag-to-reorder links with per-link click counts
- **Email gate** — capture email before unlocking content
- Custom URL slug and **custom domain** (with verification)
- 4 colour themes, live mobile preview
- Remove DripLink branding on higher plans

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 📊 Analytics & Reports
- **DMs → Clicks → Leads** funnel with 7d / 14d / 30d / 90d ranges
- Traffic-source breakdown (Reels, Posts, Stories, Bio link)
- Lead-conversion trends and **top-performing posts**
- Per-post attribution
- Brand / white-label **PDF reports** for sponsors

</td>
<td width="50%" valign="top">

### 👥 Leads CRM
- Captured emails + phone numbers with source keyword and post
- Status pipeline: **New → Contacted → Converted**
- Search, filter and **Export CSV**
- WhatsApp sync for lead follow-up
- Automated follow-up and reminder scheduling

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 💬 Comment Management
- Read and manage Instagram comments from the dashboard
- Comment event tracking to power triggers

### 🎁 Referrals & Coupons
- Referral wallet with shareable links
- Coupon engine managed from the admin console

</td>
<td width="50%" valign="top">

### 🏢 Teams & Multi-account
- Up to **5 Instagram accounts** on Agency
- Team seats with invite-accept flow
- Account switcher (plan switcher) in the top bar
- 2FA (TOTP), session & login history

### 💳 Billing
- **Razorpay** (India · UPI) and **Stripe** (international)
- Pause / cancel / upgrade / downgrade
- Subscription lifecycle webhooks, renewal reminders and expiry handling

</td>
</tr>
</table>

---

## 📸 Screenshots

### 🖥️ Desktop

<table>
<tr>
<td align="center" width="50%">
<img src="docs/images/14-overview-desktop.png" alt="Overview dashboard" /><br/>
<sub><b>Overview</b> — usage meters, KPIs, DM performance and AI Concierge feed</sub>
</td>
<td align="center" width="50%">
<img src="docs/images/15-analytics-desktop.png" alt="Analytics" /><br/>
<sub><b>Analytics</b> — DMs → Clicks → Leads funnel, traffic source and top posts</sub>
</td>
</tr>
<tr>
<td align="center" colspan="2">
<img src="docs/images/16-billing-desktop.png" alt="Billing" width="75%" /><br/>
<sub><b>Billing</b> — INR pricing, plan limits and upgrade / downgrade flow</sub>
</td>
</tr>
</table>

### 📱 Mobile-first Dashboard

DripLink ships a responsive dashboard with a dedicated **bottom navigation bar** on mobile.

<table>
<tr>
<td align="center" width="25%"><img src="docs/images/02-overview-mobile.png" alt="Overview" /><br/><sub><b>Overview</b><br/>Onboarding checklist & usage</sub></td>
<td align="center" width="25%"><img src="docs/images/03-overview-charts-mobile.png" alt="DM performance" /><br/><sub><b>DM Performance</b><br/>Charts & AI feed</sub></td>
<td align="center" width="25%"><img src="docs/images/04-automations-mobile.png" alt="Automations" /><br/><sub><b>Automations</b><br/>Rules, queue & toggles</sub></td>
<td align="center" width="25%"><img src="docs/images/05-new-rule-mobile.png" alt="New AutoDM rule" /><br/><sub><b>New AutoDM Rule</b><br/>Keyword, gate, triggers</sub></td>
</tr>
<tr>
<td align="center" width="25%"><img src="docs/images/06-leads-mobile.png" alt="Leads" /><br/><sub><b>Leads</b><br/>CRM with CSV export</sub></td>
<td align="center" width="25%"><img src="docs/images/07-ai-concierge-mobile.png" alt="AI Concierge" /><br/><sub><b>AI Concierge</b><br/>FAQ knowledge base</sub></td>
<td align="center" width="25%"><img src="docs/images/09-analytics-mobile.png" alt="Analytics" /><br/><sub><b>Analytics</b><br/>Funnel & traffic source</sub></td>
<td align="center" width="25%"><img src="docs/images/08-security-mobile.png" alt="Security" /><br/><sub><b>Security</b><br/>2FA & session control</sub></td>
</tr>
<tr>
<td align="center" width="25%"><img src="docs/images/10-bio-page-links-mobile.png" alt="Bio page links" /><br/><sub><b>Bio Page</b><br/>Links & page settings</sub></td>
<td align="center" width="25%"><img src="docs/images/11-bio-page-preview-mobile.png" alt="Bio live preview" /><br/><sub><b>Live Preview</b><br/>Email-gated link page</sub></td>
<td align="center" width="25%"><img src="docs/images/12-dripiq-leads-mobile.png" alt="DripIQ" /><br/><sub><b>DripIQ</b><br/>Hot / Warm / Cold leads</sub></td>
<td align="center" width="25%"><img src="docs/images/13-dripiq-settings-mobile.png" alt="DripIQ settings" /><br/><sub><b>DripIQ Settings</b><br/>Questions & tone</sub></td>
</tr>
</table>

---

## 🔄 How It Works

```mermaid
flowchart LR
    A[👤 Follower comments<br/>keyword on a Reel] --> B[📡 Meta webhook<br/>hits DripLink API]
    B --> C{Rule matched?<br/>Follower gate OK?}
    C -- yes --> D[📬 DM queued in<br/>Bull + Redis]
    D --> E[✉️ AutoDM sent via<br/>Meta Graph API]
    E --> F[🔗 Follower opens<br/>link-in-bio page]
    F --> G[📥 Email / phone<br/>captured as Lead]
    E --> H[💬 Follower replies<br/>with a question]
    H --> I[🤖 AI Concierge<br/>answers from your FAQ]
    H --> J[🧠 DripIQ asks<br/>qualification questions]
    J --> K[🔥 Hot / 🟡 Warm / 🔵 Cold<br/>lead scoring]
    G --> L[📊 Per-post analytics<br/>& reports]
    K --> L
```

---

## 🏗️ Architecture

```mermaid
flowchart TB
    subgraph Client["🌐 Frontend — Next.js 16 (App Router)"]
        M[Marketing site<br/>features · pricing · compare · blog]
        D[Creator dashboard<br/>/dashboard/*]
        AD[Admin console<br/>/admin/*]
    end

    subgraph API["⚙️ Backend — Express + TypeScript"]
        R[REST API /v1/*]
        W[Webhooks<br/>Meta · Razorpay · Stripe]
        Q[Bull workers<br/>DM queue · reminders]
        S[Cron scheduler<br/>distributed Redis locks]
    end

    subgraph Data["🗄️ Data & Infra"]
        SB[(Supabase<br/>Postgres + Auth)]
        RD[(Redis)]
    end

    subgraph Ext["🔌 External services"]
        IG[Meta Graph API<br/>Instagram]
        AI[Claude API<br/>Anthropic]
        PAY[Razorpay · Stripe]
        MAIL[SMTP · WhatsApp]
    end

    Client -->|JWT| R
    Client -->|Supabase Auth| SB
    IG --> W
    PAY --> W
    R --> SB
    R --> RD
    Q --> RD
    S --> RD
    Q --> IG
    R --> AI
    R --> PAY
    R --> MAIL
```

**Highlights**

- **Modular monolith** — each domain (`automations`, `leads`, `drip-iq`, `payments`…) owns its own `routes → service → dto` layer.
- **Redis-backed rate limiting** so quotas stay correct across multiple instances.
- **Distributed cron locks** so scheduled jobs run once even when the API is scaled horizontally.
- **Plan-based feature gating** — a single `PLAN_LIMITS` source of truth mirrored on frontend and backend (`UpgradeGate`, `plan.guard`).
- **Graceful shutdown** — HTTP server, Bull queues and Redis are closed cleanly on `SIGTERM` / `SIGINT`.
- **Fail-fast production config** — the server refuses to boot if payment, Meta or frontend env vars are missing.

---

## 🧰 Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 |
| **UI / UX** | Framer Motion · Recharts · Lucide & React Icons · class-variance-authority |
| **State & Forms** | Zustand · TanStack Query · React Hook Form · Zod |
| **Auth** | Supabase Auth (email + Google OAuth) with SSR session refresh in `proxy.ts` |
| **Backend** | Node.js 20+ · Express 4 · TypeScript · Zod · express-validator |
| **Database** | Supabase (PostgreSQL) with SQL migrations & RPC functions |
| **Queues & Cache** | Bull · ioredis · Redis 7 |
| **AI** | Anthropic Claude (`@anthropic-ai/sdk`) — configurable model via `ANTHROPIC_MODEL` |
| **Payments** | Razorpay (INR / UPI) · Stripe (international) |
| **Messaging** | Meta Graph API (Instagram) · WhatsApp (Meta Cloud / Twilio) · Nodemailer (Resend SMTP) |
| **Observability** | Pino + pino-http structured logging · `/health` endpoint |
| **Security** | Helmet · CORS allow-list · Redis rate limits · JWT · bcrypt · strict CSP |
| **DevOps** | Docker multi-stage build · Docker Compose (dev + prod) |

---

## 📁 Project Structure

> The repo is organised as two apps: **`frontend/`** (Next.js) and **`backend/`** (Express API).

```
driplink/
├── frontend/
│   ├── public/                     # favicon, llms.txt
│   ├── supabase/schema.sql         # base schema: plan_tier enum, profiles, triggers
│   └── src/
│       ├── app/
│       │   ├── (marketing)         # /, /features/*, /pricing, /compare/*, /blog, /about, /docs
│       │   ├── dashboard/          # overview, automations, bio, analytics, leads, ai,
│       │   │                       # drip-iq, comments, reports, referrals, payments, settings
│       │   ├── admin/              # live-ops, users, finance, infra, security, support...
│       │   ├── api/admin/          # login / logout / proxy route handlers
│       │   └── auth/callback/      # Supabase OAuth callback
│       ├── components/
│       │   ├── ui/                 # Button, Card, Toggle, Badge, UsageMeter, UpgradeGate...
│       │   ├── dashboard/          # Sidebar, TopBar, BottomNav, OnboardingChecklist...
│       │   ├── auth/ · navbar/ · footer/ · sections/ · admin/
│       ├── lib/                    # api client, plans, stores, supabase clients, utils
│       ├── types/
│       └── proxy.ts                # session-refresh middleware
│
└── backend/
    ├── src/
    │   ├── app.ts · server.ts      # Express app factory + bootstrap/graceful shutdown
    │   ├── config/                 # env config, redis, supabase, logger
    │   ├── common/                 # middleware, guards, filters, services, utils
    │   │   └── services/           # meta-graph · claude · email · whatsapp
    │   └── modules/
    │       ├── automations/        # rules + dm-queue.worker
    │       ├── instagram/          # OAuth connect & account management
    │       ├── webhooks/           # Meta, Razorpay, Stripe
    │       ├── leads/ · bio/ · analytics/ · reports/ · comments/
    │       ├── ai-concierge/ · drip-iq/ · campaign-generator/
    │       ├── payments/ · profile/ (billing, notifications) · coupons/ · referrals/
    │       ├── team/ · support/ · security/
    │       ├── scheduler/          # cron jobs + reminder worker
    │       └── admin/              # founder console APIs (+ dripiq admin)
    ├── migrations/                 # numbered SQL migrations + DripIQ migrations
    ├── docs/postman_collection.json
    ├── Dockerfile
    ├── docker-compose.yml          # api only
    └── docker-compose.prod.yml     # api + password-protected Redis
```

---

## ⚡ Getting Started

### Prerequisites

- **Node.js** ≥ 20
- **Redis** 7 (local or Docker)
- A **Supabase** project
- A **Meta Developer** app with Instagram Graph API access
- *(Optional)* Anthropic, Razorpay, Stripe and SMTP credentials

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/driplink.git
cd driplink
```

### 2. Set up the database

1. Open **Supabase → SQL Editor** and run `frontend/supabase/schema.sql`.
2. Run the files in `backend/migrations/` **in numeric order** (see [Database Migrations](#-database-migrations)).

### 3. Run the backend

```bash
cd backend
npm install
cp .env.example .env        # fill in the values — see Environment Variables below
npm run dev                 # → http://localhost:3001  (health: /health)
```

### 4. Run the frontend

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev                 # → http://localhost:3000
```

### Useful scripts

| App | Command | Description |
|---|---|---|
| backend | `npm run dev` | Hot-reload dev server (`ts-node-dev`) |
| backend | `npm run build` | Compile TypeScript to `dist/` |
| backend | `npm start` | Run the compiled server |
| backend | `npm test` | Jest tests |
| backend | `npm run lint` | ESLint |
| frontend | `npm run dev` | Next.js dev server |
| frontend | `npm run build` / `npm start` | Production build & serve |
| frontend | `npm run lint` | ESLint |

---

## 🔐 Environment Variables

### Backend (`backend/.env`)

```bash
# ── Core ───────────────────────────────────────────
NODE_ENV=development
PORT=3001
API_VERSION=v1
FRONTEND_URL=http://localhost:3000
CORS_ORIGINS=http://localhost:3000

# ── Supabase ───────────────────────────────────────
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_JWT_SECRET=

# ── Auth / internal secrets ────────────────────────
JWT_SECRET=
JWT_EXPIRES_IN=7d
ADMIN_JWT_SECRET=
ADMIN_JWT_EXPIRES_IN=8h
INTERNAL_API_SECRET=

# ── Meta / Instagram ───────────────────────────────
META_APP_ID=
META_APP_SECRET=
META_WEBHOOK_VERIFY_TOKEN=
META_REDIRECT_URI=http://localhost:3001/v1/instagram/oauth/callback

# ── AI ─────────────────────────────────────────────
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-sonnet-4-6

# ── Payments ───────────────────────────────────────
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PUBLISHABLE_KEY=

# ── Email (Resend SMTP by default) ─────────────────
SMTP_HOST=smtp.resend.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=resend
SMTP_PASS=
EMAIL_FROM=noreply@driplink.in
EMAIL_FROM_NAME=DripLink

# ── WhatsApp (meta | twilio) ───────────────────────
WHATSAPP_PROVIDER=meta
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_ACCESS_TOKEN=

# ── Redis & limits ─────────────────────────────────
REDIS_URL=redis://localhost:6379
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
MAX_FILE_SIZE_MB=5
LOG_LEVEL=info
```

### Frontend (`frontend/.env.local`)

```bash
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

> ⚠️ **Never commit `.env` files.** In production the backend validates that all payment, Meta and `FRONTEND_URL` variables are present and exits on boot if any are missing.

---

## 🗃️ Database Migrations

SQL migrations live in `backend/migrations/`. Apply them in order in the Supabase SQL Editor:

| Order | Migration | Purpose |
|---|---|---|
| 001–002 | `001_additional_tables`, `002_phase2_tables` | Core tables |
| 003 | `003_phase3_additions` | Phase 3 additions |
| 004 | `004_live_ops_tables`, `004_subscription_columns` | Live ops & subscription fields |
| 005 | `005_followers_gate_traking`, `005_billing_cycle` | Follower gate, billing cycle |
| 006–007 | `006_adding_is_public`, `007_addition_customdomain_verify` | Public bio, custom-domain verification |
| 008 | `008_support_ticket_replies` | Support ticket threads |
| 009 | `009_story_triggers` | Story reply / mention triggers |
| 010 | `010_Referral_wallet` | Referral wallet |
| 011 | `011_analytics_rpc_functions` | Analytics RPCs |
| 012–013 | DM-queue `processing` state, comment events | Queue & comment tracking |
| extras | `has_chosen_plan`, `update profile for 2FA`, subscription event tracking, suspend/unsuspend, admin read policy | Profile & admin features |
| **DripIQ** | `backend/migrations/dripIQ migrations/*` | DripIQ tables, coins, lead status, campaign coins, follow-ups, unique-active-session constraint |

---

## 🐳 Docker Deployment

```bash
cd backend

# Development / single container (API only — bring your own Redis)
docker compose up --build -d

# Production (API + password-protected Redis, not exposed publicly)
cp .env.example .env.production      # include REDIS_PASSWORD
docker compose -f docker-compose.prod.yml up --build -d
```

- Multi-stage `node:20-alpine` build, runs as a **non-root** user.
- Built-in `HEALTHCHECK` on `GET /health`.
- Resource limits, log rotation and persistent volumes (`uploads`, `redis_data`) configured.
- Redis has **no published ports** — reachable only on the internal Docker network.

---

## 🔌 API Overview

Base URL: `/{API_VERSION}` (default `/v1`). A ready-to-import **Postman collection** is available at [`backend/docs/postman_collection.json`](backend/docs/postman_collection.json).

| Area | Prefix | What it does |
|---|---|---|
| Profile & Billing | `/profile` `/billing` `/notifications` | Account, plans, notification prefs |
| Instagram | `/instagram` | OAuth connect, account list, update, disconnect |
| Automations | `/automations` | AutoDM rules, triggers, queue status |
| Leads | `/leads` | Lead CRM, filters, CSV export |
| Analytics | `/analytics` | Funnel, traffic source, per-post stats |
| AI Concierge | `/ai` | FAQ knowledge base, tone, conversations |
| DripIQ | `/drip-iq` | Qualification settings, sessions, coins |
| Campaigns | `/campaigns` | AI campaign generator |
| Bio | `/bio` | Link-in-bio pages, links, domains |
| Comments | `/comments` | Comment management |
| Reports | `/reports` | Brand / white-label PDF reports |
| Payments | `/payments` | Razorpay / Stripe checkout & subscriptions |
| Referrals & Coupons | `/referrals` `/coupons` | Wallet, referral links, discounts |
| Team | `/team` | Seats and invites |
| Support & Security | `/support` `/security` | Tickets, 2FA, sessions |
| Webhooks | `/webhooks/meta` `/webhooks/razorpay` `/webhooks/stripe` | Inbound events |
| Admin | `/admin/*` | Founder console (separate admin JWT) |

---

## ⏱️ Background Jobs

Cron jobs run via the built-in scheduler with **Redis distributed locks**:

| Job | Purpose |
|---|---|
| `process-dm-queue` | Drain queued DMs within Meta's daily limit |
| `process-payment-reminders` | Send payment reminder notifications |
| `expire-subscriptions` | Downgrade expired plans |
| `schedule-renewal-reminders` | Queue upcoming renewal reminders |
| `refresh-instagram-tokens` | Keep long-lived Instagram tokens fresh |
| `abandon-stale-drip-iq-sessions` | Close inactive qualification chats |
| `send-campaign-follow-ups` | Send scheduled campaign follow-up DMs |

Plus two **Bull** queues: the **DM sender** and the **payment reminder** worker.

---

## 💎 Plans & Pricing

Prices in INR (India) with USD equivalents for international users.

| | **Free** | **Link Pro** | **DM Starter** | **Creator** | **Creator Pro** | **Agency** |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| **Price / month** | ₹0 | ₹199 | ₹399 | ₹599 | ₹999 | ₹2,499 |
| **Best for** | Testing | Link-in-bio | Automation | Most popular | Best value | Agencies |
| Keyword triggers | 1 | – | 5 | 10 | 20 | ♾️ |
| DMs / month | 500 | – | 3,000 | 8,000 | 20,000 | ♾️ |
| AI replies / month | – | – | – | – | 500 | 500 |
| Instagram accounts | 1 | 1 | 1 | 1 | 1 | 5 |
| Team seats | 1 | 1 | 1 | 1 | 1 | 3 |
| Link-in-bio | ✅ (limited) | ✅ | – | ✅ | ✅ | ✅ |
| Lead capture | – | ✅ | – | ✅ | ✅ | ✅ |
| Per-post analytics | – | – | – | ✅ | ✅ | ✅ |
| DripIQ & Campaign Generator | – | – | ✅ | ✅ | ✅ | ✅ |

> The authoritative limits live in [`frontend/src/lib/plans.ts`](frontend/src/lib/plans.ts) and [`backend/src/common/utils/plan-limits.ts`](backend/src/common/utils/plan-limits.ts).

---

## 🛡️ Security

- **Strict CSP & security headers** (X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy) via `next.config.ts`
- **Helmet**, CORS origin allow-list and compression on the API
- **Redis-backed global & per-route rate limiting**
- **Webhook signature verification** with raw-body capture for Razorpay / Stripe
- **Separate admin JWT** with shorter expiry, and an admin proxy route handler on the frontend
- **TOTP 2FA**, active sessions & login history
- **Non-root Docker user**, private Redis network, production env validation
- Zod / express-validator request validation and a global error filter

Found a vulnerability? Please email the maintainers privately instead of opening a public issue.

---

## 🧑‍💼 Admin Console

A founder-only console at `/admin` for running the business:

`Dashboard` · `Users` · `Live Ops` · `Finance` · `Coupons` · `Referrals` · `Automation Rules` · `AI` · `DripIQ` · `Support` · `Team` · `Security` · `Infra` · `Config`

---

## 🤝 Contributing

Contributions, issues and feature requests are welcome!

1. **Fork** the project
2. Create your feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m "feat: add amazing feature"`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a **Pull Request**

---

## 📄 License

Distributed under the **<!-- TODO: choose a license, e.g. MIT -->** License. See `LICENSE` for more information.

---

<div align="center">

### Built with ❤️ in India for Instagram creators

⭐ **If you like this project, give it a star!** ⭐

</div>
