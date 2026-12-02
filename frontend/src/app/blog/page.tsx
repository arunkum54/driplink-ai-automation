import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { ArrowRight, Clock } from "lucide-react";

export const metadata: Metadata = {
  title: "Blog — Instagram DM automation tips for Indian creators",
  description:
    "Guides, tutorials, and strategies for Indian Instagram creators. Learn AutoDM setup, lead generation from Reels, AI DM automation, and ManyChat alternatives.",
  alternates: { canonical: "https://driplink.in/blog" },
  openGraph: {
    title: "DripLink Blog — Instagram automation for Indian creators",
    description: "Tutorials and strategies on AutoDM, lead generation, and Instagram growth for India.",
    url: "https://driplink.in/blog",
  },
};

const posts = [
  {
    slug: "manychat-alternative-india",
    title: "Best ManyChat alternative in India 2026 (cheaper, Hindi support, UPI)",
    desc: "ManyChat charges ₹1,300+/month and doesn't support UPI or Hindi. Here are the best Indian alternatives — and why DripLink wins on every metric.",
    tag: "Comparison",
    readTime: "7 min read",
    date: "June 2026",
  },
  {
    slug: "instagram-autodm-tutorial",
    title: "How to set up Instagram AutoDM in 5 minutes (step-by-step)",
    desc: "A complete walkthrough: create your first keyword trigger, write your DM, set a follower gate, and go live — without risking your Instagram account.",
    tag: "Tutorial",
    readTime: "5 min read",
    date: "June 2026",
  },
  {
    slug: "instagram-leads-reels",
    title: "How to capture leads from Instagram Reels in India",
    desc: "The comment-to-DM-to-email funnel explained. How Indian coaches, D2C brands, and creators are building lead lists of 10,000+ from a single Reel.",
    tag: "Strategy",
    readTime: "6 min read",
    date: "May 2026",
  },
  {
    slug: "ai-dm-instagram",
    title: "How to use AI to reply to Instagram DMs automatically (Hindi + English)",
    desc: "Train an AI on your FAQ and let it handle 90% of your DM follow-ups — in Hindi or English. DripLink's AI DM Concierge explained.",
    tag: "AI",
    readTime: "5 min read",
    date: "May 2026",
  },
  {
    slug: "instagram-creator-tools-india",
    title: "10 best Instagram creator tools for India in 2026",
    desc: "From AutoDM to analytics to link-in-bio — the complete toolkit every Indian creator needs. Includes INR pricing and UPI payment options.",
    tag: "Roundup",
    readTime: "9 min read",
    date: "April 2026",
  },
];

const tagColors: Record<string, string> = {
  Comparison: "info",
  Tutorial: "default",
  Strategy: "purple",
  AI: "info",
  Roundup: "default",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Blog",
  name: "DripLink Blog",
  url: "https://driplink.in/blog",
  description: "Instagram DM automation guides for Indian creators",
  blogPost: posts.map((p) => ({
    "@type": "BlogPosting",
    headline: p.title,
    description: p.desc,
    url: `https://driplink.in/blog/${p.slug}`,
    datePublished: p.date,
    author: { "@type": "Organization", name: "DripLink" },
  })),
};

export default function BlogPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="min-h-screen bg-[var(--background)] pt-24 pb-20 px-4">
        <div className="max-w-4xl mx-auto">

          {/* Header */}
          <div className="text-center mb-14">
            <Badge variant="default" className="mb-4">Blog</Badge>
            <h1 className="text-[36px] sm:text-[48px] font-extrabold text-[var(--text-primary)] tracking-tight mb-4">
              Instagram automation for Indian creators
            </h1>
            <p className="text-[17px] text-[var(--text-secondary)] max-w-xl mx-auto">
              Tutorials, strategies, and comparisons — all written for the Indian creator economy.
            </p>
          </div>

          {/* Posts */}
          <div className="space-y-4">
            {posts.map((post) => (
              <Link
                key={post.slug}
                href={`/blog/${post.slug}`}
                className="group block p-6 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)] transition-all duration-200"
              >
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <Badge variant={tagColors[post.tag] as any} className="text-[10px]">{post.tag}</Badge>
                      <span className="flex items-center gap-1 text-[12px] text-[var(--text-muted)]">
                        <Clock size={11} aria-hidden="true" /> {post.readTime}
                      </span>
                      <span className="text-[12px] text-[var(--text-muted)]">{post.date}</span>
                    </div>
                    <h2 className="text-[16px] font-semibold text-[var(--text-primary)] mb-2 leading-snug group-hover:text-[var(--accent)] transition-colors">
                      {post.title}
                    </h2>
                    <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                      {post.desc}
                    </p>
                  </div>
                  <ArrowRight
                    size={18}
                    aria-hidden="true"
                    className="text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors flex-shrink-0 mt-1"
                  />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
