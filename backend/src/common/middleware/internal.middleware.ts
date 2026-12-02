import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/errors";

/**
 * Guards routes that must ONLY be called server-to-server.
 * The frontend never has this secret — it lives only in your .env
 *
 * Caller must send header:
 *   X-Internal-Secret: <value of INTERNAL_API_SECRET in .env>
 */
export function requireInternalSecret(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const secret = process.env.INTERNAL_API_SECRET;

  // If env var is not set at all, fail closed — never allow through
  if (!secret) {
    return next(new AppError("Internal endpoint not configured", 503));
  }

  const provided = req.headers["x-internal-secret"];

  if (!provided || provided !== secret) {
    return next(new AppError("Forbidden", 403, "FORBIDDEN"));
  }

  next();
}