import { supabaseAdmin } from "../../config/supabase";
import { AppError, ForbiddenError, NotFoundError, ConflictError } from "../../common/utils/errors";
import { emailService } from "../../common/services/email.service";
import { PLAN_LIMITS } from "../../common/utils/plan-limits";
import { config } from "../../config/index";
import { v4 as uuidv4 } from "uuid";
import type { PlanTier } from "../../database/types";

export class TeamService {
  async listMembers(workspaceId: string) {
    const { data, error } = await supabaseAdmin
      .from("team_members")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: true });

    if (error) throw new AppError(error.message, 500);
    return data ?? [];
  }

  async inviteMember(
    workspaceId: string,
    ownerName: string,
    ownerPlan: PlanTier,
    email: string,
    role: "admin" | "member" | "viewer"
  ) {
    const limits = PLAN_LIMITS[ownerPlan];
    if (!limits.hasMultiAccount) {
      throw new ForbiddenError("Team seats require Agency plan.");
    }

    // Count current active members (excluding owner)
    const { count } = await supabaseAdmin
      .from("team_members")
      .select("*", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .neq("role", "owner");

    if ((count ?? 0) >= limits.maxTeamSeats - 1) {
      throw new ForbiddenError(`Your plan allows ${limits.maxTeamSeats} team seats.`);
    }

    // Check duplicate
    const { data: existing } = await supabaseAdmin
      .from("team_members")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("email", email)
      .single();

    if (existing) throw new ConflictError("This email has already been invited.");

    const inviteToken = uuidv4();
    const acceptUrl = `${config.frontendUrl}/team/accept?token=${inviteToken}`;

    const { data, error } = await supabaseAdmin
      .from("team_members")
      .insert({
        workspace_id: workspaceId,
        email,
        display_name: email.split("@")[0],
        role,
        status: "pending",
        invite_token: inviteToken,
      })
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);

    // Get workspace name
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("display_name")
      .eq("id", workspaceId)
      .single();

    await emailService.sendInviteTeamMember(
      email,
      ownerName,
      profile?.display_name ?? "DripLink Workspace",
      role,
      acceptUrl
    );

    return data;
  }

  async acceptInvite(token: string, userId: string) {
    const { data: member, error } = await supabaseAdmin
      .from("team_members")
      .select("*")
      .eq("invite_token", token)
      .eq("status", "pending")
      .single();

    if (error || !member) throw new NotFoundError("Invitation");

    const { data, err2 } = await supabaseAdmin
      .from("team_members")
      .update({
        user_id: userId,
        status: "active",
        accepted_at: new Date().toISOString(),
        invite_token: null,
      })
      .eq("id", member.id)
      .select()
      .single() as any;

    if (err2) throw new AppError(err2.message, 500);
    return data;
  }

  async removeMember(workspaceId: string, memberId: string) {
    const { data: member } = await supabaseAdmin
      .from("team_members")
      .select("role")
      .eq("id", memberId)
      .eq("workspace_id", workspaceId)
      .single();

    if (!member) throw new NotFoundError("Team member");
    if (member.role === "owner") throw new ForbiddenError("Cannot remove workspace owner.");

    const { error } = await supabaseAdmin
      .from("team_members")
      .delete()
      .eq("id", memberId)
      .eq("workspace_id", workspaceId);

    if (error) throw new AppError(error.message, 500);
  }

  async updateMemberRole(workspaceId: string, memberId: string, role: "admin" | "member" | "viewer") {
    const { data, error } = await supabaseAdmin
      .from("team_members")
      .update({ role })
      .eq("id", memberId)
      .eq("workspace_id", workspaceId)
      .select()
      .single();

    if (error || !data) throw new NotFoundError("Team member");
    return data;
  }
}

export const teamService = new TeamService();
