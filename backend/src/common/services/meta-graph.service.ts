import axios, { AxiosInstance } from "axios";
import { config } from "../../config/index";
import { logger } from "../../config/logger";
import { supabaseAdmin } from "../../config/supabase";
import { ExternalServiceError } from "../utils/errors";

const META_API_VERSION = "v20.0";
const META_BASE = `https://graph.facebook.com/${META_API_VERSION}`;

/**
 * Build an authenticated Axios instance for the Meta Graph API
 * using the stored access token for a given Instagram account.
 */
async function getMetaClient(igAccountId: string): Promise<{
  client: AxiosInstance;
  igUserId: string;
}> {
  const { data: account, error } = await supabaseAdmin
    .from("instagram_accounts")
    .select("ig_user_id, access_token, token_expires_at")
    .eq("id", igAccountId)
    .single();

  if (error || !account) {
    throw new ExternalServiceError("Meta Graph API", "Instagram account not found");
  }

  if (!account.access_token) {
    throw new ExternalServiceError("Meta Graph API", "No access token for this account. Please reconnect Instagram.");
  }

  // Warn if token is expiring within 7 days
  if (account.token_expires_at) {
    const expiresAt = new Date(account.token_expires_at);
    const daysLeft = (expiresAt.getTime() - Date.now()) / 86_400_000;
    if (daysLeft < 7) {
      logger.warn({ igAccountId, daysLeft }, "Instagram access token expiring soon");
    }
  }

  const client = axios.create({
    baseURL: META_BASE,
    params: { access_token: account.access_token },
    timeout: 10_000,
  });

  return { client, igUserId: account.ig_user_id };
}

/**
 * Send a Direct Message to an Instagram user via Meta Graph API.
 * Requires instagram_manage_messages permission.
 */
export async function sendInstagramDM(
  igAccountId: string,
  recipientIgUserId: string,
  message: string
): Promise<{ messageId: string }> {
  const { client, igUserId } = await getMetaClient(igAccountId);

  try {
    const response = await client.post(`/${igUserId}/messages`, {
      recipient: { id: recipientIgUserId },
      message: { text: message },
    });

    logger.info({ igAccountId, recipientIgUserId, messageId: response.data.message_id }, "DM sent via Meta API");
    return { messageId: response.data.message_id };
  } catch (err: any) {
    const metaError = err?.response?.data?.error;
    logger.error({ err: metaError, igAccountId, recipientIgUserId }, "Meta DM send failed");

    // Map Meta error codes to user-friendly messages
    if (metaError?.code === 10) {
      throw new ExternalServiceError("Meta Graph API", "Permission denied. Ensure instagram_manage_messages is granted.");
    }
    if (metaError?.code === 100) {
      throw new ExternalServiceError("Meta Graph API", "Invalid Instagram user ID.");
    }
    if (metaError?.code === 368) {
      throw new ExternalServiceError("Meta Graph API", "Daily DM limit reached. Upgrade plan or wait 24 hours.");
    }
    throw new ExternalServiceError("Meta Graph API", metaError?.message ?? "Failed to send DM");
  }
}

/**
 * Hide an Instagram comment.
 * Requires instagram_manage_comments permission.
 */
export async function hideInstagramComment(
  igAccountId: string,
  commentId: string,
  hide: boolean
): Promise<void> {
  const { client } = await getMetaClient(igAccountId);

  try {
    await client.post(`/${commentId}`, { hide });
    logger.info({ igAccountId, commentId, hide }, "Comment hide status updated via Meta API");
  } catch (err: any) {
    const metaError = err?.response?.data?.error;
    logger.error({ err: metaError, commentId }, "Meta comment hide failed");
    // Non-fatal — comment is already marked in our DB
  }
}

/**
 * Like an Instagram comment.
 * Requires instagram_manage_comments permission.
 */
export async function likeInstagramComment(
  igAccountId: string,
  commentId: string
): Promise<void> {
  const { client } = await getMetaClient(igAccountId);

  try {
    await client.post(`/${commentId}/likes`);
    logger.info({ igAccountId, commentId }, "Comment liked via Meta API");
  } catch (err: any) {
    const metaError = err?.response?.data?.error;
    logger.error({ err: metaError, commentId }, "Meta comment like failed");
    // Non-fatal
  }
}

/**
 * Get Instagram user's follower status relative to the page.
 * Used for follower gate enforcement.
 */
/**
 * Get Instagram user's follower status relative to the page.
 * Used for follower gate enforcement.
 *
 * Requires Meta app permission: pages_read_engagement
 * If the permission is not yet approved, the field comes back null/undefined
 * and we return "unknown" — the webhook then fails open (DM is still sent).
 */
export async function checkFollowerStatus(
  igAccountId: string,
  targetIgUserId: string
): Promise<"follower" | "non_follower" | "unknown"> {
  try {
    const { client } = await getMetaClient(igAccountId);

    // Query the commenter's user node.
    // "followed_by_viewer" = true  → they follow your IG Business account
    // "followed_by_viewer" = false → they do NOT follow
    // field absent / null          → permission not granted yet → "unknown"
    const response = await client.get(`/${targetIgUserId}`, {
      params: { fields: "followed_by_viewer" },
    });

    const followedByViewer = response.data?.followed_by_viewer;

    if (followedByViewer === true)  return "follower";
    if (followedByViewer === false) return "non_follower";
    return "unknown";
  } catch (err: any) {
    // API failure (network, private account, permissions) → fail open
    logger.warn(
      { err: err?.response?.data, igAccountId, targetIgUserId },
      "Follower status check failed — defaulting to unknown"
    );
    return "unknown";
  }
}

/**
 * Refresh a long-lived Instagram token before it expires.
 * Should be called ~every 50 days by a cron job.
 */
export async function refreshInstagramToken(
  igAccountId: string,
  currentToken: string
): Promise<{ newToken: string; expiresAt: Date }> {
  try {
    const response = await axios.get(`${META_BASE}/refresh_access_token`, {
      params: {
        grant_type: "ig_refresh_token",
        access_token: currentToken,
      },
    });

    const { access_token, expires_in } = response.data as {
      access_token: string;
      expires_in: number;
    };

    const expiresAt = new Date(Date.now() + expires_in * 1000);

    await supabaseAdmin
      .from("instagram_accounts")
      .update({ access_token, token_expires_at: expiresAt.toISOString() })
      .eq("id", igAccountId);

    logger.info({ igAccountId, expiresAt }, "Instagram token refreshed");
    return { newToken: access_token, expiresAt };
  } catch (err: any) {
    logger.error({ err: err?.response?.data, igAccountId }, "Instagram token refresh failed");
    throw new ExternalServiceError("Meta Graph API", "Failed to refresh Instagram token");
  }
}

export async function getInstagramMentionDetails(
  igAccountId: string,
  mediaId: string,
  commentId: string
): Promise<{ from: { id: string; username: string } } | null> {
  try {
    const { client } = await getMetaClient(igAccountId);

    const response = await client.get(`/${mediaId}`, {
      params: {
        fields: "mentioned_comment.fields(from)",
        commentid: commentId,
      },
    });

    return response.data?.mentioned_comment ?? null;
  } catch (err: any) {
    logger.warn(
      { err: err?.response?.data, igAccountId, mediaId, commentId },
      "Failed to fetch Instagram mention details from Meta API"
    );
    return null;
  }
}