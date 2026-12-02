# DripLink — Phase 2 Frontend Integration Guide

This document covers **only the new endpoints** added in Phase 2.
For existing endpoints see `FRONTEND_INTEGRATION.md`.

---

## New Base URL Paths

All endpoints share the same base: `http://localhost:3001/v1` (dev) / `https://api.driplink.in/v1` (prod).

---

## Payment Gateway Detection (Country-Based Routing)

**Before showing any checkout UI**, call this to know which gateway to render:

### GET /payments/detect-provider
Auth: Required

```json
{
  "success": true,
  "data": {
    "country": "IN",
    "provider": "razorpay",
    "source": "geoip"
  }
}
```

`provider` is `"razorpay"` for India, `"stripe"` for all other countries.
`source` is `"geoip"` (auto-detected) or `"user"` (from saved billing_country).

---

## Payments

### POST /payments/create-order
Creates a payment order. Returns different data depending on the gateway.

**Body:**
```json
{
  "plan": "creator_pro",
  "coupon_code": "SAVE20",
  "billing_country": "IN"
}
```
`billing_country` is optional — uses GeoIP if omitted. Pass it if user manually selected a country.

**Razorpay Response (India):**
```json
{
  "success": true,
  "data": {
    "provider": "razorpay",
    "orderId": "order_Nxxx",
    "amount": 149900,
    "currency": "INR",
    "country": "IN",
    "razorpayKeyId": "rzp_live_xxx",
    "couponApplied": true,
    "discountAmount": 29980
  }
}
```
Use `orderId`, `amount`, `currency`, `razorpayKeyId` with Razorpay JS SDK.

**Stripe Response (International):**
```json
{
  "success": true,
  "data": {
    "provider": "stripe",
    "orderId": "pi_xxx",
    "amount": 2900,
    "currency": "USD",
    "country": "US",
    "checkoutUrl": "https://checkout.stripe.com/c/pay/cs_live_xxx",
    "couponApplied": false,
    "discountAmount": 0
  }
}
```
Redirect user to `checkoutUrl` for Stripe hosted checkout.

### Frontend Checkout Flow

```ts
// 1. Detect provider
const { data: { provider, country } } = await api.get('/payments/detect-provider')

// 2. Create order
const { data: order } = await api.post('/payments/create-order', { plan, coupon_code, billing_country: country })

if (order.provider === 'razorpay') {
  // 3a. Launch Razorpay SDK
  const rzp = new Razorpay({
    key: order.razorpayKeyId,
    order_id: order.orderId,
    amount: order.amount,
    currency: order.currency,
    handler: async (response) => {
      // 4a. Verify on backend
      await api.post('/payments/verify-razorpay', {
        razorpay_order_id: response.razorpay_order_id,
        razorpay_payment_id: response.razorpay_payment_id,
        razorpay_signature: response.razorpay_signature
      })
      // Plan is now active
    }
  })
  rzp.open()
} else {
  // 3b. Redirect to Stripe
  window.location.href = order.checkoutUrl
}
```

### POST /payments/verify-razorpay
Verify and activate plan after Razorpay success.

**Body:**
```json
{
  "razorpay_order_id": "order_xxx",
  "razorpay_payment_id": "pay_xxx",
  "razorpay_signature": "abc123..."
}
```

**Response:**
```json
{ "success": true, "data": { "activated": true }, "message": "Subscription activated successfully" }
```

### PATCH /payments/subscription/pause
```json
{ "reason": "Taking a break" }
```

### PATCH /payments/subscription/resume
No body required.

### DELETE /payments/subscription
```json
{ "reason": "No longer needed" }
```

### GET /payments/subscription/history
Returns subscription lifecycle events (created, upgraded, paused, etc.)

---

## Coupons (Customer-Facing)

### POST /coupons/validate
Check a coupon before applying at checkout.

**Body:**
```json
{
  "code": "SAVE20",
  "plan": "creator_pro",
  "amount": 149900,
  "country": "IN"
}
```

**Success:**
```json
{
  "success": true,
  "data": {
    "valid": true,
    "coupon_id": "uuid",
    "discount_amount": 29980,
    "coupon_type": "percentage",
    "description": "20% off Creator Pro"
  }
}
```

**Invalid:**
```json
{
  "success": true,
  "data": {
    "valid": false,
    "error": "Coupon not valid for this plan"
  }
}
```

### GET /coupons/available
Active coupons the user can apply (filtered to their current plan).

### GET /coupons/history?page=1&limit=20
User's past coupon redemptions.

---

## Referrals

### GET /referrals/me
Complete referral dashboard data — code, URL, stats, history, share links.

```json
{
  "success": true,
  "data": {
    "referral_code": "AB3XY9Z1",
    "referral_url": "https://driplink.in/?ref=AB3XY9Z1",
    "stats": {
      "total_referrals": 8,
      "successful_referrals": 3,
      "pending_referrals": 5,
      "free_months_earned": 3,
      "free_months_applied": 1
    },
    "referrals": [ ... ],
    "share_links": {
      "whatsapp": "https://wa.me/?text=...",
      "twitter": "https://x.com/intent/tweet?...",
      "linkedin": "https://www.linkedin.com/sharing/...",
      "instagram": "https://driplink.in/?ref=AB3XY9Z1"
    }
  }
}
```

### POST /referrals/track-click
Call this when a visitor lands on the site via referral link. No auth required.

**Body:**
```json
{ "code": "AB3XY9Z1" }
```

**Referral signup flow:**
When a new user signs up, read the ref param from URL and call this during Supabase auth, then call `/referrals/track-click` to link them. The backend automatically links them to the referrer via the `referred_by` field in profiles.

---

## Team (Agency Plan)

### GET /team
List all workspace team members.

**Member object:**
```json
{
  "id": "uuid",
  "email": "teammate@example.com",
  "display_name": "Rahul",
  "role": "member",
  "status": "active",
  "accepted_at": "2024-11-01T00:00:00.000Z"
}
```

### POST /team/invite
```json
{ "email": "teammate@example.com", "role": "member" }
```
`role`: `admin` | `member` | `viewer`

Sends an invite email automatically.

### POST /team/accept
Accept a team invitation using the token from the email link.
```json
{ "token": "uuid-from-email" }
```

### PATCH /team/:memberId/role
```json
{ "role": "admin" }
```

### DELETE /team/:memberId
Remove a team member. Returns `204`.

---

## Support Tickets

### GET /support?page=1&limit=20

### POST /support
```json
{
  "type": "support",
  "subject": "AutoDM not sending for my keyword",
  "description": "I set up the keyword LINK but followers aren't receiving DMs...",
  "priority": "high"
}
```
`type`: `support` | `feature_request` | `bug_report`
`priority`: `low` | `normal` | `high`

Sends a confirmation email automatically.

### GET /support/:id

---

## Admin API (Founder / Super Admin Only)

**Base path:** `/v1/admin`

**Auth header:** `Authorization: Bearer <ADMIN_JWT_TOKEN>` (separate from customer JWT)

---

### Admin Authentication

#### POST /admin/auth/login
```json
{ "email": "founder@driplink.in", "password": "..." }
```

**Response:**
```json
{
  "success": true,
  "data": {
    "token": "eyJ...",
    "expiresAt": "2024-11-02T08:00:00.000Z",
    "admin": { "id": "uuid", "email": "...", "display_name": "Founder", "role": "super_admin" }
  }
}
```

#### POST /admin/auth/logout
Revokes the current session.

#### POST /admin/auth/setup
**One-time use.** Creates the first super admin account.

```json
{
  "email": "founder@driplink.in",
  "password": "strong-password-here",
  "display_name": "Founder",
  "setup_secret": "value-of-ADMIN_SETUP_SECRET-env-var"
}
```

---

### Platform Config

#### GET /admin/config
Returns all platform configuration as key-value pairs.

```json
{
  "success": true,
  "data": {
    "maintenance_mode": { "value": false, "description": "Put platform in maintenance mode" },
    "ai_kill_switch": { "value": false, "description": "Disable all AI features globally" },
    "global_announcement": { "value": null, "description": "Global announcement banner" }
  }
}
```

#### PUT /admin/config/:key
```json
{ "value": true }
```

Toggle maintenance mode: `PUT /admin/config/maintenance_mode` with `{ "value": true }`

#### PATCH /admin/config/bulk
Update multiple keys at once:
```json
{
  "maintenance_mode": false,
  "ai_kill_switch": false,
  "global_announcement": "We're upgrading our infrastructure — brief interruptions expected"
}
```

---

### Customer Management

#### GET /admin/users?page=1&limit=20&search=priya&plan=creator_pro
Query params: `search`, `plan`, `subscription_status`

#### GET /admin/users/:userId
Full customer profile with invoices, usage, Instagram, automations.

#### PATCH /admin/users/:userId
```json
{
  "plan": "creator_pro",
  "subscription_status": "active",
  "free_months_credit": 2,
  "billing_country": "IN"
}
```

#### POST /admin/users/:userId/suspend
```json
{ "reason": "Terms of service violation" }
```

#### POST /admin/users/:userId/reset-usage
```json
{ "month": "2024-11" }
```

---

### Coupon Management

#### GET /admin/coupons?page=1&limit=20&type=percentage&is_active=true&search=SAVE
#### GET /admin/coupons/analytics

#### POST /admin/coupons
```json
{
  "type": "percentage",
  "discount_value": 20,
  "description": "20% off for new users",
  "applicable_plans": ["creator", "creator_pro"],
  "new_users_only": true,
  "total_usage_limit": 100,
  "per_user_limit": 1,
  "expires_at": "2024-12-31T23:59:59.000Z"
}
```
Omit `code` to auto-generate one.

#### POST /admin/coupons/bulk
Generate many single-use codes at once:
```json
{
  "count": 50,
  "template": {
    "type": "percentage",
    "discount_value": 15,
    "expires_at": "2025-01-31T23:59:59.000Z"
  }
}
```

#### PATCH /admin/coupons/:couponId
```json
{ "is_active": false }
```

#### DELETE /admin/coupons/:couponId

---

### Referral Management

#### GET /admin/referrals?page=1&limit=20&status=pending
#### POST /admin/referrals/:referralId/flag-fraud
```json
{ "reason": "Same IP as referrer — possible self-referral" }
```

---

### Financial Dashboard

#### GET /admin/finance/overview
```json
{
  "success": true,
  "data": {
    "mrr_inr": 489700,
    "arr_inr": 5876400,
    "prev_mrr_inr": 421000,
    "mrr_growth_pct": 16,
    "refunds_inr": 14900,
    "failed_payments": 3,
    "razorpay_revenue": 412000,
    "stripe_revenue": 940,
    "revenue_by_plan": {
      "creator_pro": 299800,
      "creator": 119900,
      "agency": 69900
    }
  }
}
```

#### GET /admin/finance/churn
```json
{
  "success": true,
  "data": {
    "cancelled_this_month": 4,
    "total_paid": 89,
    "churn_rate_pct": 4.5
  }
}
```

---

### Infrastructure Monitoring

#### GET /admin/infra/health
```json
{
  "success": true,
  "data": {
    "timestamp": "2024-11-01T12:00:00.000Z",
    "overall": "ok",
    "checks": {
      "database": { "status": "ok", "latencyMs": 12 },
      "redis": { "status": "ok", "latencyMs": 2 },
      "queue": { "status": "ok", "jobs": { "waiting": 0, "active": 1, "completed": 3420, "failed": 0 } }
    }
  }
}
```

#### GET /admin/infra/live
Live metrics from the last 60 seconds:
```json
{
  "success": true,
  "data": {
    "last_minute": { "dms_sent": 12, "leads_captured": 3, "payments_completed": 1 },
    "pending_reminders": 7
  }
}
```

#### GET /admin/infra/scheduler
List cron job status and last run times.

---

### Queue / Error Management

#### GET /admin/queue/failed
List failed background jobs.

#### POST /admin/queue/retry/:jobId
Retry a specific failed job.

---

### AI Prompt Management

#### GET /admin/ai/prompts
List all prompt templates.

#### PUT /admin/ai/prompts
Create or update a prompt template:
```json
{
  "name": "FAQ Reply v2",
  "slug": "faq-reply",
  "category": "ai-concierge",
  "system_prompt": "You are a helpful assistant...",
  "user_template": "Answer this question: {question}",
  "model": "claude-sonnet-4-6",
  "is_active": true
}
```

---

### Audit Logs

#### GET /admin/audit?page=1&limit=50
Every admin action is logged with before/after state, timestamp, and admin identity.

---

## Environment Variables Added

```env
ADMIN_SETUP_SECRET=strong-random-secret

ANTHROPIC_API_KEY=sk-ant-api03-...
ANTHROPIC_MODEL=claude-sonnet-4-6

WHATSAPP_PROVIDER=meta
WHATSAPP_PHONE_NUMBER_ID=your-id
WHATSAPP_ACCESS_TOKEN=your-token
TWILIO_ACCOUNT_SID=ACxxx
TWILIO_AUTH_TOKEN=xxx
TWILIO_WHATSAPP_FROM=+14155238886

STRIPE_PUBLISHABLE_KEY=pk_live_...
FRONTEND_URL=https://driplink.in
```

---

## Migration Steps

Run in Supabase SQL Editor **in order**:

1. `migrations/001_additional_tables.sql` (if not already run)
2. `migrations/002_phase2_tables.sql`

Then restart the API server.
