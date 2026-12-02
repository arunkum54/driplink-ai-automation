# DripLink — Instagram Growth OS for Indian Creators

A complete, production-ready frontend for DripLink: an AutoDM + AI DM Concierge + Smart Link-in-Bio + Analytics platform built for Indian Instagram creators.

This repository contains the **marketing site** and the **creator dashboard** — fully responsive across mobile, tablet, and desktop, with automatic layout switching and no manual toggles.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack) |
| Language | TypeScript |
| Styling | Tailwind CSS v4 |
| State | Zustand (client) + TanStack Query (server cache scaffold) |
| Charts | Recharts |
| Icons | Lucide React |
| Forms | React Hook Form + Zod (scaffolded, ready to wire to a backend) |

## Getting Started

### Prerequisites
- Node.js 18.18+ (Node 20 LTS recommended)
- npm 9+
- A free [Supabase](https://supabase.com) project (for authentication + database)

### 1. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in the Supabase dashboard, paste the contents of `supabase/schema.sql`, and run it. This creates the `profiles` and `instagram_accounts` tables, an auto-create-profile trigger, and Row Level Security policies.
3. Go to **Authentication -> Providers** and confirm **Email** is enabled. To enable **Google** sign-in, toggle it on and paste your Google OAuth Client ID + Secret (create one at [Google Cloud Console](https://console.cloud.google.com/apis/credentials) -> OAuth 2.0 Client ID -> Web application -> add `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback` as an authorized redirect URI).
4. Go to **Authentication -> URL Configuration** and set the Site URL to your deployed URL (use `http://localhost:3000` for local dev), and add `http://localhost:3000/**` under Redirect URLs.
5. Go to **Project Settings -> API** and copy the **Project URL** and **anon public key**.

### 2. Configure environment variables

```bash
cp .env.local.example .env.local
```

Paste your Project URL and anon key into `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key-here
```

Without these set, the app still runs and every page still renders (including `/login`) — but sign-in, sign-up, and Google OAuth will show a clear "Supabase isn't configured yet" message instead of crashing. `/dashboard` also stays unprotected (no redirect to `/login`) until real credentials are present, so the dashboard UI itself stays testable before you finish Supabase setup.

### 3. Install & Run (development)

```bash
npm install
npm run dev
```

Open http://localhost:3000

### Production Build

```bash
npm install
npm run build
npm run start
```

The production build runs static generation for every route — there is no server-side data fetching required for this frontend-only deliverable. All routes pre-render successfully.

### Lint

```bash
npm run lint
```

Lints clean with zero errors and zero warnings.

---

## Project Structure

```
driplink/
├── public/                      # Static assets (favicon, etc.)
├── supabase/
│   └── schema.sql                # Run this in Supabase SQL Editor to create tables + RLS
├── .env.local.example            # Copy to .env.local and fill in your Supabase keys
├── src/
│   ├── proxy.ts                   # Next.js 16 request interceptor: refreshes Supabase
│   │                              #   session + redirects unauthenticated /dashboard visits
│   ├── app/
│   │   ├── page.tsx              # Marketing / landing page
│   │   ├── login/page.tsx        # Single animated sign-in <-> sign-up card
│   │   ├── forgot-password/      # Password reset request flow
│   │   ├── auth/callback/        # OAuth + email-confirmation redirect handler
│   │   ├── layout.tsx            # Root layout + metadata + AuthProvider
│   │   ├── globals.css           # Design tokens, animations, base styles
│   │   └── dashboard/
│   │       ├── page.tsx          # Overview (stats, charts, activity)
│   │       ├── automations/      # AutoDM keyword-trigger rules
│   │       ├── bio/              # Smart Link-in-Bio editor + live preview
│   │       ├── analytics/        # Per-post funnel analytics
│   │       ├── leads/            # Captured leads table
│   │       ├── ai/               # AI DM Concierge (FAQ + conversations)
│   │       ├── reports/          # Brand campaign PDF reports
│   │       ├── comments/         # Unified comment inbox + rules
│   │       └── settings/         # Profile, billing, Instagram, language, security
│   ├── components/
│   │   ├── ui/                   # Reusable primitives: Button, Card, Badge,
│   │   │                         #   Input, Toggle, Avatar, Skeleton, EmptyState,
│   │   │                         #   UpgradeGate, UsageMeter
│   │   ├── auth/                  # AuthCard, AuthSidePanel, AuthProvider, GoogleIcon
│   │   └── dashboard/             # Sidebar, BottomNav, TopBar, StatCard, layout shell
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts          # Browser-side Supabase client (Client Components)
│   │   │   ├── server.ts          # Server-side Supabase client (Server Components/Routes)
│   │   │   └── middleware.ts      # Session refresh + route protection logic
│   │   ├── auth-store.ts          # Zustand store wrapping real Supabase auth state
│   │   ├── utils.ts               # cn(), formatters (currency, numbers, dates)
│   │   ├── plans.ts                # Plan feature/limit gating engine
│   │   ├── mock-data.ts           # Realistic mock data powering dashboard screens
│   │   └── store.ts                # Zustand global UI store (sidebar, demo plan switcher)
│   └── types/
│       └── index.ts                # Shared TypeScript interfaces
├── package.json
├── tsconfig.json
├── next.config.ts
└── README.md
```

---

## Responsive Behavior (No Manual Toggle)

The UI automatically adapts based on viewport width using Tailwind breakpoints — there is no user-facing switch between "mobile mode" and "desktop mode."

- **Mobile (< 1024px):** Bottom tab bar navigation (BottomNav), full-width single-column content, sidebar collapses into a slide-in drawer triggered by a hamburger icon, touch-friendly 44px+ targets, safe-area padding for notches via env(safe-area-inset-*).
- **Tablet (>= 640px, < 1024px):** Grids reflow to 2-column layouts, bottom nav remains for thumb-reachability, larger touch targets retained.
- **Desktop (>= 1024px):** Persistent left sidebar (Sidebar), bottom nav hides, grids expand to 3-6 columns, hover states and keyboard focus rings become primary interaction patterns.

This is implemented purely with CSS breakpoints (sm:, lg:, xl: Tailwind prefixes) and useEffect-based scroll listeners only where animation timing requires it (e.g. navbar blur-on-scroll) — there is no JS-based device detection or user agent sniffing, ensuring it degrades gracefully and stays SEO-friendly.

---

## Design System

All design tokens live in src/app/globals.css as CSS custom properties:

- **Color system:** dark-mode-first palette (--background, --surface, --surface-2/3) with a violet-to-pink accent gradient (--accent, --pink), plus semantic colors for success/warning/danger states.
- **Radii:** consistent --radius, --radius-sm/lg/xl scale.
- **Motion:** fadeIn, slideUp, pulse-glow, and shimmer (skeleton loading) keyframes, all respecting prefers-reduced-motion.
- **Typography:** system font stack tuned for fast loading and native feel on both iOS and Android.

Every interactive component (Button, Input, Toggle, etc.) implements hover, focus-visible, disabled, loading, and error states out of the box.

---

## Authentication

- **Email/password** is the primary sign-up method, backed by real Supabase Auth (`auth.users` + the `profiles` table created by `supabase/schema.sql`).
- **Google OAuth** is offered as a one-click convenience option on the same screen.
- **Instagram** is intentionally *not* a login method — it's a Business API connection made from inside the dashboard (Settings -> Instagram) after the user already has a DripLink account, since Instagram's Graph API OAuth has different scopes than a consumer "Sign in with Instagram" button and the same DripLink account can connect multiple IG accounts (Agency plan: up to 5).
- Sign-in and sign-up live on **one route** (`/login`) as a single animated card (`AuthCard.tsx`) that morphs between modes with Framer Motion — no full page navigation between them. `/login?mode=signup` deep-links straight into signup mode (used by the landing page's "Start free" buttons).
- `proxy.ts` (Next.js 16's request interceptor, replacing the older `middleware.ts` convention) refreshes the Supabase session on every request and redirects unauthenticated visitors away from `/dashboard/*`.
- Responsive shell: full-bleed single-column "app" feel on mobile/tablet, split-screen with a branded side panel on desktop (`AuthSidePanel.tsx`), matching the same breakpoint philosophy as the dashboard itself.

## Pages Included

### Marketing site (/)
Hero with animated typewriter headline, 5-step "how it works" flow, feature grid, full competitor comparison table (vs ManyChat, LinkDM, SuperProfile), dual-currency (INR/USD) pricing toggle with monthly/annual billing, and a closing CTA.

### Dashboard (/dashboard/*)
- **Overview** — key stats, DM performance chart, AI concierge snapshot, active automations table.
- **Automations** — create/toggle/expand AutoDM keyword rules, Meta daily-limit queue indicator.
- **Bio Page** — drag-style link list editor with a live mobile preview frame and theme picker.
- **Analytics** — funnel bar chart, traffic source donut chart, lead conversion line chart, top posts table.
- **Leads** — searchable/filterable captured leads table with CSV export affordance.
- **AI Concierge** — FAQ knowledge-base editor, usage meter, live conversation thread review.
- **Reports** — auto-generated brand campaign report cards with funnel visualization.
- **Comments** — unified comment feed with sentiment/spam/purchase-intent tagging and rule list.
- **Settings** — profile, notifications, billing/plans, Instagram connection, language, security.

---

## Notes on Data

This is a frontend-only deliverable. All data in src/lib/mock-data.ts is realistic mock data standing in for what would come from the DripLink backend (PostgreSQL + Redis/BullMQ per the product documentation). Every component reads from this single source, so wiring up real API calls later means replacing the imports in mock-data.ts consumers with actual fetch/query calls — the UI layer requires no further changes.

## Browser Support

Modern evergreen browsers (Chrome, Safari, Firefox, Edge — last 2 versions). iOS Safari and Chrome on Android are explicitly tested via safe-area and touch-target styling.
