import type { Metadata } from "next";
import { Badge } from "@/components/ui/Badge";

export const metadata: Metadata = {
  title: "Terms of service | DripLink",
  description: "DripLink terms of service. Rules for using DripLink's AutoDM platform, payment terms, and account policies.",
  alternates: { canonical: "https://driplink.in/terms" },
  robots: { index: true, follow: false },
};

const sections = [
  {
    title: "1. Acceptance of terms",
    content: `By creating a DripLink account or using any DripLink service, you agree to these Terms of Service. If you do not agree, do not use DripLink.

These terms constitute a legal agreement between you and DripLink Technologies Pvt. Ltd., a company registered in India.`,
  },
  {
    title: "2. Description of service",
    content: `DripLink provides Instagram DM automation tools including AutoDM (keyword-triggered direct messages), AI DM Concierge (AI-powered follow-up replies), Smart link-in-bio (lead-capture pages), and Analytics & Reports.

DripLink operates via Meta's official Messaging API and is an Official Meta Tech Partner. Use of DripLink is also subject to Meta's Platform Terms and Instagram's Community Guidelines.`,
  },
  {
    title: "3. Acceptable use",
    content: `You may use DripLink only for lawful purposes. You must not use DripLink to:

- Send spam, unsolicited commercial messages, or misleading content
- Violate Instagram's Community Guidelines or Meta's Platform Terms
- Impersonate another person or entity
- Collect personal data without consent or a lawful basis
- Promote illegal products, services, or activities
- Send DMs that harass, threaten, or harm recipients

Violation of these rules will result in immediate account suspension without refund.`,
  },
  {
    title: "4. Account and billing",
    content: `You are responsible for all activity that occurs under your DripLink account. Keep your login credentials secure.

Paid plans are billed monthly or annually in INR via Razorpay. Prices are displayed on the Pricing page and may change with 30 days notice.

Annual plans are non-refundable after 14 days. Monthly plans can be cancelled anytime; cancellation takes effect at the end of the current billing period. No prorated refunds on monthly plans.`,
  },
  {
    title: "5. Lead data and PDPA compliance",
    content: `Lead data (emails and phone numbers) collected via your DripLink link-in-bio page are collected by you (the creator), with DripLink acting as a data processor on your behalf.

You are responsible for: having a lawful basis to collect personal data, displaying a privacy notice on your lead capture page, and complying with applicable data protection laws including India's Digital Personal Data Protection Act 2023.`,
  },
  {
    title: "6. Intellectual property",
    content: `DripLink's software, brand, and content are owned by DripLink Technologies Pvt. Ltd. and protected by copyright and trademark law.

Your content (DM templates, FAQ documents, bio pages) remains yours. By uploading content, you grant DripLink a limited licence to process it solely to provide the service.`,
  },
  {
    title: "7. Limitation of liability",
    content: `DripLink is provided 'as is'. We do not guarantee that the service will be uninterrupted or error-free.

To the maximum extent permitted by law, DripLink's total liability to you for any claim is limited to the amount you paid DripLink in the 3 months preceding the claim.

DripLink is not liable for: loss of leads or revenue due to Instagram API outages, Meta policy changes, or account bans that result from your own violations of Meta's terms.`,
  },
  {
    title: "8. Governing law",
    content: `These terms are governed by the laws of India. Disputes shall be resolved in the courts of Mumbai, Maharashtra, India.

For any questions about these terms, contact legal@driplink.in.

Last updated: June 2026`,
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[var(--background)] pt-24 pb-20 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="mb-10">
          <Badge variant="default" className="mb-4">Legal</Badge>
          <h1 className="text-[32px] sm:text-[40px] font-extrabold text-[var(--text-primary)] tracking-tight mb-3">
            Terms of service
          </h1>
          <p className="text-[14px] text-[var(--text-muted)]">Last updated: June 2026</p>
        </div>

        <div className="space-y-8">
          {sections.map((s) => (
            <div key={s.title}>
              <h2 className="text-[16px] font-bold text-[var(--text-primary)] mb-3">{s.title}</h2>
              <div className="text-[14px] text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                {s.content}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
