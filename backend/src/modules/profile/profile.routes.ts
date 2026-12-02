import { Router } from "express";
import { profileController } from "./profile.controller";
import { authenticate } from "../../common/middleware/auth.middleware";
import { requireInternalSecret } from "../../common/middleware/internal.middleware";
import { validate } from "../../common/pipes/validate.pipe";
import {
  updateProfileSchema,
  updatePlanSchema,
  updateLanguageSchema,
  changePasswordSchema, 
} from "./profile.dto";

const router = Router();

// All profile routes require authentication
router.use(authenticate);

/**
 * GET /v1/profile/me
 * Returns the authenticated user's profile
 */
router.get("/me", profileController.getMe.bind(profileController));

/**
 * PATCH /v1/profile/me
 * Update profile fields (display_name, website, avatar_url)
 */
router.patch(
  "/me",
  validate(updateProfileSchema),
  profileController.updateMe.bind(profileController)
);

/**
 * GET /v1/profile/usage
 * Returns current month's usage counters vs plan limits
 */
router.get("/usage", profileController.getUsage.bind(profileController));

/**
 * PATCH /v1/profile/plan
 * Update the user's plan (called by payment webhook in production)
 */
router.patch(
  "/plan",
  requireInternalSecret, 
  validate(updatePlanSchema),
  profileController.updatePlan.bind(profileController)
);

/**
 * PATCH /v1/profile/language
 * Update dashboard language preference
 */
router.patch(
  "/language",
  validate(updateLanguageSchema),
  profileController.updateLanguage.bind(profileController)
);


/**
 * DELETE /v1/profile/me
 * Permanently delete account + all data (Supabase auth + cascade)
 */
router.delete("/me", profileController.deleteAccount.bind(profileController));

router.post(
  "/change-password",
  validate(changePasswordSchema),
  profileController.changePassword.bind(profileController)
);

export default router;
