import type { Metadata } from "next";
import { Badge } from "@/components/ui/Badge";

export const metadata: Metadata = {
  title: "Privacy policy | DripLink",
  description: "DripLink privacy policy. How we collect, use, and protect your data. GDPR and Indian IT Act compliant.",
  alternates: { canonical: "https://driplink.in/privacy" },
  robots: { index: true, follow: false },
};

const sections = [
  {
    title: "1. Information we collect",
    content: `When you create a DripLink account, we collect your name, email address, and Instagram account ID via Meta's official OAuth flow. We never collect or store your Instagram password.

When your followers interact with your AutoDM rules, we collect: the follower's Instagram username, the comment text (only the keyword match), the timestamp, and — if they submit a lead capture form — the email address or phone number they enter voluntarily.

We collect usage data (pages visited, features used, clicks) to improve the product. This is anonymised and aggregated.`,
  },
  {
    title: "2. How we use your data",
    content: `We use your account data to provide the DripLink service — sending AutoDMs, operating your link-in-bio, tracking analytics, and generating PDF reports.

We use follower lead data solely to deliver it to you (the creator). We do not sell, share, or use follower lead data for any other purpose.

We use anonymised usage data to improve DripLink features and fix bugs.`,
  },
  {
    title: "3. Data storage and security",
    content: `DripLink data is stored on servers located in India and the European Union. We use AES-256 encryption at rest and TLS 1.3 in transit.

We retain your account data for as long as your account is active. On account deletion, all personal data is purged within 30 days.

Lead data (emails, phone numbers captured via your bio page) is retained until you export and delete it, or until your account is deleted.`,
  },
  {
    title: "4. Meta / Instagram API",
    content: `DripLink is an Official Meta Tech Partner and uses Meta's Messaging API exclusively. We do not use any third-party Instagram automation tools, browser bots, or scraping.

Follower usernames and comment data received via Meta's API are used only to trigger your AutoDM rules. This data is not stored beyond 24 hours unless you explicitly save it.`,
  },
  {
    title: "5. Third-party services",
    content: `We use Razorpay for payment processing. Your payment information is processed entirely by Razorpay and never stored on DripLink servers.

We use Anthropic's Claude API to power the AI DM Concierge. Conversation data sent to the AI is not used to train Anthropic's models and is subject to Anthropic's data processing agreement.`,
  },
  {
    title: "6. Your rights",
    content: `You may request a copy of all data we hold about you by emailing privacy@driplink.in. We will respond within 72 hours.

You may request deletion of your account and all associated data at any time from Settings → Account → Delete Account.

If you are located in the European Union, you have rights under GDPR including the right to access, rectify, and erase your personal data.`,
  },
  {
    title: "7. Contact",
    content: `For privacy questions or data requests, contact us at privacy@driplink.in or write to:

DripLink Technologies Pvt. Ltd.
India

Last updated: June 2026`,
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[var(--background)] pt-24 pb-20 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="mb-10">
          <Badge variant="default" className="mb-4">Legal</Badge>
          <h1 className="text-[32px] sm:text-[40px] font-extrabold text-[var(--text-primary)] tracking-tight mb-3">
            Privacy policy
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
