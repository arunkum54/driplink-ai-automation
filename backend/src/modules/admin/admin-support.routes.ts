/**
 * admin-support.routes.ts
 *
 * Admin-side ticket management. Mounted at /v1/admin/support
 *
 * All routes require adminAuthenticate. Role requirements:
 *   - super_admin    → full access
 *   - support_admin  → full access (this is their primary job)
 *   - finance_admin  → read-only (stats + list)
 *
 * Endpoints
 * ──────────────────────────────────────────────────────────────
 *  GET    /admin/support/tickets/stats          — counts by status
 *  GET    /admin/support/tickets                — paginated list with filters
 *  GET    /admin/support/tickets/:id            — ticket detail + reply thread
 *  PATCH  /admin/support/tickets/:id/status     — change ticket status
 *  PATCH  /admin/support/tickets/:id/assign     — assign / unassign ticket
 *  POST   /admin/support/tickets/:id/reply      — admin posts a reply to user
 */

import { Router, Request, Response } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../../config/supabase";
import { AppError, NotFoundError } from "../../common/utils/errors";
import { emailService } from "../../common/services/email.service";
import { logger } from "../../config/logger";
import {
  adminAuthenticate,
  requireSupportAdmin,
  type AdminRequest,
} from "./admin-auth.service";
import { validate } from "../../common/pipes/validate.pipe";
import { sendSuccess, sendCreated } from "../../common/utils/response";
import { buildRange, buildPagination, paginationSchema } from "../../common/utils/pagination";

// ── Schemas ────────────────────────────────────────────────────────────────────

const listTicketsSchema = paginationSchema.extend({
  status:   z.enum(["open", "in_progress", "resolved", "closed", "wont_fix"]).optional(),
  priority: z.enum(["low", "normal", "high", "critical"]).optional(),
  type:     z.enum(["support", "feature_request", "bug_report"]).optional(),
  assigned_to: z.string().uuid().optional(),
  search:   z.string().max(200).optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(["open", "in_progress", "resolved", "closed", "wont_fix"]),
  /** Optional internal note saved alongside the status change */
  admin_notes: z.string().max(2000).optional(),
});

const assignSchema = z.object({
  /** Pass null to unassign */
  admin_id: z.string().uuid().nullable(),
});

const adminReplySchema = z.object({
  body: z.string().min(1).max(5000),
  /** Mark this reply as the official resolution note */
  is_resolution: z.boolean().default(false),
});

// ── Router ─────────────────────────────────────────────────────────────────────

const router = Router();
router.use(adminAuthenticate);

// ── GET /admin/support/tickets/stats ──────────────────────────────────────────
//    Summary counts — useful for the admin dashboard alert badge
//    Accessible to all admin roles

router.get("/tickets/stats", async (_req: Request, res: Response) => {
  const statuses = ["open", "in_progress", "resolved", "closed", "wont_fix"] as const;

  const counts = await Promise.all(
    statuses.map(async (status) => {
      const { count, error } = await supabaseAdmin
        .from("support_tickets")
        .select("*", { count: "exact", head: true })
        .eq("status", status);

      if (error) throw new AppError(error.message, 500);
      return [status, count ?? 0] as const;
    })
  );

  const byStatus = Object.fromEntries(counts);
  const actionable = (byStatus.open ?? 0) + (byStatus.in_progress ?? 0);

  sendSuccess(res, { byStatus, actionable });
});

// ── GET /admin/support/tickets ────────────────────────────────────────────────
//    Paginated list with optional filters
//    Accessible to all admin roles

router.get(
  "/tickets",
  validate(listTicketsSchema, "query"),
  async (req: Request, res: Response) => {
    const { page, limit, status, priority, type, assigned_to, search } = req.query as any;
    const { from, to } = buildRange(Number(page) || 1, Number(limit) || 20);

    let query = supabaseAdmin
      .from("support_tickets")
      .select(
        `
        id, type, subject, priority, status,
        assigned_to, resolved_at, admin_notes,
        created_at, updated_at,
        profiles:user_id ( id, display_name, email )
        `,
        { count: "exact" }
      )
      .order("created_at", { ascending: false })
      .range(from, to);

    if (status)      query = query.eq("status", status);
    if (priority)    query = query.eq("priority", priority);
    if (type)        query = query.eq("type", type);
    if (assigned_to) query = query.eq("assigned_to", assigned_to);
    if (search) {
      // Simple subject search — extend with full-text index if volume grows
      query = query.ilike("subject", `%${search}%`);
    }

    const { data, error, count } = await query;
    if (error) throw new AppError(error.message, 500);

    sendSuccess(
      res,
      buildPagination(data ?? [], count ?? 0, Number(page) || 1, Number(limit) || 20)
    );
  }
);

// ── GET /admin/support/tickets/:id ───────────────────────────────────────────
//    Full ticket detail + complete reply thread
//    Accessible to all admin roles

router.get("/tickets/:id", async (req: Request, res: Response) => {
  const { data: ticket, error: tErr } = await supabaseAdmin
    .from("support_tickets")
    .select(
      `
      *,
      profiles:user_id ( id, display_name, email ),
      assignee:assigned_to ( id, display_name, email, role )
      `
    )
    .eq("id", req.params.id)
    .single();

  if (tErr || !ticket) throw new NotFoundError("Support ticket");

  const { data: replies, error: rErr } = await supabaseAdmin
    .from("support_ticket_replies")
    .select(
      `
      id, author_role, body, is_resolution, created_at,
      user:user_id   ( id, display_name ),
      admin:admin_id ( id, display_name, email, role )
      `
    )
    .eq("ticket_id", ticket.id)
    .order("created_at", { ascending: true });

  if (rErr) throw new AppError(rErr.message, 500);

  sendSuccess(res, { ...ticket, replies: replies ?? [] });
});

// ── PATCH /admin/support/tickets/:id/status ───────────────────────────────────
//    Change ticket status + optional internal admin note
//    Requires support_admin or super_admin

router.patch(
  "/tickets/:id/status",
  requireSupportAdmin,
  validate(updateStatusSchema),
  async (req: Request, res: Response) => {
    const adminReq = req as AdminRequest;
    const { status, admin_notes } = req.body;

    // Fetch current ticket to get user info for email
    const { data: ticket, error: fetchErr } = await supabaseAdmin
      .from("support_tickets")
      .select(
        `
        id, status, subject,
        profiles:user_id ( id, display_name, email )
        `
      )
      .eq("id", req.params.id)
      .single();

    if (fetchErr || !ticket) throw new NotFoundError("Support ticket");

    const updates: Record<string, unknown> = { status };
    if (admin_notes !== undefined) updates.admin_notes = admin_notes;
    if (status === "resolved")     updates.resolved_at = new Date().toISOString();

    const { data: updated, error: updateErr } = await supabaseAdmin
      .from("support_tickets")
      .update(updates)
      .eq("id", req.params.id)
      .select()
      .single();

    if (updateErr) throw new AppError(updateErr.message, 500);

    logger.info(
      { ticketId: ticket.id, from: ticket.status, to: status, adminId: adminReq.admin.adminId },
      "Admin updated ticket status"
    );

    // Notify user of status changes that matter to them
    const notifiableTransitions: Record<string, string> = {
      in_progress: "Your ticket is now being worked on.",
      resolved:    "Your ticket has been marked as resolved.",
      closed:      "Your ticket has been closed.",
      wont_fix:    "Your ticket has been reviewed and closed without a fix.",
    };

    const userProfile = (ticket as any).profiles;
    if (notifiableTransitions[status] && userProfile?.email) {
      try {
        await emailService.sendSupportStatusUpdate(
          userProfile.email,
          userProfile.display_name,
          ticket.id,
          ticket.subject,
          status,
          notifiableTransitions[status]
        );
      } catch (emailErr) {
        // Non-fatal — log and continue
        logger.warn({ ticketId: ticket.id, emailErr }, "Failed to send status update email");
      }
    }

    sendSuccess(res, updated);
  }
);

// ── PATCH /admin/support/tickets/:id/assign ───────────────────────────────────
//    Assign or unassign a ticket to/from an admin
//    Requires support_admin or super_admin

router.patch(
  "/tickets/:id/assign",
  requireSupportAdmin,
  validate(assignSchema),
  async (req: Request, res: Response) => {
    const adminReq = req as AdminRequest;
    const { admin_id } = req.body;

    // If assigning to someone, verify that admin exists and is active
    if (admin_id !== null) {
      const { data: targetAdmin, error: aErr } = await supabaseAdmin
        .from("admin_users")
        .select("id, is_active")
        .eq("id", admin_id)
        .single();

      if (aErr || !targetAdmin) throw new NotFoundError("Admin user");
      if (!targetAdmin.is_active) {
        throw new AppError("Cannot assign ticket to an inactive admin", 400, "ADMIN_INACTIVE");
      }
    }

    const { data: updated, error: updateErr } = await supabaseAdmin
      .from("support_tickets")
      .update({ assigned_to: admin_id })
      .eq("id", req.params.id)
      .select()
      .single();

    if (updateErr) throw new AppError(updateErr.message, 500);
    if (!updated) throw new NotFoundError("Support ticket");

    logger.info(
      { ticketId: req.params.id, assignedTo: admin_id, by: adminReq.admin.adminId },
      "Admin ticket assignment changed"
    );

    sendSuccess(res, updated);
  }
);

// ── POST /admin/support/tickets/:id/reply ─────────────────────────────────────
//    Admin posts a reply — saved to thread and emailed to user
//    Requires support_admin or super_admin

router.post(
  "/tickets/:id/reply",
  requireSupportAdmin,
  validate(adminReplySchema),
  async (req: Request, res: Response) => {
    const adminReq = req as AdminRequest;
    const { body, is_resolution } = req.body;

    // Fetch ticket + user profile for email
    const { data: ticket, error: tErr } = await supabaseAdmin
      .from("support_tickets")
      .select(
        `
        id, status, subject,
        profiles:user_id ( id, display_name, email )
        `
      )
      .eq("id", req.params.id)
      .single();

    if (tErr || !ticket) throw new NotFoundError("Support ticket");

    // Insert reply from admin
    const { data: reply, error: rErr } = await supabaseAdmin
      .from("support_ticket_replies")
      .insert({
        ticket_id: ticket.id,
        admin_id: adminReq.admin.adminId,
        author_role: "admin",
        body,
        is_resolution,
      })
      .select()
      .single();

    if (rErr) throw new AppError(rErr.message, 500);

    // If marked as resolution, auto-transition ticket to resolved
    if (is_resolution && ticket.status !== "resolved") {
      await supabaseAdmin
        .from("support_tickets")
        .update({ status: "resolved", resolved_at: new Date().toISOString() })
        .eq("id", ticket.id);
    }

    // Email the user with the admin reply
    const userProfile = (ticket as any).profiles;
    if (userProfile?.email) {
      try {
        await emailService.sendAdminTicketReply(
          userProfile.email,
          userProfile.display_name,
          ticket.id,
          ticket.subject,
          body,
          is_resolution
        );
      } catch (emailErr) {
        logger.warn({ ticketId: ticket.id, emailErr }, "Failed to send admin reply email");
      }
    }

    logger.info(
      { ticketId: ticket.id, replyId: reply.id, adminId: adminReq.admin.adminId, is_resolution },
      "Admin posted ticket reply"
    );

    sendCreated(res, reply);
  }
);

export default router;