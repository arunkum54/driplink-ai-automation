import crypto from "crypto";
import { supabaseAdmin } from "../../config/supabase";
import { AppError, NotFoundError, ForbiddenError, ConflictError } from "../../common/utils/errors";
import { PLAN_LIMITS } from "../../common/utils/plan-limits";
import { logger } from "../../config/logger";
import { config } from "../../config/index";
import { cache } from "../../config/redis";
import type { InstagramAccount, PlanTier } from "../../database/types";
import type { ConnectInstagramDto, UpdateInstagramDto } from "./instagram.dto";

const OAUTH_NONCE_TTL_SECONDS = 600;

export class InstagramService {
  /**
   * Returns all Instagram accounts connected to a user.
   */
  async getAccounts(userId: string): Promise<InstagramAccount[]> {
    const { data, error } = await supabaseAdmin
      .from("instagram_accounts")
      .select("id, user_id, ig_user_id, ig_username, follower_count, is_primary, token_expires_at, connected_at")
      .eq("user_id", userId)
      .order("connected_at", { ascending: true });

    if (error) throw new AppError(error.message, 500);
    return (data ?? []) as InstagramAccount[];
  }

  /**
   * Generates the Meta OAuth URL for Instagram Business login.
   * The user will be redirected here to grant DripLink permission.
   */
  async getOAuthUrl(userId: string): Promise<string> {
    // Generate a cryptographically random nonce (not the userId)
    const nonce = crypto.randomBytes(32).toString("hex");

    // Store nonce in Redis: key → userId, TTL 10 minutes
    // When the callback arrives we look up this nonce to find the real userId
    await cache.set(
      `oauth:nonce:${nonce}`,
      userId,
      OAUTH_NONCE_TTL_SECONDS
    );

    const params = new URLSearchParams({
      client_id: config.meta.appId,
      redirect_uri: config.meta.redirectUri,
      scope: [
        "instagram_basic",
        "instagram_manage_comments",
        "instagram_manage_messages",
        "pages_show_list",
        "pages_read_engagement",
        "business_management",
      ].join(","),
      response_type: "code",
      state: nonce, // ← random nonce, NOT the userId
    });

    return `https://www.facebook.com/v20.0/dialog/oauth?${params.toString()}`;
  }

  /**
   * Handles the OAuth callback from Meta.
   * Exchanges code for access token, fetches IG account info, stores in DB.
   */
  async handleOAuthCallback(code: string, nonce: string): Promise<InstagramAccount> {
    // Step 0: Verify nonce — look up userId from Redis
    const userId = await cache.get<string>(`oauth:nonce:${nonce}`);

    if (!userId) {
      // Nonce missing = expired, already used, or forged
      throw new AppError(
        "Invalid or expired OAuth state. Please try connecting Instagram again.",
        400,
        "INVALID_OAUTH_STATE"
      );
    }

    // Delete immediately — nonce is single-use, prevents replay attacks
    await cache.del(`oauth:nonce:${nonce}`);

    logger.info({ userId }, "OAuth nonce verified — proceeding with token exchange");

    // Step 1: Exchange code for short-lived access token
    const tokenRes = await fetch(
      `https://graph.facebook.com/v20.0/oauth/access_token?` +
        new URLSearchParams({
          client_id: config.meta.appId,
          client_secret: config.meta.appSecret,
          redirect_uri: config.meta.redirectUri,
          code,
        })
    );

    if (!tokenRes.ok) {
      const err = await tokenRes.json();
      logger.error({ err }, "Meta token exchange failed");
      throw new AppError("Failed to exchange Instagram authorization code", 502);
    }

    const { access_token: shortToken } = (await tokenRes.json()) as { access_token: string };

    // Step 2: Exchange for long-lived token (60-day expiry)
    const llTokenRes = await fetch(
      `https://graph.facebook.com/v20.0/oauth/access_token?` +
        new URLSearchParams({
          grant_type: "fb_exchange_token",
          client_id: config.meta.appId,
          client_secret: config.meta.appSecret,
          fb_exchange_token: shortToken,
        })
    );

    if (!llTokenRes.ok) throw new AppError("Failed to get long-lived Instagram token", 502);
    const { access_token: longToken, expires_in } = (await llTokenRes.json()) as {
      access_token: string;
      expires_in: number;
    };

    // Step 3: Get the user's Instagram Business Account
    const meRes = await fetch(
      `https://graph.facebook.com/v20.0/me/accounts?fields=instagram_business_account,name&access_token=${longToken}`
    );
    if (!meRes.ok) throw new AppError("Failed to fetch Instagram account info", 502);

    const { data: pages } = (await meRes.json()) as {
      data: Array<{ instagram_business_account?: { id: string }; name: string }>;
    };

    const igPage = pages.find((p) => p.instagram_business_account);
    if (!igPage?.instagram_business_account) {
      throw new AppError(
        "No Instagram Business Account found. Please connect a Business or Creator account.",
        422
      );
    }

    const igUserId = igPage.instagram_business_account.id;

    // Step 4: Fetch IG account details
    const igRes = await fetch(
      `https://graph.facebook.com/v20.0/${igUserId}?fields=username,followers_count&access_token=${longToken}`
    );
    if (!igRes.ok) throw new AppError("Failed to fetch Instagram profile", 502);

    const igProfile = (await igRes.json()) as { username: string; followers_count: number };

    return this.storeAccount(userId, {
      ig_user_id: igUserId,
      ig_username: igProfile.username,
      follower_count: igProfile.followers_count,
      access_token: longToken,
      token_expires_at: new Date(Date.now() + expires_in * 1000).toISOString(),
    });
  }

  /**
   * Directly connect an Instagram account (dev/mock flow).
   * In production, use handleOAuthCallback instead.
   */
  async connectAccount(userId: string, userPlan: PlanTier, dto: ConnectInstagramDto): Promise<InstagramAccount> {
    return this.storeAccount(userId, {
      ig_user_id: dto.ig_user_id ?? `mock_${Date.now()}`,
      ig_username: dto.ig_username.replace("@", ""),
      follower_count: dto.follower_count ?? 0,
      access_token: dto.access_token ?? null,
      token_expires_at: dto.token_expires_at ?? null,
    }, userPlan);
  }

  private async storeAccount(
    userId: string,
    accountData: {
      ig_user_id: string;
      ig_username: string;
      follower_count: number;
      access_token: string | null;
      token_expires_at: string | null;
    },
    userPlan?: PlanTier
  ): Promise<InstagramAccount> {
    // Load plan if not provided
    if (!userPlan) {
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("plan")
        .eq("id", userId)
        .single();
      userPlan = (profile?.plan as PlanTier) ?? "free";
    }

    const limits = PLAN_LIMITS[userPlan];
    const { count } = await supabaseAdmin
      .from("instagram_accounts")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);

    if ((count ?? 0) >= limits.maxIgAccounts) {
      throw new ForbiddenError(
        `Your ${userPlan} plan allows up to ${limits.maxIgAccounts} Instagram account(s). Upgrade to Agency for up to 5.`
      );
    }

    // Check duplicate
    const { data: existing } = await supabaseAdmin
      .from("instagram_accounts")
      .select("id")
      .eq("user_id", userId)
      .eq("ig_user_id", accountData.ig_user_id)
      .single();

    if (existing) throw new ConflictError("This Instagram account is already connected.");

    const isPrimary = (count ?? 0) === 0;

    const { data, error } = await supabaseAdmin
      .from("instagram_accounts")
      .insert({
        user_id: userId,
        ...accountData,
        is_primary: isPrimary,
      })
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);
    return data as InstagramAccount;
  }

  async updateAccount(userId: string, accountId: string, dto: UpdateInstagramDto): Promise<InstagramAccount> {
    await this.assertOwnership(userId, accountId);

    if (dto.is_primary) {
      // Unset is_primary on all other accounts first
      await supabaseAdmin
        .from("instagram_accounts")
        .update({ is_primary: false })
        .eq("user_id", userId);
    }

    const { data, error } = await supabaseAdmin
      .from("instagram_accounts")
      .update({
        ...(dto.follower_count !== undefined ? { follower_count: dto.follower_count } : {}),
        ...(dto.is_primary !== undefined ? { is_primary: dto.is_primary } : {}),
      })
      .eq("id", accountId)
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);
    return data as InstagramAccount;
  }

  async disconnectAccount(userId: string, accountId: string): Promise<void> {
    await this.assertOwnership(userId, accountId);

    const { error } = await supabaseAdmin
      .from("instagram_accounts")
      .delete()
      .eq("id", accountId);

    if (error) throw new AppError(error.message, 500);

    // If the deleted account was primary, promote the first remaining
    const { data: remaining } = await supabaseAdmin
      .from("instagram_accounts")
      .select("id")
      .eq("user_id", userId)
      .order("connected_at", { ascending: true })
      .limit(1);

    if (remaining?.[0]) {
      await supabaseAdmin
        .from("instagram_accounts")
        .update({ is_primary: true })
        .eq("id", remaining[0].id);
    }
  }

  private async assertOwnership(userId: string, accountId: string): Promise<void> {
    const { data } = await supabaseAdmin
      .from("instagram_accounts")
      .select("id")
      .eq("id", accountId)
      .eq("user_id", userId)
      .single();

    if (!data) throw new NotFoundError("Instagram account");
  }
}

export const instagramService = new InstagramService();
