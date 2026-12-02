import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/errors";
import type { AuthenticatedRequest } from "../middleware/auth.middleware";
import type { PlanTier } from "../../database/types";

const PLAN_ORDER: PlanTier[] = [
  "free",
  "link_pro",
  "dm_starter",
  "creator",
  "creator_pro",
  "agency",
];

export function planRank(plan: PlanTier): number {
  return PLAN_ORDER.indexOf(plan);
}

export function planMeets(userPlan: PlanTier, required: PlanTier): boolean {
  return planRank(userPlan) >= planRank(required);
}

/**
 * Returns middleware that blocks requests from users below the required plan tier.
 * Usage: router.post("/...", authenticate, requirePlan("creator_pro"), handler)
 */
export function requirePlan(minimumPlan: PlanTier) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authReq = req as AuthenticatedRequest;
    const userPlan = authReq.profile.plan;

    if (!planMeets(userPlan, minimumPlan)) {
      next(
        new AppError(
          `This feature requires the ${minimumPlan} plan or higher. Your current plan is ${userPlan}.`,
          403,
          "PLAN_UPGRADE_REQUIRED",
          { currentPlan: userPlan, requiredPlan: minimumPlan }
        )
      );
      return;
    }
    next();
  };
}

/**
 * Middleware that blocks free-plan users specifically.
 */
export function requirePaidPlan(req: Request, _res: Response, next: NextFunction): void {
  const authReq = req as AuthenticatedRequest;
  if (authReq.profile.plan === "free") {
    next(new AppError("This feature requires a paid plan.", 403, "PLAN_UPGRADE_REQUIRED"));
    return;
  }
  next();
}
