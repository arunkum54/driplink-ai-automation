/**
 * auth-middleware-addition.ts
 *
 * This is NOT a standalone file.
 * It contains the TWO small additions you need to make to:
 *   src/common/middleware/auth.middleware.ts
 *
 * See INTEGRATION_INSTRUCTIONS.md for exact line numbers and placement.
 */

// ─────────────────────────────────────────────────────────────────────────────
// ADDITION 1 — New import to add at the top of auth.middleware.ts
// Add this line after the existing imports:
// ─────────────────────────────────────────────────────────────────────────────

import { updateUserPresence } from "../../modules/admin/live-ops.service.js";

// ─────────────────────────────────────────────────────────────────────────────
// ADDITION 2 — Call presence tracker inside the authenticate() function
// Find the line that reads:  next();
// which is the LAST line inside the try block of authenticate(), just before
// the catch blocks.
//
// Replace that final  next();  with the block below:
// ─────────────────────────────────────────────────────────────────────────────

// Update user presence (non-blocking — fire and forget)
updateUserPresence(
  decoded.sub,
  req.path,
  (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ?? req.socket?.remoteAddress
).catch(() => {
  // Completely non-fatal — never block the request
});

next();

// ─────────────────────────────────────────────────────────────────────────────
// END OF ADDITIONS
// ─────────────────────────────────────────────────────────────────────────────
