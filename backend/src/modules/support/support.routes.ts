import { Router, Request, Response } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../../config/supabase";
import { AppError, NotFoundError } from "../../common/utils/errors";
import { emailService } from "../../common/services/email.service";
import { authenticate } from "../../common/middleware/auth.middleware";
import { validate } from "../../common/pipes/validate.pipe";
import { sendSuccess, sendCreated } from "../../common/utils/response";
import { buildRange, buildPagination, paginationSchema } from "../../common/utils/pagination";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";

// ── Schemas ────────────────────────────────────────────────────────────────────

const createTicketSchema = z.object({
  type: z.enum(["support", "feature_request", "bug_report"]),
  subject: z.string().min(5).max(200),
  description: z.string().min(20).max(5000),
  priority: z.enum(["low", "normal", "high"]).default("normal"),
});

const replySchema = z.object({
  body: z.string().min(1).max(5000),
});

// ── Router ─────────────────────────────────────────────────────────────────────

const router = Router();
router.use(authenticate);

// ── GET /support — list user's own tickets ─────────────────────────────────────

router.get(
  "/",
  validate(paginationSchema, "query"),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { page, limit } = req.query as any;
    const { from, to } = buildRange(Number(page) || 1, Number(limit) || 20);

    const { data, error, count } = await supabaseAdmin
      .from("support_tickets")
      .select("*", { count: "exact" })
      .eq("user_id", authReq.user.id)
      .order("created_at", { ascending: false })
      .range(from, to);

    if (error) throw new AppError(error.message, 500);
    sendSuccess(res, buildPagination(data ?? [], count ?? 0, Number(page) || 1, Number(limit) || 20));
  }
);

// ── POST /support — create new ticket ─────────────────────────────────────────

router.post(
  "/",
  validate(createTicketSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { type, subject, description, priority } = req.body;

    const { data, error } = await supabaseAdmin
      .from("support_tickets")
      .insert({
        user_id: authReq.user.id,
        type,
        subject,
        description,
        priority,
        status: "open",
      })
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);

    await emailService.sendSupportTicketConfirmation(
      authReq.user.email,
      authReq.profile.display_name,
      data.id,
      subject
    );

    sendCreated(res, data);
  }
);

// ── GET /support/:id — get ticket + reply thread ───────────────────────────────

router.get("/:id", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;

  const { data: ticket, error: tErr } = await supabaseAdmin
    .from("support_tickets")
    .select("*")
    .eq("id", req.params.id)
    .eq("user_id", authReq.user.id)
    .single();

  if (tErr || !ticket) throw new NotFoundError("Support ticket");

  const { data: replies, error: rErr } = await supabaseAdmin
    .from("support_ticket_replies")
    .select("id, author_role, body, is_resolution, created_at")
    .eq("ticket_id", ticket.id)
    .order("created_at", { ascending: true });

  if (rErr) throw new AppError(rErr.message, 500);

  sendSuccess(res, { ...ticket, replies: replies ?? [] });
});

// ── POST /support/:id/reply — user adds follow-up message ─────────────────────

router.post(
  "/:id/reply",
  validate(replySchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { body } = req.body;

    // Fetch ticket — must belong to this user and not be terminal
    const { data: ticket, error: tErr } = await supabaseAdmin
      .from("support_tickets")
      .select("id, status, subject")
      .eq("id", req.params.id)
      .eq("user_id", authReq.user.id)
      .single();

    if (tErr || !ticket) throw new NotFoundError("Support ticket");

    const terminalStatuses = ["resolved", "closed", "wont_fix"];
    if (terminalStatuses.includes(ticket.status)) {
      throw new AppError(
        "Cannot reply to a ticket that is resolved, closed, or won't fix. Please open a new ticket.",
        400,
        "TICKET_CLOSED"
      );
    }

    // Insert reply
    const { data: reply, error: rErr } = await supabaseAdmin
      .from("support_ticket_replies")
      .insert({
        ticket_id: ticket.id,
        user_id: authReq.user.id,
        author_role: "user",
        body,
      })
      .select()
      .single();

    if (rErr) throw new AppError(rErr.message, 500);

    // Re-open ticket if it was somehow in_progress (user replying reopens dialogue)
    if (ticket.status === "in_progress") {
      await supabaseAdmin
        .from("support_tickets")
        .update({ status: "open" })
        .eq("id", ticket.id);
    }

    sendCreated(res, reply);
  }
);

export default router;