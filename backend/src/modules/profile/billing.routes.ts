import { Router, Request, Response } from "express";
import { supabaseAdmin } from "../../config/supabase";
import { authenticate } from "../../common/middleware/auth.middleware";
import { sendSuccess } from "../../common/utils/response";
import { AppError } from "../../common/utils/errors";
import { buildRange, buildPagination } from "../../common/utils/pagination";
import { paginationSchema } from "../../common/utils/pagination";
import { validate } from "../../common/pipes/validate.pipe";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";

const router = Router();
router.use(authenticate);

/**
 * GET /v1/billing/invoices
 * List user's payment invoices
 */
router.get(
  "/invoices",
  validate(paginationSchema, "query"),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { page, limit } = req.query as any;
    const { from, to } = buildRange(Number(page) || 1, Number(limit) || 20);

    const { data, error, count } = await supabaseAdmin
      .from("invoices")
      .select("*", { count: "exact" })
      .eq("user_id", authReq.user.id)
      .order("created_at", { ascending: false })
      .range(from, to);

    if (error) throw new AppError(error.message, 500);
    sendSuccess(res, buildPagination(data ?? [], count ?? 0, Number(page) || 1, Number(limit) || 20));
  }
);

export default router;
