import { Router, Request, Response } from "express";
import { notificationsService } from "./notifications.service";
import { authenticate } from "../../common/middleware/auth.middleware";
import { validate } from "../../common/pipes/validate.pipe";
import { updateNotificationPrefsSchema } from "./notifications.dto";
import { sendSuccess } from "../../common/utils/response";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";

const router = Router();
router.use(authenticate);

/**
 * GET /v1/notifications/preferences
 */
router.get("/preferences", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const prefs = await notificationsService.getPreferences(authReq.user.id);
  sendSuccess(res, prefs);
});

/**
 * PATCH /v1/notifications/preferences
 */
router.patch(
  "/preferences",
  validate(updateNotificationPrefsSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const prefs = await notificationsService.updatePreferences(authReq.user.id, req.body);
    sendSuccess(res, prefs, 200, "Notification preferences updated");
  }
);

export default router;
