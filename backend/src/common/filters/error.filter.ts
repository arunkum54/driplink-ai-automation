import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/errors";
import { logger } from "../../config/logger";
import { config } from "../../config/index";

interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
    stack?: string;
  };
  requestId?: string;
}

export function globalErrorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = req.headers["x-request-id"] as string | undefined;

  // ── Zod validation errors ───────────────────────────────────────────────────
  if (err instanceof ZodError) {
    const fieldErrors = err.issues.reduce<Record<string, string[]>>((acc, issue) => {
      const field = issue.path.join(".");
      if (!acc[field]) acc[field] = [];
      acc[field].push(issue.message);
      return acc;
    }, {});

    res.status(422).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        details: fieldErrors,
      },
      requestId,
    } satisfies ErrorResponse);
    return;
  }

  // ── Known operational errors ─────────────────────────────────────────────────
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error({ err, requestId, path: req.path }, "Operational error");
    } else {
      logger.warn({ code: err.code, message: err.message, path: req.path }, "Client error");
    }

    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
        ...(config.isDev() ? { stack: err.stack } : {}),
      },
      requestId,
    } satisfies ErrorResponse);
    return;
  }

  // ── Unexpected errors ─────────────────────────────────────────────────────
  logger.error({ err, requestId, path: req.path }, "Unexpected error");

  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_ERROR",
      message: config.isProd()
        ? "An unexpected error occurred. Please try again later."
        : (err.message ?? "Internal server error"),
      ...(config.isDev() ? { stack: err.stack } : {}),
    },
    requestId,
  } satisfies ErrorResponse);
}

/**
 * 404 handler — catch-all for unmatched routes.
 */
export function notFoundHandler(req: Request, res: Response): void {
  // Log internally so you can still debug and monitor
  logger.warn({ method: req.method, path: req.path }, "404 not found");

  res.status(404).json({
    success: false,
    error: {
      code: "NOT_FOUND",
      // Generic message — never echo back the path or method
      message: "The requested resource was not found",
    },
  } satisfies ErrorResponse);
}
