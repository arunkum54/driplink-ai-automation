import { supabaseAdmin } from "../../config/supabase";
import { AppError } from "../../common/utils/errors";
import { logger } from "../../config/logger";
import { config } from "../../config/index";

export class ReferralsService {
  async getMyReferralInfo(userId: string) {
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("referral_code, free_months_credit, referred_by, plan")
      .eq("id", userId)
      .single();

    if (!profile) throw new AppError("Profile not found", 404);

    const referralCode = profile.referral_code;
    const referralUrl = `${config.frontendUrl}/?ref=${referralCode}`;

    const { data: referrals } = await supabaseAdmin
      .from("referrals")
      .select("id, status, conversions, free_months_earned, created_at, converted_at, referred_id")
      .eq("referrer_id", userId)
      .order("created_at", { ascending: false });

    const all = referrals ?? [];
    const successful = all.filter((r) => r.status === "rewarded");
    const pending = all.filter((r) => r.status === "pending");

    return {
      referral_code: referralCode,
      referral_url: referralUrl,
      stats: {
        total_referrals: all.length,
        successful_referrals: successful.length,
        pending_referrals: pending.length,
        free_months_earned: profile.free_months_credit ?? 0,
        free_months_applied: 0,
      },
      referrals: all,
      share_links: {
        whatsapp: `https://wa.me/?text=${encodeURIComponent(`Check out DripLink — India's #1 Instagram AutoDM platform! Use my link: ${referralUrl}`)}`,
        twitter: `https://x.com/intent/tweet?text=${encodeURIComponent(`Just started using @DripLinkIn for Instagram automation! 🚀 Try it free: ${referralUrl}`)}`,
        linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(referralUrl)}`,
        instagram: referralUrl,
      },
    };
  }

  async trackReferralClick(referralCode: string, ip: string, userAgent: string): Promise<void> {
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("referral_code", referralCode.toUpperCase())
      .single();

    if (!profile) return;

    const { data: existing } = await supabaseAdmin
      .from("referrals")
      .select("id, clicks")
      .eq("referrer_id", profile.id)
      .is("referred_id", null)
      .single();

    if (existing) {
      await supabaseAdmin
        .from("referrals")
        .update({ clicks: existing.clicks + 1 })
        .eq("id", existing.id);

      await supabaseAdmin.from("referral_events").insert({
        referral_id: existing.id,
        event_type: "click",
        ip_address: ip,
        user_agent: userAgent,
        metadata: {},
      });
    } else {
      const { data: newReferral } = await supabaseAdmin
        .from("referrals")
        .insert({
          referrer_id: profile.id,
          referral_code: referralCode.toUpperCase(),
          clicks: 1,
          status: "pending",
          referrer_ip: ip,
        })
        .select()
        .single();

      if (newReferral) {
        await supabaseAdmin.from("referral_events").insert({
          referral_id: newReferral.id,
          event_type: "click",
          ip_address: ip,
          user_agent: userAgent,
          metadata: {},
        });
      }
    }
  }

  async linkReferredUser(newUserId: string, referralCode: string, ip: string): Promise<void> {
    if (!referralCode) return;

    const { data: referrer } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("referral_code", referralCode.toUpperCase())
      .single();

    if (!referrer) {
      logger.warn({ referralCode }, "Referral code not found");
      return;
    }

    // Self-referral guard
    if (referrer.id === newUserId) {
      logger.warn({ userId: newUserId }, "Self-referral attempt blocked");
      return;
    }

    // Check if this IP was also the referrer's IP (fraud signal)
    const { data: referralRecord } = await supabaseAdmin
      .from("referrals")
      .select("id, referrer_ip, signups")
      .eq("referrer_id", referrer.id)
      .single();

    const isSameIp = referralRecord?.referrer_ip && referralRecord.referrer_ip === ip;

    // Link the new user
    await supabaseAdmin
      .from("profiles")
      .update({ referred_by: referrer.id })
      .eq("id", newUserId);

    if (referralRecord) {
      await supabaseAdmin
        .from("referrals")
        .update({
          referred_id: newUserId,
          signups: (referralRecord.signups ?? 0) + 1,
          referred_ip: ip,
          // DB trigger will auto-flag if same IP
        })
        .eq("id", referralRecord.id);

      await supabaseAdmin.from("referral_events").insert({
        referral_id: referralRecord.id,
        event_type: "signup",
        ip_address: ip,
        metadata: { new_user_id: newUserId, same_ip: isSameIp },
      });

      if (isSameIp) {
        logger.warn({ referrerId: referrer.id, newUserId, ip }, "Potential referral fraud: same IP");
      }
    } else {
      // Create referral record for this signup
      const { data: newRef } = await supabaseAdmin
        .from("referrals")
        .insert({
          referrer_id: referrer.id,
          referred_id: newUserId,
          referral_code: referralCode.toUpperCase(),
          signups: 1,
          status: "pending",
          referred_ip: ip,
        })
        .select()
        .single();

      if (newRef) {
        await supabaseAdmin.from("referral_events").insert({
          referral_id: newRef.id,
          event_type: "signup",
          ip_address: ip,
          metadata: { new_user_id: newUserId },
        });
      }
    }

    logger.info({ referrerId: referrer.id, newUserId, isSameIp }, "Referral linked");
  }

  async getWalletInfo(userId: string) {
    const now = new Date().toISOString();
    const sevenDaysLater = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    // First expire any batches that are past expiry
    await supabaseAdmin
      .from("referral_wallet")
      .update({ status: "expired" })
      .eq("user_id", userId)
      .eq("status", "active")
      .lt("expires_at", now);

    await supabaseAdmin
      .from("referral_wallet")
      .update({ status: "expired" })
      .eq("user_id", userId)
      .eq("status", "partially_used")
      .lt("expires_at", now);

    // Fetch all batches
    const { data: batches } = await supabaseAdmin
      .from("referral_wallet")
      .select("*")
      .eq("user_id", userId)
      .order("expires_at", { ascending: true });

    const all = batches ?? [];

    const active = all.filter((b) => (b.status === "active" || b.status === "partially_used") && b.coins_remaining > 0);
    const expired = all.filter((b) => b.status === "expired");
    const exhausted = all.filter((b) => b.status === "exhausted");
    const expiringSoon = active.filter((b) => b.expires_at <= sevenDaysLater);

    const totalCoins = active.reduce((sum, b) => sum + b.coins_remaining, 0);

    // Value in main currency unit
    // 2 coins = ₹1 or $1 → 1 coin = 0.5
    const inrBatches = active.filter((b) => b.currency === "INR");
    const usdBatches = active.filter((b) => b.currency === "USD");

    const inrCoins = inrBatches.reduce((sum, b) => sum + b.coins_remaining, 0);
    const usdCoins = usdBatches.reduce((sum, b) => sum + b.coins_remaining, 0);

    return {
      total_coins: totalCoins,
      inr_coins: inrCoins,
      usd_coins: usdCoins,
      inr_value: (inrCoins / 2).toFixed(2),   // ₹ value
      usd_value: (usdCoins / 2).toFixed(2),   // $ value
      expiring_soon: expiringSoon.map((b) => ({
        id: b.id,
        coins_remaining: b.coins_remaining,
        currency: b.currency,
        expires_at: b.expires_at,
        days_left: Math.ceil((new Date(b.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
      })),
      history: all.map((b) => ({
        id: b.id,
        coins: b.coins,
        coins_remaining: b.coins_remaining,
        currency: b.currency,
        status: b.status,
        earned_at: b.earned_at,
        expires_at: b.expires_at,
        days_left: b.status === "active" || b.status === "partially_used"
          ? Math.max(0, Math.ceil((new Date(b.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
          : null,
        is_expiring_soon: expiringSoon.some((e) => e.id === b.id),
      })),
    };
  }
}

export const referralsService = new ReferralsService();
