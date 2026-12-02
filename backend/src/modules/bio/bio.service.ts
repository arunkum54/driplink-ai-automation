import { supabaseAdmin } from "../../config/supabase";
import { AppError, NotFoundError, ForbiddenError, ConflictError } from "../../common/utils/errors";
import { PLAN_LIMITS } from "../../common/utils/plan-limits";
import type { BioPage, BioLink, PlanTier } from "../../database/types";
import type {
  UpsertBioPageDto,
  CreateBioLinkDto,
  UpdateBioLinkDto,
  ReorderBioLinksDto,
  VerifyDomainDto,
} from "./bio.dto";
import { randomBytes } from "crypto";
import { promises as dns } from "dns";

export class BioService {
  async getBioPage(userId: string): Promise<{ page: BioPage | null; links: BioLink[] }> {
    const { data: page } = await supabaseAdmin
      .from("bio_pages")
      .select("*")
      .eq("user_id", userId)
      .single();

    if (!page) return { page: null, links: [] };

    const { data: links } = await supabaseAdmin
      .from("bio_links")
      .select("*")
      .eq("bio_page_id", page.id)
      .order("position", { ascending: true });

    return { page: page as BioPage, links: (links ?? []) as BioLink[] };
  }

  async getPublicBioPage(slug: string): Promise<{ page: BioPage; links: BioLink[] }> {
    const { data: page } = await supabaseAdmin
      .from("bio_pages")
      .select("*")
      .eq("slug", slug)
      .eq("is_published", true)
      .single();

    if (!page) throw new NotFoundError("Bio page");

    const { data: links } = await supabaseAdmin
      .from("bio_links")
      .select("id, label, url, is_active, position, click_count")
      .eq("bio_page_id", page.id)
      .eq("is_active", true)
      .order("position", { ascending: true });

    return { page: page as BioPage, links: (links ?? []) as BioLink[] };
  }

  async upsertBioPage(userId: string, userPlan: PlanTier, dto: UpsertBioPageDto): Promise<BioPage> {
    const limits = PLAN_LIMITS[userPlan];
    if (!limits.hasLinkInBio) {
      throw new ForbiddenError("Link-in-Bio requires Link Pro, Creator, or above. DM Starter is AutoDM only.");
    }

    // Enforce custom domain restriction
    if (dto.custom_domain && !limits.hasCustomDomain) {
      throw new ForbiddenError("Custom domain requires Link Pro plan or higher.");
    }

    // Enforce lead gate restriction
    if (dto.lead_gate_enabled && !limits.hasLeadCapture) {
      throw new ForbiddenError("Email gate (lead capture) requires Link Pro plan or higher.");
    }

    // Check if slug is taken by another user
    if (dto.slug) {
      const { data: existing } = await supabaseAdmin
        .from("bio_pages")
        .select("id, user_id")
        .eq("slug", dto.slug)
        .single();

      if (existing && existing.user_id !== userId) {
        throw new ConflictError(`The slug "${dto.slug}" is already taken.`);
      }
    }

    const { data: existingPage } = await supabaseAdmin
      .from("bio_pages")
      .select("id")
      .eq("user_id", userId)
      .single();

    let data: BioPage;
    if (existingPage) {
      const result = await supabaseAdmin
        .from("bio_pages")
        .update({
          ...(dto.slug !== undefined ? { slug: dto.slug } : {}),
          ...(dto.display_name !== undefined ? { display_name: dto.display_name } : {}),
          ...(dto.bio !== undefined ? { bio: dto.bio } : {}),
          ...(dto.avatar_url !== undefined ? { avatar_url: dto.avatar_url } : {}),
          ...(dto.theme !== undefined ? { theme: dto.theme } : {}),
          ...(dto.custom_domain !== undefined ? { custom_domain: dto.custom_domain } : {}),
          ...(dto.lead_gate_enabled !== undefined ? { lead_gate_enabled: dto.lead_gate_enabled } : {}),
          ...(dto.remove_branding !== undefined ? { remove_branding: dto.remove_branding && userPlan !== "free" } : {}),
          ...(dto.is_published !== undefined ? { is_published: dto.is_published } : {}),
        })
        .eq("id", existingPage.id)
        .select()
        .single();

      if (result.error) throw new AppError(result.error.message, 500);
      data = result.data as BioPage;
    } else {
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("email, display_name")
        .eq("id", userId)
        .single();

      const defaultSlug = dto.slug ?? profile?.email?.split("@")[0] ?? `user-${Date.now()}`;

      const result = await supabaseAdmin
        .from("bio_pages")
        .insert({
          user_id: userId,
          slug: defaultSlug,
          display_name: dto.display_name ?? profile?.display_name ?? "Creator",
          bio: dto.bio ?? null,
          avatar_url: dto.avatar_url ?? null,
          theme: dto.theme ?? "minimal",
          custom_domain: dto.custom_domain ?? null,
          lead_gate_enabled: dto.lead_gate_enabled ?? false,
          remove_branding: (dto.remove_branding ?? false) && userPlan !== "free",
          is_published: dto.is_published ?? true,
        })
        .select()
        .single();

      if (result.error) throw new AppError(result.error.message, 500);
      data = result.data as BioPage;
    }

    return data;
  }

  async addLink(userId: string, userPlan: PlanTier, dto: CreateBioLinkDto): Promise<BioLink> {
    const limits = PLAN_LIMITS[userPlan];
    if (!limits.hasLinkInBio) {
      throw new ForbiddenError("Link-in-Bio requires Link Pro or higher.");
    }

    const { data: page } = await supabaseAdmin
      .from("bio_pages")
      .select("id")
      .eq("user_id", userId)
      .single();

    if (!page) throw new NotFoundError("Bio page — create your bio page first");

    // Free plan: 5-link cap
    if (userPlan === "free") {
      const { count } = await supabaseAdmin
        .from("bio_links")
        .select("*", { count: "exact", head: true })
        .eq("bio_page_id", page.id);

      if ((count ?? 0) >= 5) {
        throw new ForbiddenError("Free plan is limited to 5 links. Upgrade to add unlimited links.");
      }
    }

    // Get current max position
    const { data: lastLink } = await supabaseAdmin
      .from("bio_links")
      .select("position")
      .eq("bio_page_id", page.id)
      .order("position", { ascending: false })
      .limit(1)
      .single();

    const position = (lastLink?.position ?? -1) + 1;

    const { data, error } = await supabaseAdmin
      .from("bio_links")
      .insert({
        bio_page_id: page.id,
        label: dto.label,
        url: dto.url,
        is_active: dto.is_active ?? true,
        position,
        click_count: 0,
      })
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);
    return data as BioLink;
  }

  async updateLink(userId: string, linkId: string, dto: UpdateBioLinkDto): Promise<BioLink> {
    await this.assertLinkOwnership(userId, linkId);

    const { data, error } = await supabaseAdmin
      .from("bio_links")
      .update({
        ...(dto.label !== undefined ? { label: dto.label } : {}),
        ...(dto.url !== undefined ? { url: dto.url } : {}),
        ...(dto.is_active !== undefined ? { is_active: dto.is_active } : {}),
      })
      .eq("id", linkId)
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);
    return data as BioLink;
  }

  async reorderLinks(userId: string, dto: ReorderBioLinksDto): Promise<void> {
    // Verify ownership of bio page
    const { data: page } = await supabaseAdmin
      .from("bio_pages")
      .select("id")
      .eq("user_id", userId)
      .single();

    if (!page) throw new NotFoundError("Bio page");

    // Batch update positions
    await Promise.all(
      dto.ordered_ids.map((id, index) =>
        supabaseAdmin
          .from("bio_links")
          .update({ position: index })
          .eq("id", id)
          .eq("bio_page_id", page.id)
      )
    );
  }

  async deleteLink(userId: string, linkId: string): Promise<void> {
    await this.assertLinkOwnership(userId, linkId);
    const { error } = await supabaseAdmin.from("bio_links").delete().eq("id", linkId);
    if (error) throw new AppError(error.message, 500);
  }

  async recordLinkClick(linkId: string): Promise<void> {
    await supabaseAdmin.rpc("increment_bio_link_click", { p_link_id: linkId });
  }

  private async assertLinkOwnership(userId: string, linkId: string): Promise<void> {
      const { data: link } = await supabaseAdmin
        .from("bio_links")
        .select("id, bio_page_id")
        .eq("id", linkId)
        .single();

      if (!link) throw new NotFoundError("Bio link");

      const { data: page } = await supabaseAdmin
        .from("bio_pages")
        .select("user_id")
        .eq("id", link.bio_page_id)
        .single();

      if (!page || page.user_id !== userId) throw new NotFoundError("Bio link");
    }

    async generateDomainVerifyToken(userId: string, userPlan: PlanTier, dto: VerifyDomainDto): Promise<{ token: string; txtRecord: string }> {
      const limits = PLAN_LIMITS[userPlan];
      if (!limits.hasCustomDomain) {
        throw new ForbiddenError("Custom domain requires Link Pro plan or higher.");
      }

      const token = `driplink-verify=${randomBytes(20).toString("hex")}`;

      const { data: existingPage } = await supabaseAdmin
        .from("bio_pages")
        .select("id")
        .eq("user_id", userId)
        .single();

      if (existingPage) {
        // Bio page exists — just update the domain + token
        await supabaseAdmin
          .from("bio_pages")
          .update({
            custom_domain: dto.domain,
            domain_verify_token: token,
            domain_verified: false,
          })
          .eq("id", existingPage.id);
      } else {
        // Bio page doesn't exist yet — auto-create it
        const { data: profile } = await supabaseAdmin
          .from("profiles")
          .select("email, display_name")
          .eq("id", userId)
          .single();

        const defaultSlug = profile?.email?.split("@")[0] ?? `user-${Date.now()}`;

        await supabaseAdmin
          .from("bio_pages")
          .insert({
            user_id: userId,
            slug: defaultSlug,
            display_name: profile?.display_name ?? "Creator",
            bio: null,
            avatar_url: null,
            theme: "minimal",
            custom_domain: dto.domain,
            domain_verify_token: token,
            domain_verified: false,
            lead_gate_enabled: false,
            remove_branding: false,
            is_published: true,
          });
      }

      return {
        token,
        txtRecord: `Add a DNS TXT record to ${dto.domain}:\n  Name: @\n  Value: ${token}`,
      };
    }

    // NEW — checks DNS TXT records to confirm the user owns the domain
    async checkDomainOwnership(userId: string): Promise<{ verified: boolean; domain: string }> {
      const { data: page } = await supabaseAdmin
        .from("bio_pages")
        .select("id, custom_domain, domain_verify_token, domain_verified")
        .eq("user_id", userId)
        .single();

      if (!page) throw new NotFoundError("Bio page");
      if (!page.custom_domain || !page.domain_verify_token) {
        throw new AppError("No pending domain verification found. Call /bio/domain/verify-token first.", 400);
      }
      if (page.domain_verified) {
        return { verified: true, domain: page.custom_domain };
      }

      // Look up TXT records
      let txtRecords: string[][] = [];
      try {
        txtRecords = await dns.resolveTxt(page.custom_domain);
      } catch {
        return { verified: false, domain: page.custom_domain };
      }

      const flat = txtRecords.flat();
      const matched = flat.some((r) => r === page.domain_verify_token);

      if (matched) {
        await supabaseAdmin
          .from("bio_pages")
          .update({ domain_verified: true })
          .eq("id", page.id);
      }

      return { verified: matched, domain: page.custom_domain };
    }
  }

export const bioService = new BioService();
