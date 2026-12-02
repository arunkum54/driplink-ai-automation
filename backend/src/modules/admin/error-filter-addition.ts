/**
 * error-filter-addition.ts
 *
 * This is NOT a standalone file.
 * It contains the ONE small addition to make in:
 *   src/common/filters/error.filter.ts
 *
 * See INTEGRATION_INSTRUCTIONS.md for exact placement.
 */

// ─────────────────────────────────────────────────────────────────────────────
// ADDITION 1 — New import at the top of error.filter.ts
// Add this after existing imports:
// ─────────────────────────────────────────────────────────────────────────────

import { logError } from "../../modules/admin/live-ops.service.js";

// ─────────────────────────────────────────────────────────────────────────────
// ADDITION 2 — Inside the globalErrorHandler function
//
// Find the section that handles unexpected errors (the LAST if-block),
// which currently reads:
//   logger.error({ err, requestId, path: req.path }, "Unexpected error");
//
// Add the following line RIGHT AFTER that logger.error call:
// ─────────────────────────────────────────────────────────────────────────────

logError("global-error-handler", err.message ?? "Unexpected error", {
  errorCode: "INTERNAL_ERROR",
  stackTrace: err.stack,
  requestPath: req.path,
  userId: (req as any).user?.id,
  metadata: { method: req.method, requestId },
}).catch(() => {}); // completely non-fatal

// ─────────────────────────────────────────────────────────────────────────────
// Also add this inside the AppError handler block (statusCode >= 500 only)
// Find:  if (err.statusCode >= 500) { logger.error(...) }
// Add after that logger.error:
// ─────────────────────────────────────────────────────────────────────────────

if (err.statusCode >= 500) {
  logError(err.name ?? "AppError", err.message, {
    errorCode: err.code,
    requestPath: req.path,
    userId: (req as any).user?.id,
    metadata: { statusCode: err.statusCode, requestId },
  }).catch(() => {});
}

// ─────────────────────────────────────────────────────────────────────────────
// END OF ADDITIONS
// ─────────────────────────────────────────────────────────────────────────────
