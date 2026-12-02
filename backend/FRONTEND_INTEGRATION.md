# DripLink Frontend Integration Guide

This document is the **only file** you need to connect the frontend to the backend.
No backend source code reading required.

---

## Base URL

| Environment | Base URL |
|---|---|
| Local dev | `http://localhost:3001/v1` |
| Production | `https://api.driplink.in/v1` |

---

## Authentication

All protected endpoints require a Supabase JWT in the `Authorization` header.

```
Authorization: Bearer <supabase_access_token>
```

Obtain the token from the Supabase client after sign-in:

```ts
const { data: { session } } = await supabase.auth.getSession()
const token = session?.access_token  // Pass this as Bearer token
```

Tokens expire after 1 hour. Use `supabase.auth.onAuthStateChange` to refresh them. The backend validates them directly against `SUPABASE_JWT_SECRET` — no extra round-trip needed.

---

## Standard Response Envelope

**Success:**
```json
{
  "success": true,
  "data": { ... },
  "message": "Optional human-readable message"
}
```

**Error:**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable description",
    "details": { "field": ["error message"] }
  }
}
```

### Common Error Codes

| Code | HTTP | Meaning |
|---|---|---|
| `VALIDATION_ERROR` | 422 | Request body / query failed Zod schema |
| `UNAUTHORIZED` | 401 | Missing or expired token |
| `FORBIDDEN` | 403 | Authenticated but insufficient permissions |
| `PLAN_UPGRADE_REQUIRED` | 403 | Feature locked behind a higher plan |
| `NOT_FOUND` | 404 | Resource not found or not owned by user |
| `CONFLICT` | 409 | Duplicate (keyword already exists, slug taken, etc.) |
| `RATE_LIMITED` | 429 | Too many requests |
| `INTERNAL_ERROR` | 500 | Unexpected server error |

---

## Pagination

All list endpoints accept:

```
GET /resource?page=1&limit=20
```

Response:
```json
{
  "success": true,
  "data": {
    "data": [...],
    "meta": {
      "page": 1,
      "limit": 20,
      "total": 84,
      "totalPages": 5,
      "hasNext": true,
      "hasPrev": false
    }
  }
}
```

---

## Plan Upgrade Error Handling

When a feature is gated, the API returns:

```json
{
  "success": false,
  "error": {
    "code": "PLAN_UPGRADE_REQUIRED",
    "message": "This feature requires the creator_pro plan or higher.",
    "details": {
      "currentPlan": "creator",
      "requiredPlan": "creator_pro"
    }
  }
}
```

Use `error.details.requiredPlan` to show the correct upgrade CTA.

---

## Endpoints

---

### Profile

#### GET /profile/me
Returns the authenticated user's profile.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "display_name": "Priya Sharma",
    "email": "priya@example.com",
    "avatar_url": null,
    "plan": "creator_pro",
    "plan_activated_at": "2024-11-01T00:00:00.000Z",
    "plan_renews_at": "2024-12-01T00:00:00.000Z",
    "has_chosen_plan": true,
    "language": "en",
    "website": "https://priya.in",
    "created_at": "2024-10-01T00:00:00.000Z",
    "updated_at": "2024-11-01T00:00:00.000Z"
  }
}
```

#### PATCH /profile/me
Update display name, avatar, or website.

**Body:**
```json
{
  "display_name": "Priya Sharma",
  "website": "https://priya.in",
  "avatar_url": "https://cdn.example.com/avatar.jpg"
}
```
All fields optional.

#### DELETE /profile/me
Permanently deletes the account and all data. Returns `204 No Content`.

#### GET /profile/usage
Current month usage vs plan limits.

**Response:**
```json
{
  "success": true,
  "data": {
    "month": "2024-11",
    "plan": "creator_pro",
    "limits": {
      "maxDmsPerMonth": 20000,
      "maxAiRepliesPerMonth": 500,
      "maxTriggers": 20,
      "maxIgAccounts": 1
    },
    "usage": {
      "dms_sent": 1240,
      "ai_replies_sent": 32,
      "leads_captured": 89,
      "active_triggers": 7,
      "ig_accounts": 1
    }
  }
}
```

#### PATCH /profile/language
```json
{ "language": "hi" }
```
Values: `en`, `hi`, `ta`, `te`, `bn`

#### PATCH /profile/plan
Update plan after payment (normally called by webhook — use for dev/demo only).
```json
{
  "plan": "creator_pro",
  "plan_renews_at": "2025-01-01T00:00:00.000Z"
}
```

#### POST /profile/onboarding/complete
Called at end of onboarding to set the chosen plan.
```json
{ "plan": "creator" }
```

---

### Notifications

#### GET /notifications/preferences
#### PATCH /notifications/preferences
```json
{
  "weekly_digest": true,
  "new_lead": true,
  "queue_alert": false,
  "ai_review_needed": true,
  "payment_receipt": true
}
```
All fields optional.

---

### Billing

#### GET /billing/invoices?page=1&limit=20
Returns paginated invoice history.

**Invoice object:**
```json
{
  "id": "uuid",
  "plan": "creator_pro",
  "amount": 199900,
  "currency": "INR",
  "status": "paid",
  "provider": "razorpay",
  "provider_payment_id": "pay_xxxxx",
  "period_start": "2024-11-01T00:00:00.000Z",
  "period_end": "2024-12-01T00:00:00.000Z",
  "created_at": "2024-11-01T00:00:00.000Z"
}
```
`amount` is in paise (divide by 100 for INR display).

---

### Instagram Accounts

#### GET /instagram/accounts
Returns all connected Instagram accounts for the user.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "ig_user_id": "17841400000000000",
      "ig_username": "priyacreates",
      "follower_count": 52000,
      "is_primary": true,
      "token_expires_at": "2025-01-15T00:00:00.000Z",
      "connected_at": "2024-10-15T00:00:00.000Z"
    }
  ]
}
```

#### GET /instagram/oauth/url
Get the Meta OAuth URL to redirect the user to for Instagram Business login.

**Response:**
```json
{
  "success": true,
  "data": { "url": "https://www.facebook.com/v20.0/dialog/oauth?..." }
}
```
Redirect the user's browser to this URL.

#### GET /instagram/oauth/callback
Meta redirects here after user grants permission. Handled server-side.
Query params: `code`, `state` (userId), `error` (on denial).

#### POST /instagram/accounts
Connect via direct credentials (dev/demo flows).

**Body:**
```json
{
  "ig_username": "priyacreates",
  "ig_user_id": "17841400000000000",
  "follower_count": 52000
}
```

#### PATCH /instagram/accounts/:accountId
```json
{
  "follower_count": 53200,
  "is_primary": true
}
```

#### DELETE /instagram/accounts/:accountId
Disconnects the account. Returns `204`.

---

### Automations

> Requires `dm_starter` plan or higher.

#### GET /automations?page=1&limit=20&status=active

**Automation object:**
```json
{
  "id": "uuid",
  "ig_account_id": "uuid",
  "keyword": "LINK",
  "post_ref": "Reel: How I grew 50K followers",
  "post_type": "Reel",
  "message_template": "Hey {name}! Here's the link you asked for 👉 https://...",
  "follower_gate": "everyone",
  "status": "active",
  "dms_sent": 1240,
  "queue_remaining": 3,
  "created_at": "...",
  "updated_at": "..."
}
```

#### GET /automations/:id

#### POST /automations
```json
{
  "keyword": "LINK",
  "post_ref": "Reel: How I grew 50K followers",
  "post_type": "Reel",
  "message_template": "Hey {name}! Here's the link 👉 https://...",
  "follower_gate": "everyone",
  "ig_account_id": "uuid"
}
```
- `keyword`: Single word, no spaces, auto-uppercased
- `post_type`: `Reel` | `Post` | `Story` | `Carousel`
- `follower_gate`: `everyone` | `followers_only` | `non_followers_only`
- `message_template`: Use `{name}` for personalization

#### PATCH /automations/:id
Same fields as POST, all optional.

#### POST /automations/:id/toggle
Toggles between `active` and `paused`. Returns the updated automation.

#### POST /automations/:id/duplicate
Creates a copy with keyword appended `_COPY`. Returns the new automation.

#### GET /automations/:id/stats
```json
{
  "success": true,
  "data": {
    "dmsSent": 1240,
    "linkClicks": 389,
    "leadsCapd": 47
  }
}
```

#### DELETE /automations/:id
Soft-deletes (sets status to `archived`). Returns `204`.

---

### Leads

> Requires `link_pro` plan or higher.

#### GET /leads?page=1&limit=20&status=new&search=priya

#### GET /leads/summary
```json
{
  "success": true,
  "data": {
    "total": 312,
    "new": 145,
    "contacted": 122,
    "converted": 45,
    "conversionRate": 14
  }
}
```

#### GET /leads/export?status=new
Downloads a CSV file directly. Set `Content-Type: text/csv`.

#### POST /leads
Called by bio page lead gate form. No plan restriction on this endpoint itself (gate is on viewing leads).
```json
{
  "email": "follower@example.com",
  "name": "Anjali",
  "phone": "+919876543210",
  "source_keyword": "LINK",
  "source_post": "Reel about morning routine",
  "ig_account_id": "uuid",
  "automation_id": "uuid"
}
```

#### PATCH /leads/:id
```json
{
  "status": "contacted",
  "notes": "Sent email on Nov 5"
}
```

#### DELETE /leads/:id
Returns `204`.

---

### Analytics

> `dm_starter`+: overview + timeline  
> `creator`+: top-posts + traffic-sources

#### GET /analytics/overview
```json
{
  "success": true,
  "data": {
    "dmsSent": 8432,
    "clicks": 2109,
    "leads": 312,
    "aiReplies": 89,
    "conversionRate": 3.7,
    "clickThroughRate": 25.0
  }
}
```

#### GET /analytics/timeline?range=14d
`range`: `7d` | `14d` | `30d` | `90d`

```json
{
  "success": true,
  "data": [
    { "date": "2024-11-01", "dms": 234, "clicks": 89, "leads": 12, "ai_replies": 5 },
    ...
  ]
}
```

#### GET /analytics/top-posts?limit=10
```json
{
  "success": true,
  "data": [
    { "post_ref": "Reel: 50K growth", "dms": 890, "leads": 45, "clicks": 230 },
    ...
  ]
}
```

#### GET /analytics/traffic-sources
```json
{
  "success": true,
  "data": [
    { "type": "Reel", "count": 12, "percentage": 60 },
    { "type": "Story", "count": 5, "percentage": 25 },
    { "type": "Post", "count": 3, "percentage": 15 }
  ]
}
```

#### POST /analytics/events
Track an event server-side.
```json
{
  "event_type": "link_click",
  "automation_id": "uuid",
  "post_ref": "Reel: morning routine",
  "ig_account_id": "uuid",
  "metadata": { "link_label": "My Preset Pack" }
}
```
`event_type`: `dm_sent` | `link_click` | `lead_captured` | `ai_reply`

---

### AI Concierge

> Requires `creator_pro` or `agency` plan.

#### GET /ai/knowledge-base
Returns the saved FAQ content or `null` if not set up yet.

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "faq_content": "Q: What camera do you use?\nA: Sony A7IV\n\nQ: ...",
    "tone": "friendly",
    "ai_enabled": true,
    "updated_at": "..."
  }
}
```

#### PUT /ai/knowledge-base
Create or replace the knowledge base. Use `Q:` / `A:` format with blank lines between entries.

```json
{
  "faq_content": "Q: What camera do you use?\nA: Sony A7IV\n\nQ: What editing app?\nA: Lightroom Mobile",
  "tone": "friendly",
  "ai_enabled": true
}
```
`tone`: `formal` | `friendly` | `regional`

#### PATCH /ai/settings
```json
{
  "ai_enabled": false,
  "tone": "regional"
}
```

#### POST /ai/test-reply
Test the AI against a sample question.

**Body:**
```json
{ "question": "What camera do you use?" }
```

**Response:**
```json
{
  "success": true,
  "data": {
    "reply": "I shoot with a Sony A7IV! 📸",
    "matched": true
  }
}
```
`matched: false` means the question wasn't in the knowledge base.

#### GET /ai/conversations?page=1&limit=20&status=needs_review
`status`: `replied` | `needs_review` | `pending`

**Conversation object:**
```json
{
  "id": "uuid",
  "follower_ig_user_id": "123456",
  "follower_username": "anjali.creates",
  "last_message": "What editing app do you use?",
  "ai_reply": "I use Lightroom Mobile! 🎨",
  "status": "replied",
  "created_at": "...",
  "updated_at": "..."
}
```

#### POST /ai/conversations/:id/reply
Send a manual reply to a conversation flagged as `needs_review`.
```json
{ "reply": "Hey! I use Lightroom Mobile for editing 🎨" }
```

#### GET /ai/usage
```json
{
  "success": true,
  "data": { "used": 89, "limit": 500, "remaining": 411 }
}
```

---

### Bio Page

> Link-in-Bio requires `link_pro`, `creator`, `creator_pro`, or `agency` plan.  
> DM Starter does NOT include bio page.

#### GET /bio
Returns the user's bio page and all links.

```json
{
  "success": true,
  "data": {
    "page": {
      "id": "uuid",
      "slug": "priyacreates",
      "display_name": "Priya Sharma",
      "bio": "Creator | Photographer | Lightroom Presets",
      "avatar_url": "https://...",
      "theme": "minimal",
      "custom_domain": null,
      "lead_gate_enabled": false,
      "remove_branding": false,
      "is_published": true
    },
    "links": [
      {
        "id": "uuid",
        "label": "My Lightroom Presets",
        "url": "https://gumroad.com/...",
        "is_active": true,
        "position": 0,
        "click_count": 234
      }
    ]
  }
}
```

#### GET /bio/public/:slug
Public endpoint — no auth required. Returns published page + active links only.
Used to render the public bio page.

#### PUT /bio
Create or update bio page settings.
```json
{
  "slug": "priyacreates",
  "display_name": "Priya Sharma",
  "bio": "Creator | Photographer",
  "avatar_url": "https://cdn.example.com/avatar.jpg",
  "theme": "minimal",
  "lead_gate_enabled": true,
  "remove_branding": false,
  "is_published": true
}
```
`theme`: `minimal` | `bold` | `dark` | `warm`
All fields optional on update.

#### POST /bio/links
```json
{
  "label": "My Lightroom Presets",
  "url": "https://gumroad.com/l/presets",
  "is_active": true
}
```

#### PATCH /bio/links/:linkId
```json
{
  "label": "Updated Label",
  "url": "https://new-url.com",
  "is_active": false
}
```

#### POST /bio/links/reorder
Provide all link IDs in the desired display order.
```json
{ "ordered_ids": ["uuid-3", "uuid-1", "uuid-2"] }
```

#### DELETE /bio/links/:linkId
Returns `204`.

#### POST /bio/public/link-click/:linkId
Call this client-side when a visitor clicks a bio link (to record click count). No auth required.

---

### Comments

> Requires `creator_pro` or `agency` plan.

#### GET /comments?page=1&limit=20&type=purchase_intent&search=price
`type`: `keyword` | `purchase_intent` | `spam` | `positive` | `question` | `neutral`

**Comment object:**
```json
{
  "id": "uuid",
  "commenter_username": "anjali.creates",
  "comment_text": "How much does the preset pack cost?",
  "post_ref": "123456789",
  "comment_type": "purchase_intent",
  "is_liked": false,
  "is_hidden": false,
  "dm_triggered": true,
  "received_at": "..."
}
```

#### GET /comments/summary
Today's comment counts by type.
```json
{
  "success": true,
  "data": {
    "total": 89,
    "keyword": 34,
    "purchase_intent": 12,
    "spam": 8,
    "positive": 22
  }
}
```

#### POST /comments/:id/like
Likes the comment on Instagram. Returns the updated comment.

#### POST /comments/:id/hide
Hides the comment on Instagram. Returns `204`.

#### POST /comments/:id/trigger-dm
Manually trigger an AutoDM for a specific comment.
```json
{ "success": true, "data": { "queued": true } }
```

#### GET /comments/rules?page=1&limit=20
#### POST /comments/rules
```json
{
  "trigger_type": "spam",
  "action_type": "hide",
  "description": "Auto-hide spam comments"
}
```

#### PATCH /comments/rules/:ruleId
```json
{ "is_active": false }
```

#### DELETE /comments/rules/:ruleId
Returns `204`.

---

### Brand Reports

> Requires `creator_pro` or `agency` plan.  
> White-label reports require `agency` plan.

#### GET /reports?page=1&limit=20

**Report object:**
```json
{
  "id": "uuid",
  "campaign_name": "Mamaearth Nov Campaign",
  "brand_name": "Mamaearth",
  "post_ref": "Reel: Skincare routine",
  "date_range_start": "2024-11-01T00:00:00.000Z",
  "date_range_end": "2024-11-30T00:00:00.000Z",
  "dms_sent": 3240,
  "link_clicks": 890,
  "leads_captured": 145,
  "purchases": 23,
  "pdf_url": null,
  "is_white_label": false,
  "created_at": "..."
}
```

#### POST /reports
```json
{
  "campaign_name": "Mamaearth Nov Campaign",
  "brand_name": "Mamaearth",
  "post_ref": "Reel: Skincare routine",
  "date_range_start": "2024-11-01T00:00:00.000Z",
  "date_range_end": "2024-11-30T00:00:00.000Z",
  "is_white_label": false
}
```
`dms_sent`, `link_clicks`, `leads_captured`, `purchases` are auto-computed from analytics if omitted.

#### GET /reports/:id

#### POST /reports/:id/share
Returns a shareable URL.
```json
{ "success": true, "data": { "url": "https://driplink.in/reports/uuid" } }
```

#### DELETE /reports/:id
Returns `204`.

---

## Webhooks (Server → Server)

These are called by external services — not by the frontend.

### Meta Instagram Webhook
- **Verification:** `GET /v1/webhooks/meta?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...`
- **Events:** `POST /v1/webhooks/meta`

Register in Meta App Dashboard → Webhooks → Instagram subscriptions:
- `comments` — triggers AutoDM + comment classification
- `messages` — triggers AI Concierge

### Razorpay Webhook
`POST /v1/webhooks/razorpay`  
Register in Razorpay Dashboard → Webhooks.  
Events handled: `payment.captured`, `subscription.activated`

Pass `user_id` and `plan` in Razorpay payment `notes` when creating the order:
```js
const order = await razorpay.orders.create({
  amount: 199900,
  currency: 'INR',
  notes: {
    user_id: supabase.auth.user().id,
    plan: 'creator_pro'
  }
})
```

### Stripe Webhook
`POST /v1/webhooks/stripe`  
Used for international (USD) subscriptions.

---

## Authentication Flow

```
1. User signs in via Supabase Auth (Google OAuth / Magic Link)
   ↓
2. Frontend gets session.access_token from supabase.auth.getSession()
   ↓
3. Frontend calls POST /v1/profile/onboarding/complete with chosen plan
   ↓
4. User is redirected to /dashboard
   ↓
5. Every API call includes: Authorization: Bearer <access_token>
   ↓
6. Token auto-refreshes via supabase.auth.onAuthStateChange
```

---

## File Uploads

Currently no file upload endpoints exist — avatar URLs are passed as external CDN URLs.  
For future avatar upload support, `POST /v1/profile/avatar` will accept `multipart/form-data`.

---

## Health Check

`GET /health` (no auth required)

```json
{
  "status": "ok",
  "version": "1.0.0",
  "env": "production",
  "timestamp": "2024-11-01T12:00:00.000Z"
}
```

Use this for uptime monitoring and load balancer health checks.
