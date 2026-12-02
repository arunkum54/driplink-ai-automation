import { Router, Request, Response } from "express";
import { z } from "zod";
import { teamService } from "./team.service";
import { authenticate } from "../../common/middleware/auth.middleware";
import { requirePlan } from "../../common/guards/plan.guard";
import { validate } from "../../common/pipes/validate.pipe";
import { sendSuccess, sendCreated, sendNoContent } from "../../common/utils/response";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";

const router = Router();
router.use(authenticate);

const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(["admin", "member", "viewer"]).default("member"),
});

const roleSchema = z.object({
  role: z.enum(["admin", "member", "viewer"]),
});

router.get("/", requirePlan("agency"), async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const members = await teamService.listMembers(authReq.user.id);
  sendSuccess(res, members);
});

router.post("/invite", requirePlan("agency"), validate(inviteSchema), async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const member = await teamService.inviteMember(
    authReq.user.id,
    authReq.profile.display_name,
    authReq.profile.plan,
    req.body.email,
    req.body.role
  );
  sendCreated(res, member);
});

router.post("/accept", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const { token } = req.body as { token: string };
  const member = await teamService.acceptInvite(token, authReq.user.id);
  sendSuccess(res, member);
});

router.patch("/:memberId/role", requirePlan("agency"), validate(roleSchema), async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const member = await teamService.updateMemberRole(authReq.user.id, req.params.memberId, req.body.role);
  sendSuccess(res, member);
});

router.delete("/:memberId", requirePlan("agency"), async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  await teamService.removeMember(authReq.user.id, req.params.memberId);
  sendNoContent(res);
});

export default router;
