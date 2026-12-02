import { Router, Request, Response } from "express";
import { reportsService } from "./reports.service";
import { authenticate } from "../../common/middleware/auth.middleware";
import { requirePlan } from "../../common/guards/plan.guard";
import { validate } from "../../common/pipes/validate.pipe";
import { createReportSchema, listReportsSchema } from "./reports.dto";
import { sendSuccess, sendCreated, sendNoContent } from "../../common/utils/response";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";

const router = Router();
router.use(authenticate, requirePlan("creator_pro"));

/**
 * GET /v1/reports
 * List brand reports with pagination
 */
router.get(
  "/",
  validate(listReportsSchema, "query"),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const result = await reportsService.listReports(
      authReq.user.id,
      authReq.profile.plan,
      req.query as any
    );
    sendSuccess(res, result);
  }
);

/**
 * GET /v1/reports/:id
 * Get a single report
 */
router.get("/:id", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const report = await reportsService.getReport(authReq.user.id, authReq.profile.plan, req.params.id);
  sendSuccess(res, report);
});

/**
 * POST /v1/reports
 * Generate a new brand campaign report
 */
router.post(
  "/",
  validate(createReportSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const report = await reportsService.createReport(
      authReq.user.id,
      authReq.profile.plan,
      req.body
    );
    sendCreated(res, report);
  }
);

/**
 * POST /v1/reports/:id/share
 * Get a shareable URL for a report
 */
router.post("/:id/share", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const link = await reportsService.generateShareableLink(
    authReq.user.id,
    authReq.profile.plan,
    req.params.id
  );
  sendSuccess(res, link);
});

/**
 * DELETE /v1/reports/:id
 * Delete a report
 */
router.delete("/:id", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  await reportsService.deleteReport(authReq.user.id, authReq.profile.plan, req.params.id);
  sendNoContent(res);
});

export default router;

/**
 * GET /v1/reports/:id/html
 * Stream the report as HTML (printable/PDF-ready)
 */
import { reportsService as _rs } from "./reports.service";

router.get("/:id/html", authenticate, requirePlan("creator_pro"), async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const html = await _rs.streamReportHTML(authReq.user.id, req.params.id);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(html);
});
