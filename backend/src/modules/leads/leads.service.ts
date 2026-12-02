import { supabaseAdmin } from "../../config/supabase";
import { AppError, NotFoundError, ForbiddenError } from "../../common/utils/errors";
import { PLAN_LIMITS } from "../../common/utils/plan-limits";
import { buildRange, buildPagination } from "../../common/utils/pagination";
import type { Lead, PlanTier } from "../../database/types";
import type { CreateLeadDto, UpdateLeadDto, ListLeadsQuery } from "./leads.dto";

export class LeadsService {
  async list(userId: string, query: ListLeadsQuery) {
    const { page, limit, status, search } = query;
    const { from, to } = buildRange(page, limit);

    let q = supabaseAdmin
      .from("leads")
      .select("*", { count: "exact" })
      .eq("user_id", userId)
      .order("captured_at", { ascending: false })
      .range(from, to);

    if (status) q = q.eq("status", status);
    if (search) {
      q = q.or(`name.ilike.%${search}%,email.ilike.%${search}%`);
    }

    const { data, error, count } = await q;
    if (error) throw new AppError(error.message, 500);

    return buildPagination(data ?? [], count ?? 0, page, limit);
  }

  async getById(userId: string, id: string): Promise<Lead> {
    const { data, error } = await supabaseAdmin
      .from("leads")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .single();

    if (error || !data) throw new NotFoundError("Lead");
    return data as Lead;
  }

  async create(userId: string, userPlan: PlanTier, dto: CreateLeadDto): Promise<Lead> {
    const limits = PLAN_LIMITS[userPlan];
    if (!limits.hasLeadCapture) {
      throw new ForbiddenError(
        "Lead capture requires Link Pro plan or higher. Upgrade from your settings."
      );
    }

    const { data, error } = await supabaseAdmin
      .from("leads")
      .insert({
        user_id: userId,
        ig_account_id: dto.ig_account_id ?? null,
        automation_id: dto.automation_id ?? null,
        name: dto.name ?? null,
        email: dto.email,
        phone: dto.phone ?? null,
        source_keyword: dto.source_keyword ?? null,
        source_post: dto.source_post ?? null,
        status: "new",
        notes: null,
      })
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);

    // Increment usage counter
    await this.incrementLeadCounter(userId);

    return data as Lead;
  }

  async updateStatus(userId: string, id: string, dto: UpdateLeadDto): Promise<Lead> {
    await this.assertOwnership(userId, id);

    const { data, error } = await supabaseAdmin
      .from("leads")
      .update({
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      })
      .eq("id", id)
      .eq("user_id", userId)
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);
    return data as Lead;
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.assertOwnership(userId, id);
    const { error } = await supabaseAdmin.from("leads").delete().eq("id", id).eq("user_id", userId);
    if (error) throw new AppError(error.message, 500);
  }

  async getSummary(userId: string) {
    const { data, error } = await supabaseAdmin
      .from("leads")
      .select("status")
      .eq("user_id", userId);

    if (error) throw new AppError(error.message, 500);

    const leads = data ?? [];
    return {
      total: leads.length,
      new: leads.filter((l) => l.status === "new").length,
      contacted: leads.filter((l) => l.status === "contacted").length,
      converted: leads.filter((l) => l.status === "converted").length,
      conversionRate:
        leads.length > 0
          ? Math.round((leads.filter((l) => l.status === "converted").length / leads.length) * 100)
          : 0,
    };
  }

  async exportCsv(userId: string, query: ListLeadsQuery): Promise<string> {
    // Fetch all matching leads without pagination for CSV export
    let q = supabaseAdmin
      .from("leads")
      .select("*")
      .eq("user_id", userId)
      .order("captured_at", { ascending: false });

    if (query.status) q = q.eq("status", query.status);
    if (query.search) q = q.or(`name.ilike.%${query.search}%,email.ilike.%${query.search}%`);

    const { data, error } = await q;
    if (error) throw new AppError(error.message, 500);

    const leads = (data ?? []) as Lead[];
    const headers = ["Name", "Email", "Phone", "Keyword", "Post", "Captured At", "Status"];
    const rows = leads.map((l) => [
      l.name ?? "",
      l.email,
      l.phone ?? "",
      l.source_keyword ?? "",
      l.source_post ?? "",
      new Date(l.captured_at).toISOString(),
      l.status,
    ]);

    return [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
  }

  private async assertOwnership(userId: string, id: string): Promise<void> {
    const { data } = await supabaseAdmin
      .from("leads")
      .select("id")
      .eq("id", id)
      .eq("user_id", userId)
      .single();
    if (!data) throw new NotFoundError("Lead");
  }

  private async incrementLeadCounter(userId: string): Promise<void> {
    const month = new Date().toISOString().slice(0, 7);
    await supabaseAdmin.rpc("increment_usage_counter", {
      p_user_id: userId,
      p_month: month,
      p_field: "leads_captured",
    });
  }
}

export const leadsService = new LeadsService();
