import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { supabaseAdmin } from "../../config/supabase";
import { AppError, UnauthorizedError } from "../../common/utils/errors";
import { logger } from "../../config/logger";
import { config } from "../../config/index";
import { cache } from "../../config/redis";
import type { Request, Response, NextFunction } from "express";

const ADMIN_JWT_SECRET = config.adminJwt.secret;
const ADMIN_TOKEN_EXPIRY = config.adminJwt.expiresIn as `${number}${"s" | "m" | "h" | "d"}`;

export interface AdminJwtPayload {
  adminId: string;
  email: string;
  role: string;
  sessionId: string;
}

export interface AdminRequest extends Request {
  admin: AdminJwtPayload;
}

export class AdminAuthService {
  async login(email: string, password: string, ip: string, userAgent: string) {
    const { data: admin, error } = await supabaseAdmin
      .from("admin_users")
      .select("*")
      .eq("email", email.toLowerCase())
      .eq("is_active", true)
      .single();

    if (error || !admin) {
      logger.warn({ email, ip }, "Admin login: user not found");
      throw new UnauthorizedError("Invalid credentials");
    }

    const valid = await bcrypt.compare(password, admin.password_hash);
    if (!valid) {
      logger.warn({ email, ip }, "Admin login: wrong password");
      throw new UnauthorizedError("Invalid credentials");
    }

    const sessionId = crypto.randomUUID();
    const token = jwt.sign(
      { adminId: admin.id, email: admin.email, role: admin.role, sessionId } satisfies AdminJwtPayload,
      ADMIN_JWT_SECRET,
      { expiresIn: ADMIN_TOKEN_EXPIRY }
    );

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 8 * 3600 * 1000);

    await supabaseAdmin.from("admin_sessions").insert({
      admin_id: admin.id,
      token_hash: tokenHash,
      ip_address: ip,
      user_agent: userAgent,
      expires_at: expiresAt.toISOString(),
    });

    await supabaseAdmin
      .from("admin_users")
      .update({ last_login_at: new Date().toISOString() })
      .eq("id", admin.id);

    logger.info({ adminId: admin.id, email, ip }, "Admin login successful");

    return {
      token,
      expiresAt,
      admin: {
        id: admin.id,
        email: admin.email,
        display_name: admin.display_name,
        role: admin.role,
      },
    };
  }

  async logout(token: string) {
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    await supabaseAdmin.from("admin_sessions").delete().eq("token_hash", tokenHash);
    // Blacklist token in Redis for remaining TTL
    await cache.set(`admin:blacklist:${tokenHash}`, true, 8 * 3600);
  }

  async createInitialAdmin(email: string, password: string, displayName: string): Promise<void> {
    const { count } = await supabaseAdmin
      .from("admin_users")
      .select("*", { count: "exact", head: true });

    if ((count ?? 0) > 0) {
      throw new AppError("Admin already exists. Use the admin panel to create additional admins.", 409);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const { error } = await supabaseAdmin.from("admin_users").insert({
      email: email.toLowerCase(),
      password_hash: passwordHash,
      display_name: displayName,
      role: "super_admin",
      is_active: true,
    });

    if (error) throw new AppError(error.message, 500);
    logger.info({ email }, "Initial super admin created");
  }
}

export const adminAuthService = new AdminAuthService();

/** Middleware: verify admin JWT */
export async function adminAuthenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return next(new UnauthorizedError("Admin token required"));
  }

  const token = authHeader.slice(7);
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

  // Check blacklist
  const blacklisted = await cache.get(`admin:blacklist:${tokenHash}`);
  if (blacklisted) return next(new UnauthorizedError("Token has been revoked"));

  try {
    const payload = jwt.verify(token, ADMIN_JWT_SECRET) as AdminJwtPayload;

    // Verify session exists in DB
    const { data: session } = await supabaseAdmin
      .from("admin_sessions")
      .select("id")
      .eq("token_hash", tokenHash)
      .gt("expires_at", new Date().toISOString())
      .single();

    if (!session) return next(new UnauthorizedError("Session expired or revoked"));

    (req as AdminRequest).admin = payload;
    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) return next(new UnauthorizedError("Admin token expired"));
    next(new UnauthorizedError("Invalid admin token"));
  }
}

/** Middleware: require super_admin role */
export function requireSuperAdmin(req: Request, _res: Response, next: NextFunction): void {
  const adminReq = req as AdminRequest;
  if (adminReq.admin?.role !== "super_admin") {
    return next(new AppError("Super admin access required", 403, "FORBIDDEN"));
  }
  next();
}

/** Middleware: require super_admin or support_admin */
export function requireSupportAdmin(req: Request, _res: Response, next: NextFunction): void {
  const adminReq = req as AdminRequest;
  const role = adminReq.admin?.role;
  if (role !== "super_admin" && role !== "support_admin") {
    return next(new AppError("Support admin access required", 403, "FORBIDDEN"));
  }
  next();
}

/** Middleware: require super_admin or finance_admin */
export function requireFinanceAdmin(req: Request, _res: Response, next: NextFunction): void {
  const adminReq = req as AdminRequest;
  const role = adminReq.admin?.role;
  if (role !== "super_admin" && role !== "finance_admin") {
    return next(new AppError("Finance admin access required", 403, "FORBIDDEN"));
  }
  next();
}