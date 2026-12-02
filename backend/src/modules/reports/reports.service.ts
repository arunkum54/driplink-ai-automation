import { supabaseAdmin } from "../../config/supabase";
import { AppError, NotFoundError, ForbiddenError } from "../../common/utils/errors";
import { PLAN_LIMITS } from "../../common/utils/plan-limits";
import { buildRange, buildPagination } from "../../common/utils/pagination";
import { config } from "../../config/index";
import { logger } from "../../config/logger";
import fs from "fs";
import path from "path";
import type { BrandReport, PlanTier } from "../../database/types";
import type { CreateReportDto, ListReportsQuery } from "./reports.dto";

/**
 * Escapes user-supplied strings before interpolating them into HTML.
 * Prevents stored XSS in generated report files.
 */
function escHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export class ReportsService {
  private assertPlan(userPlan: PlanTier): void {
    if (!PLAN_LIMITS[userPlan].hasBrandReports) {
      throw new ForbiddenError("Brand PDF reports require Creator Pro or Agency plan.");
    }
  }

  async listReports(userId: string, userPlan: PlanTier, query: ListReportsQuery) {
    this.assertPlan(userPlan);
    const { page, limit } = query;
    const { from, to } = buildRange(page, limit);
    const { data, error, count } = await supabaseAdmin
      .from("brand_reports").select("*", { count: "exact" })
      .eq("user_id", userId).order("created_at", { ascending: false }).range(from, to);
    if (error) throw new AppError(error.message, 500);
    return buildPagination(data ?? [], count ?? 0, page, limit);
  }

  async getReport(userId: string, userPlan: PlanTier, reportId: string): Promise<BrandReport> {
    this.assertPlan(userPlan);
    const { data, error } = await supabaseAdmin
      .from("brand_reports").select("*").eq("id", reportId).eq("user_id", userId).single();
    if (error || !data) throw new NotFoundError("Brand report");
    return data as BrandReport;
  }

  async createReport(userId: string, userPlan: PlanTier, dto: CreateReportDto): Promise<BrandReport> {
    this.assertPlan(userPlan);
    const isWhiteLabel = PLAN_LIMITS[userPlan].hasWhiteLabelReports && (dto.is_white_label ?? false);

    const { data: events } = await supabaseAdmin
      .from("analytics_events").select("event_type").eq("user_id", userId)
      .gte("created_at", dto.date_range_start).lte("created_at", dto.date_range_end);

    const evts = events ?? [];
    const dms_sent = dto.dms_sent ?? evts.filter((e) => e.event_type === "dm_sent").length;
    const link_clicks = dto.link_clicks ?? evts.filter((e) => e.event_type === "link_click").length;
    const leads_captured = dto.leads_captured ?? evts.filter((e) => e.event_type === "lead_captured").length;

    const { data: profile } = await supabaseAdmin.from("profiles").select("display_name").eq("id", userId).single();

    const { data: report, error } = await supabaseAdmin
      .from("brand_reports")
      .insert({
        user_id: userId, campaign_name: dto.campaign_name, brand_name: dto.brand_name ?? null,
        post_ref: dto.post_ref ?? null, date_range_start: dto.date_range_start,
        date_range_end: dto.date_range_end, dms_sent, link_clicks, leads_captured,
        purchases: dto.purchases ?? 0, pdf_url: null, is_white_label: isWhiteLabel,
      }).select().single();

    if (error) throw new AppError(error.message, 500);

    this.generateAndStorePDF(report as BrandReport, profile?.display_name ?? "Creator", isWhiteLabel)
      .catch((err) => logger.error({ err, reportId: report?.id }, "PDF generation failed"));

    return report as BrandReport;
  }

  async generateAndStorePDF(report: BrandReport, creatorName: string, isWhiteLabel: boolean): Promise<string> {
    const html = this.buildReportHTML(report, creatorName, isWhiteLabel);
    const uploadsDir = path.join(process.cwd(), "uploads", "reports");
    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.writeFileSync(path.join(uploadsDir, `report-${report.id}.html`), html, "utf-8");
    const pdfUrl = `${config.frontendUrl}/api/reports/${report.id}`;
    await supabaseAdmin.from("brand_reports").update({ pdf_url: pdfUrl }).eq("id", report.id);
    logger.info({ reportId: report.id }, "Report HTML generated");
    return pdfUrl;
  }

  async streamReportHTML(userId: string, reportId: string): Promise<string> {
    const { data: report } = await supabaseAdmin
      .from("brand_reports").select("*").eq("id", reportId).eq("user_id", userId).single();
    if (!report) throw new NotFoundError("Report");
    const { data: profile } = await supabaseAdmin.from("profiles").select("display_name").eq("id", userId).single();
    return this.buildReportHTML(report as BrandReport, profile?.display_name ?? "Creator", report.is_white_label);
  }

  buildReportHTML(report: BrandReport, creatorName: string, isWhiteLabel: boolean): string {
    const brandingSection = isWhiteLabel ? "" : `<div class="powered-by">Powered by <strong>DripLink</strong></div>`;
    const conversionRate = report.dms_sent > 0 ? ((report.leads_captured / report.dms_sent) * 100).toFixed(1) : "0";
    const ctr = report.dms_sent > 0 ? ((report.link_clicks / report.dms_sent) * 100).toFixed(1) : "0";
    const dateFrom = new Date(report.date_range_start).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
    const dateTo = new Date(report.date_range_end).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${escHtml(report.campaign_name)} Report</title>
  <style>body{font-family:system-ui,sans-serif;background:#0A0A0F;color:#E8E8F0;padding:40px;margin:0}
  .logo{font-size:22px;font-weight:700;color:#7C5CFC;margin-bottom:32px}
  h1{font-size:26px;font-weight:700;color:#fff;margin-bottom:8px}
  .meta{font-size:13px;color:#9898B0;margin-bottom:4px}
  .dates{font-size:13px;color:#7C5CFC;font-weight:600;margin-bottom:40px}
  .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:40px}
  .card{background:#12121A;border:1px solid #1E1E2E;border-radius:12px;padding:24px}
  .val{font-size:36px;font-weight:700;color:#7C5CFC;margin-bottom:4px}
  .lbl{font-size:12px;color:#9898B0}
  .sub{font-size:11px;color:#5A5A7A;margin-top:4px}
  .section{background:#12121A;border:1px solid #1E1E2E;border-radius:12px;padding:28px;margin-bottom:20px}
  .sh{font-size:15px;font-weight:600;color:#fff;margin-bottom:20px;padding-bottom:14px;border-bottom:1px solid #1E1E2E}
  .row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #0F0F17;font-size:13px}
  .row:last-child{border-bottom:none}
  .rn{color:#9898B0}.rv{font-weight:600;color:#fff}
  .green{color:#22D07A}.purple{color:#7C5CFC}
  .footer{text-align:center;color:#5A5A7A;font-size:12px;margin-top:40px}
  .powered-by{margin-top:8px}</style></head>
  <body>
  ${!isWhiteLabel ? '<div class="logo">✦ DripLink</div>' : ""}
  <h1>${escHtml(report.campaign_name)}</h1>
  <div class="meta">${report.brand_name ? `For <strong>${escHtml(report.brand_name)}</strong> · ` : ""}Creator: ${escHtml(creatorName)}</div>
  <div class="dates">${dateFrom} — ${dateTo}</div>
  <div class="grid">
  <div class="card"><div class="val">${report.dms_sent.toLocaleString("en-IN")}</div><div class="lbl">DMs Sent</div><div class="sub">Total AutoDMs delivered</div></div>
  <div class="card"><div class="val purple">${report.link_clicks.toLocaleString("en-IN")}</div><div class="lbl">Link Clicks</div><div class="sub">${ctr}% click-through rate</div></div>
  <div class="card"><div class="val green">${report.leads_captured.toLocaleString("en-IN")}</div><div class="lbl">Leads Captured</div><div class="sub">${conversionRate}% conversion</div></div>
  <div class="card"><div class="val">${report.purchases.toLocaleString("en-IN")}</div><div class="lbl">Purchases</div><div class="sub">From DM campaign</div></div>
  </div>
  <div class="section"><div class="sh">Performance Summary</div>
  <div class="row"><span class="rn">Period</span><span class="rv">${dateFrom} — ${dateTo}</span></div>
  <div class="row"><span class="rn">Total DMs Sent</span><span class="rv">${report.dms_sent.toLocaleString("en-IN")}</span></div>
  <div class="row"><span class="rn">Click-Through Rate</span><span class="rv purple">${ctr}%</span></div>
  <div class="row"><span class="rn">Lead Conversion Rate</span><span class="rv green">${conversionRate}%</span></div>
  <div class="row"><span class="rn">Leads Captured</span><span class="rv">${report.leads_captured.toLocaleString("en-IN")}</span></div>
  <div class="row"><span class="rn">Purchase Conversions</span><span class="rv">${report.purchases.toLocaleString("en-IN")}</span></div>
  ${report.post_ref ? `<div class="row"><span class="rn">Source Post</span><span class="rv">${escHtml(report.post_ref)}</span></div>` : ""}
  </div>
  <div class="footer"><p>Generated ${new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</p>${brandingSection}</div>
  </body></html>`;
  }

  async generateShareableLink(userId: string, userPlan: PlanTier, reportId: string): Promise<{ url: string }> {
    const report = await this.getReport(userId, userPlan, reportId);
    return { url: `${config.frontendUrl}/reports/${report.id}` };
  }

  async deleteReport(userId: string, userPlan: PlanTier, reportId: string): Promise<void> {
    this.assertPlan(userPlan);
    const { error } = await supabaseAdmin.from("brand_reports").delete().eq("id", reportId).eq("user_id", userId);
    if (error) throw new AppError(error.message, 500);
  }
}

export const reportsService = new ReportsService();
