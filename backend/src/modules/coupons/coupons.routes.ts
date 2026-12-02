import { Router, Request, Response } from "express";
import { couponsService } from "./coupons.service";
import { authenticate } from "../../common/middleware/auth.middleware";
import { validate } from "../../common/pipes/validate.pipe";
import { sendSuccess } from "../../common/utils/response";
import { validateCouponSchema, listCouponsSchema } from "./coupons.dto";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";

const router = Router();
router.use(authenticate);

/**
 * POST /v1/coupons/validate
 * Check if a coupon is valid for the given plan/amount before checkout
 */
router.post(
  "/validate",
  validate(validateCouponSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { code, plan, amount, country } = req.body;
    const result = await couponsService.validateCoupon(code, authReq.user.id, plan, amount, country);
    sendSuccess(res, result);
  }
);

/**
 * GET /v1/coupons/available
 * List coupons the customer can apply on checkout
 */
router.get("/available", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const coupons = await couponsService.listAvailableCoupons(authReq.profile.plan);
  sendSuccess(res, coupons);
});

/**
 * GET /v1/coupons/history
 * Customer's redemption history
 */
router.get(
  "/history",
  validate(listCouponsSchema, "query"),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const result = await couponsService.getRedemptionHistory(authReq.user.id, req.query as any);
    sendSuccess(res, result);
  }
);

export default router;
