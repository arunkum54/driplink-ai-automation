import axios from "axios";
import { config } from "../../config/index";
import { logger } from "../../config/logger";

interface WATextMessage {
  to: string;   // E.164 format: +919876543210
  body: string;
}

interface WATemplateMessage {
  to: string;
  templateName: string;
  language: string;
  components?: object[];
}

async function sendViaMeta(to: string, body: string): Promise<boolean> {
  if (!config.whatsapp.phoneNumberId || !config.whatsapp.accessToken) return false;

  try {
    await axios.post(
      `${config.whatsapp.apiUrl}/${config.whatsapp.phoneNumberId}/messages`,
      {
        messaging_product: "whatsapp",
        to: to.replace(/^\+/, ""),
        type: "text",
        text: { body },
      },
      {
        headers: {
          Authorization: `Bearer ${config.whatsapp.accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );
    return true;
  } catch (err: any) {
    logger.error({ err: err?.response?.data, to }, "WhatsApp Meta send failed");
    return false;
  }
}

async function sendViaTwilio(to: string, body: string): Promise<boolean> {
  if (!config.whatsapp.twilioAccountSid) return false;

  try {
    const url = `https://api.twilio.com/2010-04-01/Accounts/${config.whatsapp.twilioAccountSid}/Messages.json`;
    const params = new URLSearchParams({
      From: `whatsapp:${config.whatsapp.twilioWhatsappFrom}`,
      To: `whatsapp:${to}`,
      Body: body,
    });

    await axios.post(url, params.toString(), {
      auth: {
        username: config.whatsapp.twilioAccountSid,
        password: config.whatsapp.twilioAuthToken,
      },
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });
    return true;
  } catch (err: any) {
    logger.error({ err: err?.response?.data, to }, "WhatsApp Twilio send failed");
    return false;
  }
}

async function sendWhatsApp(to: string, body: string): Promise<boolean> {
  if (!to) return false;

  // Normalise number to E.164
  const normalised = to.startsWith("+") ? to : `+${to}`;

  if (config.whatsapp.provider === "twilio") {
    return sendViaTwilio(normalised, body);
  }
  // Default: Meta Cloud API
  const sent = await sendViaMeta(normalised, body);
  if (!sent && config.whatsapp.twilioAccountSid) {
    // Fallback to Twilio
    return sendViaTwilio(normalised, body);
  }
  return sent;
}

// ── Message templates ─────────────────────────────────────────────────────────

export const whatsappService = {
  async sendAbandonedCheckout(
    phone: string,
    displayName: string,
    plan: string,
    resumeUrl: string,
    attemptNumber: number
  ): Promise<boolean> {
    const messages: Record<number, string> = {
      1: `Hi ${displayName}! 👋\n\nYou started upgrading to DripLink *${plan}* but didn't finish.\n\nYour checkout is saved — complete it here:\n${resumeUrl}\n\n_Reply STOP to unsubscribe_`,
      2: `Hey ${displayName} 🙏\n\nJust checking in — your *${plan}* upgrade is still waiting!\n\nWith ${plan} you get more AutoDM triggers, AI replies, and analytics.\n\n👉 ${resumeUrl}`,
      3: `Last reminder, ${displayName}!\n\nYour DripLink *${plan}* checkout expires soon. Don't miss out on automated Instagram growth.\n\n✅ ${resumeUrl}`,
    };

    const body = messages[Math.min(attemptNumber, 3)];
    const sent = await sendWhatsApp(phone, body);
    if (sent) logger.info({ phone, plan, attempt: attemptNumber }, "WA abandoned checkout sent");
    return sent;
  },

  async sendPaymentFailed(
    phone: string,
    displayName: string,
    plan: string,
    amount: number,
    currency: string,
    retryUrl: string
  ): Promise<boolean> {
    const symbol = currency === "INR" ? "₹" : "$";
    const body = `Hi ${displayName} ⚠️\n\nYour payment of *${symbol}${amount / 100}* for DripLink *${plan}* failed.\n\nYour AutoDM automations may be paused. Please retry:\n${retryUrl}\n\nNeed help? Reply to this message.`;
    const sent = await sendWhatsApp(phone, body);
    if (sent) logger.info({ phone, plan }, "WA payment failed sent");
    return sent;
  },

  async sendRenewalReminder(
    phone: string,
    displayName: string,
    plan: string,
    renewsAt: Date,
    amount: number,
    currency: string
  ): Promise<boolean> {
    const symbol = currency === "INR" ? "₹" : "$";
    const daysUntil = Math.ceil((renewsAt.getTime() - Date.now()) / 86_400_000);
    const body = `Hi ${displayName}! 📅\n\nYour DripLink *${plan}* subscription renews in *${daysUntil} day${daysUntil !== 1 ? "s" : ""}*.\n\nAmount: *${symbol}${amount / 100}*\n\nManage your subscription: ${config.frontendUrl}/dashboard/settings?tab=billing`;
    const sent = await sendWhatsApp(phone, body);
    if (sent) logger.info({ phone, plan, daysUntil }, "WA renewal reminder sent");
    return sent;
  },

  async sendPaymentConfirmation(
    phone: string,
    displayName: string,
    plan: string,
    amount: number,
    currency: string
  ): Promise<boolean> {
    const symbol = currency === "INR" ? "₹" : "$";
    const body = `✅ Payment confirmed, ${displayName}!\n\nYour DripLink *${plan}* is now active.\nAmount paid: *${symbol}${amount / 100}*\n\nStart automating:\n${config.frontendUrl}/dashboard`;
    const sent = await sendWhatsApp(phone, body);
    if (sent) logger.info({ phone, plan }, "WA payment confirmation sent");
    return sent;
  },

  async sendReferralReward(
    phone: string,
    displayName: string,
    referredName: string
  ): Promise<boolean> {
    const body = `🎉 Congrats ${displayName}!\n\n*${referredName}* just subscribed to DripLink using your referral link.\n\nYou've earned *1 free month* on your subscription! 🎁\n\nKeep sharing to earn more free months:\n${config.frontendUrl}/dashboard/settings?tab=referral`;
    const sent = await sendWhatsApp(phone, body);
    if (sent) logger.info({ phone }, "WA referral reward sent");
    return sent;
  },

  async sendHotLeadAlert(
    phone: string,
    followerUsername: string,
    score: number
  ): Promise<boolean> {
    const body = `🔥 New hot lead from @${followerUsername}!\nScore: ${score}/100\nCheck your DripIQ dashboard for full details.`;
    return sendWhatsApp(phone, body);
  },

   async sendSubscriptionExpired(
    phone: string,
    displayName: string,
    expiredPlan: string,
    renewUrl: string
  ): Promise<boolean> {
    const body =
      `Hi ${displayName}, your DripLink *${expiredPlan}* plan has expired.\n\n` +
      `Your account is now on the Free plan. All your data is safe.\n\n` +
      `Renew now to restore full access:\n${renewUrl}`;
    const sent = await sendWhatsApp(phone, body);
    if (sent) logger.info({ phone }, "WA subscription expired sent");
    return sent;
  },
};
