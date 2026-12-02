import nodemailer from "nodemailer";
import { config } from "../../config/index";
import { logger } from "../../config/logger";

interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

// Lazy-initialised transporter
let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter {
  if (transporter) return transporter;

  transporter = nodemailer.createTransport({
    host: config.email.host,
    port: config.email.port,
    secure: config.email.secure,
    auth: { user: config.email.user, pass: config.email.pass },
  });

  return transporter;
}

async function sendEmail(payload: EmailPayload): Promise<boolean> {
  if (!config.email.pass) {
    logger.warn({ to: payload.to, subject: payload.subject }, "Email not sent — SMTP not configured");
    return false;
  }

  try {
    await getTransporter().sendMail({
      from: `"${config.email.fromName}" <${config.email.from}>`,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      text: payload.text ?? payload.html.replace(/<[^>]+>/g, ""),
    });

    logger.info({ to: payload.to, subject: payload.subject }, "Email sent");
    return true;
  } catch (err) {
    logger.error({ err, to: payload.to, subject: payload.subject }, "Email send failed");
    return false;
  }
}

// ── Base HTML wrapper (dark themed to match DripLink) ─────────────────────────
function baseTemplate(content: string): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
           background: #0A0A0F; color: #E8E8F0; margin: 0; padding: 0; }
    .container { max-width: 560px; margin: 0 auto; padding: 40px 24px; }
    .logo { font-size: 20px; font-weight: 700; color: #7C5CFC; margin-bottom: 32px; }
    .card { background: #12121A; border: 1px solid #1E1E2E; border-radius: 12px; padding: 32px; }
    h1 { font-size: 22px; font-weight: 700; margin: 0 0 12px; color: #FFFFFF; }
    p { font-size: 14px; line-height: 1.6; color: #9898B0; margin: 0 0 16px; }
    .btn { display: inline-block; padding: 12px 24px; background: #7C5CFC;
           color: #FFFFFF !important; border-radius: 8px; text-decoration: none;
           font-weight: 600; font-size: 14px; margin: 8px 0; }
    .btn-outline { background: transparent; border: 1px solid #7C5CFC; color: #7C5CFC !important; }
    .divider { border: none; border-top: 1px solid #1E1E2E; margin: 24px 0; }
    .footer { font-size: 12px; color: #5A5A7A; text-align: center; margin-top: 32px; }
    .stat { display: inline-block; text-align: center; padding: 16px; }
    .stat-value { font-size: 28px; font-weight: 700; color: #FFFFFF; }
    .stat-label { font-size: 12px; color: #9898B0; margin-top: 4px; }
    .highlight { color: #7C5CFC; font-weight: 600; }
    .warning { color: #FFB547; }
    .success { color: #22D07A; }
    .danger { color: #FF4D8F; }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">✦ DripLink</div>
    <div class="card">
      ${content}
    </div>
    <div class="footer">
      <p>DripLink · India's #1 Instagram AutoDM Platform</p>
      <p>You're receiving this because you have an account at driplink.in</p>
    </div>
  </div>
</body>
</html>`;
}

// ── Email Templates ───────────────────────────────────────────────────────────

export const emailService = {
  async sendWelcome(to: string, displayName: string): Promise<void> {
    await sendEmail({
      to,
      subject: "Welcome to DripLink! 🚀",
      html: baseTemplate(`
        <h1>Welcome, ${displayName}! 🎉</h1>
        <p>You've joined India's most powerful Instagram AutoDM platform. Let's help you convert comments into customers — automatically.</p>
        <a href="${config.frontendUrl}/dashboard" class="btn">Go to Dashboard →</a>
        <hr class="divider" />
        <p style="font-size:13px;"><strong style="color:#FFF">Quick start:</strong></p>
        <p>1. Connect your Instagram Business account</p>
        <p>2. Create your first keyword trigger (e.g., LINK)</p>
        <p>3. Watch the DMs flow in automatically</p>
      `),
    });
  },

  async sendPaymentConfirmation(
    to: string,
    displayName: string,
    plan: string,
    amount: number,
    currency: string,
    invoiceId: string
  ): Promise<void> {
    const symbol = currency === "INR" ? "₹" : "$";
    const displayAmount = currency === "INR" ? amount / 100 : (amount / 100).toFixed(2);

    await sendEmail({
      to,
      subject: `Payment confirmed — ${plan} plan activated ✓`,
      html: baseTemplate(`
        <h1>Payment Confirmed ✓</h1>
        <p>Hi ${displayName}, your <span class="highlight">${plan}</span> plan is now active.</p>
        <div style="background:#0A0A0F;border-radius:8px;padding:20px;margin:16px 0;text-align:center;">
          <div class="stat-value">${symbol}${displayAmount}</div>
          <div class="stat-label">${plan} · ${currency}</div>
        </div>
        <p class="success">✓ Subscription activated successfully</p>
        <a href="${config.frontendUrl}/dashboard/settings?tab=billing" class="btn">View Invoice</a>
        <p style="font-size:12px;color:#5A5A7A;margin-top:16px;">Invoice ID: ${invoiceId}</p>
      `),
    });
  },

  async sendPaymentFailed(
    to: string,
    displayName: string,
    plan: string,
    amount: number,
    currency: string,
    retryUrl: string
  ): Promise<void> {
    const symbol = currency === "INR" ? "₹" : "$";
    await sendEmail({
      to,
      subject: "Payment failed — action required",
      html: baseTemplate(`
        <h1 class="danger">Payment Failed ⚠</h1>
        <p>Hi ${displayName}, your payment of <span class="warning">${symbol}${amount / 100}</span> for the <strong style="color:#FFF">${plan}</strong> plan could not be processed.</p>
        <p>Your subscription features may be interrupted. Please update your payment method and retry.</p>
        <a href="${retryUrl}" class="btn">Retry Payment →</a>
        <hr class="divider" />
        <p style="font-size:13px;">Common reasons: insufficient funds, expired card, bank block. Contact your bank or try a different payment method.</p>
      `),
    });
  },

  async sendAbandonedCheckout(
    to: string,
    displayName: string,
    plan: string,
    resumeUrl: string,
    attemptNumber: number
  ): Promise<void> {
    const urgencyMessages = [
      "You left something behind!",
      "Still interested in upgrading?",
      "Last reminder — your checkout is waiting",
      "Final notice — upgrade offer expiring",
    ];
    const subject = urgencyMessages[Math.min(attemptNumber - 1, 3)];

    await sendEmail({
      to,
      subject: `${subject} 💜`,
      html: baseTemplate(`
        <h1>${subject}</h1>
        <p>Hi ${displayName}, you started upgrading to <span class="highlight">${plan}</span> but didn't complete the payment.</p>
        <p>Your progress is saved — pick up right where you left off:</p>
        <a href="${resumeUrl}" class="btn">Complete Upgrade →</a>
        <hr class="divider" />
        <p style="font-size:13px;color:#5A5A7A;">With ${plan}, you unlock more AutoDM triggers, AI replies, and advanced analytics. Don't leave growth on the table.</p>
      `),
    });
  },

  async sendSubscriptionRenewalReminder(
    to: string,
    displayName: string,
    plan: string,
    renewsAt: Date,
    amount: number,
    currency: string
  ): Promise<void> {
    const symbol = currency === "INR" ? "₹" : "$";
    const daysUntil = Math.ceil((renewsAt.getTime() - Date.now()) / 86_400_000);

    await sendEmail({
      to,
      subject: `Your ${plan} subscription renews in ${daysUntil} day${daysUntil !== 1 ? "s" : ""}`,
      html: baseTemplate(`
        <h1>Subscription Renewing Soon</h1>
        <p>Hi ${displayName}, your <span class="highlight">${plan}</span> subscription will automatically renew on <strong style="color:#FFF">${renewsAt.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</strong>.</p>
        <div style="background:#0A0A0F;border-radius:8px;padding:16px;margin:16px 0;">
          <p style="margin:0;"><strong style="color:#FFF">Amount:</strong> <span class="highlight">${symbol}${amount / 100}</span></p>
          <p style="margin:8px 0 0;"><strong style="color:#FFF">Plan:</strong> ${plan}</p>
        </div>
        <a href="${config.frontendUrl}/dashboard/settings?tab=billing" class="btn">Manage Subscription</a>
      `),
    });
  },

  async sendReferralReward(
    to: string,
    displayName: string,
    referredName: string,
    freeMonthsTotal: number
  ): Promise<void> {
    await sendEmail({
      to,
      subject: `🎉 You earned a free month! ${referredName} just subscribed`,
      html: baseTemplate(`
        <h1>You Earned a Free Month! 🎉</h1>
        <p>Great news, ${displayName}! <strong style="color:#FFF">${referredName}</strong> just became a paying DripLink subscriber using your referral link.</p>
        <div style="background:#0A0A0F;border-radius:8px;padding:20px;margin:16px 0;text-align:center;">
          <div class="stat-value success">+${freeMonthsTotal}</div>
          <div class="stat-label">Free month${freeMonthsTotal !== 1 ? "s" : ""} earned</div>
        </div>
        <p>Your next billing cycle will automatically include this credit.</p>
        <a href="${config.frontendUrl}/dashboard/settings?tab=referral" class="btn">View Referrals →</a>
      `),
    });
  },

  async sendInviteTeamMember(
    to: string,
    inviterName: string,
    workspaceName: string,
    role: string,
    acceptUrl: string
  ): Promise<void> {
    await sendEmail({
      to,
      subject: `${inviterName} invited you to join ${workspaceName} on DripLink`,
      html: baseTemplate(`
        <h1>You've Been Invited!</h1>
        <p><strong style="color:#FFF">${inviterName}</strong> has invited you to join the <span class="highlight">${workspaceName}</span> workspace on DripLink as a <strong style="color:#FFF">${role}</strong>.</p>
        <a href="${acceptUrl}" class="btn">Accept Invitation →</a>
        <p style="font-size:13px;margin-top:16px;">This invitation expires in 72 hours.</p>
      `),
    });
  },

  async sendSupportTicketConfirmation(
    to: string,
    displayName: string,
    ticketId: string,
    subject: string
  ): Promise<void> {
    await sendEmail({
      to,
      subject: `Support ticket received — #${ticketId.slice(0, 8)}`,
      html: baseTemplate(`
        <h1>We Got Your Request</h1>
        <p>Hi ${displayName}, we've received your support request and will respond within 24 hours.</p>
        <div style="background:#0A0A0F;border-radius:8px;padding:16px;margin:16px 0;">
          <p style="margin:0;"><strong style="color:#FFF">Ticket:</strong> #${ticketId.slice(0, 8)}</p>
          <p style="margin:8px 0 0;"><strong style="color:#FFF">Subject:</strong> ${subject}</p>
        </div>
        <a href="${config.frontendUrl}/dashboard/settings?tab=support" class="btn">View Ticket →</a>
      `),
    });
  },

  async sendSubscriptionExpired(
    to: string,
    displayName: string,
    expiredPlan: string,
    renewUrl: string
  ): Promise<void> {
    await sendEmail({
      to,
      subject: "Your DripLink plan has expired — renew to restore access",
      html: baseTemplate(`
        <h1>Your ${expiredPlan} plan has expired</h1>
        <p>Hi ${displayName}, your subscription wasn't renewed so your account has been moved to the Free plan. Your automations, AI concierge, and analytics are paused.</p>
        <p>All your data is safe — keywords, leads, bio links, and settings are preserved. Renewing restores full access instantly.</p>
        <a href="${renewUrl}" class="btn">Renew My Plan →</a>
      `),
    });
  },

  async sendSupportStatusUpdate(
    to: string,
    displayName: string,
    ticketId: string,
    subject: string,
    newStatus: string,
    statusMessage: string
  ): Promise<void> {
    const statusLabel: Record<string, string> = {
      in_progress: "In Progress",
      resolved:    "Resolved",
      closed:      "Closed",
      wont_fix:    "Won't Fix",
    };

    await sendEmail({
      to,
      subject: `Your ticket #${ticketId.slice(0, 8)} has been updated`,
      html: baseTemplate(`
        <h1>Ticket Update</h1>
        <p>Hi ${displayName}, there's been an update on your support request.</p>
        <div style="background:#0A0A0F;border-radius:8px;padding:16px;margin:16px 0;">
          <p style="margin:0;"><strong style="color:#FFF">Ticket:</strong> #${ticketId.slice(0, 8)}</p>
          <p style="margin:8px 0 0;"><strong style="color:#FFF">Subject:</strong> ${subject}</p>
          <p style="margin:8px 0 0;"><strong style="color:#FFF">Status:</strong> ${statusLabel[newStatus] ?? newStatus}</p>
        </div>
        <p>${statusMessage}</p>
        <a href="${config.frontendUrl}/dashboard/settings?tab=support" class="btn">View Ticket →</a>
      `),
    });
  },

  async sendAdminTicketReply(
    to: string,
    displayName: string,
    ticketId: string,
    subject: string,
    replyBody: string,
    isResolution: boolean
  ): Promise<void> {
    await sendEmail({
      to,
      subject: isResolution
        ? `Your ticket #${ticketId.slice(0, 8)} has been resolved`
        : `New reply on your ticket #${ticketId.slice(0, 8)}`,
      html: baseTemplate(`
        <h1>${isResolution ? "Ticket Resolved" : "New Reply on Your Ticket"}</h1>
        <p>Hi ${displayName}, ${isResolution ? "your support request has been resolved" : "our team has replied to your support request"}.</p>
        <div style="background:#0A0A0F;border-radius:8px;padding:16px;margin:16px 0;">
          <p style="margin:0;"><strong style="color:#FFF">Ticket:</strong> #${ticketId.slice(0, 8)}</p>
          <p style="margin:8px 0 0;"><strong style="color:#FFF">Subject:</strong> ${subject}</p>
        </div>
        <div style="background:#111118;border-left:3px solid #7C3AED;border-radius:4px;padding:16px;margin:16px 0;">
          <p style="margin:0;color:#E2E8F0;line-height:1.6;">${replyBody.replace(/\n/g, "<br>")}</p>
        </div>
        ${isResolution
          ? "<p>If this didn't fully resolve your issue, you can open a new ticket from your settings.</p>"
          : "<p>You can reply or view the full thread in your account settings.</p>"
        }
        <a href="${config.frontendUrl}/dashboard/settings?tab=support" class="btn">
          ${isResolution ? "View Resolution →" : "Reply to Ticket →"}
        </a>
      `),
    });
  },

};
