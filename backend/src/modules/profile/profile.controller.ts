import { Request, Response } from "express";
import { profileService } from "./profile.service";
import { sendSuccess, sendNoContent } from "../../common/utils/response";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";

export class ProfileController {
  async getMe(req: Request, res: Response): Promise<void> {
    const authReq = req as AuthenticatedRequest;
    const profile = await profileService.getProfile(authReq.user.id);
    sendSuccess(res, profile);
  }

  async updateMe(req: Request, res: Response): Promise<void> {
    const authReq = req as AuthenticatedRequest;
    const updated = await profileService.updateProfile(authReq.user.id, req.body);
    sendSuccess(res, updated, 200, "Profile updated successfully");
  }

  async updatePlan(req: Request, res: Response): Promise<void> {
    const authReq = req as AuthenticatedRequest;
    const updated = await profileService.updatePlan(authReq.user.id, req.body);
    sendSuccess(res, updated, 200, "Plan updated");
  }

  async updateLanguage(req: Request, res: Response): Promise<void> {
    const authReq = req as AuthenticatedRequest;
    const updated = await profileService.updateLanguage(authReq.user.id, req.body);
    sendSuccess(res, updated, 200, "Language updated");
  }

  async getUsage(req: Request, res: Response): Promise<void> {
    const authReq = req as AuthenticatedRequest;
    const usage = await profileService.getUsageForCurrentMonth(authReq.user.id);
    sendSuccess(res, usage);
  }

  async deleteAccount(req: Request, res: Response): Promise<void> {
    const authReq = req as AuthenticatedRequest;
    await profileService.deleteAccount(authReq.user.id);
    sendNoContent(res);
  }

  async changePassword(req: Request, res: Response): Promise<void> {
  const authReq = req as AuthenticatedRequest;
  await profileService.changePassword(authReq.user.id, req.body.new_password);
  sendSuccess(res, null, 200, "Password updated successfully");
  }
}

export const profileController = new ProfileController();
