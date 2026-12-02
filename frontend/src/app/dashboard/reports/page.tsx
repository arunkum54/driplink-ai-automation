"use client";
import React, { useState,  useEffect, } from "react";
import { FileText, Download, Share2, Sparkles, BarChart3, Users, MousePointerClick, MessageCircle, Calendar } from "lucide-react";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { UpgradeGate } from "@/components/ui/UpgradeGate";
import { formatNumber } from "@/lib/utils";
import { useAuthStore } from "@/lib/auth-store"; 
import { useAppStore } from "@/lib/store";
import { api } from "@/lib/api";  

const mockCampaigns = [
  { id: "1", name: "Summer Skincare Campaign", brand: "NaturGlow", post: "Summer Skincare Routine", date: "Jun 20", dms: 4200, clicks: 3100, leads: 1200, purchases: 42 },
  { id: "2", name: "Budget Hacks Promo", brand: "FinanceWise", post: "5 Budget Hacks", date: "Jun 22", dms: 2840, clicks: 2100, leads: 720, purchases: 28 },
];

function CampaignReport({ campaign, isIgConnected }: { campaign: typeof mockCampaigns[0]; isIgConnected: boolean }) {
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    setGenerating(true);
    await new Promise((r) => setTimeout(r, 1500));
    setGenerating(false);
  };

  // FIXED: Share copies a mock shareable URL to clipboard
  const handleShare = async () => {
      let shareUrl = `${window.location.origin}/reports/${campaign.id}`;
      if (isIgConnected) {
        const { data } = await api.reportsShare(campaign.id);
        if (data?.url) shareUrl = data.url;
      }
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card className="overflow-hidden">
      {/* Header bar */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">{campaign.name}</h3>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="info">{campaign.brand}</Badge>
            <div className="flex items-center gap-1.5 text-[12px] text-[var(--text-muted)]">
              <Calendar size={11} />
              {campaign.date}
            </div>
            <span className="text-[12px] text-[var(--text-muted)]">Post: {campaign.post}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" icon={<Share2 size={13} />} onClick={handleShare}>
            {copied ? "Copied!" : "Share"}
          </Button>
          <Button size="sm" loading={generating} onClick={handleGenerate} icon={<Download size={13} />}>
            Download PDF
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        {[
          { label: "DMs Sent", value: campaign.dms, icon: <MessageCircle size={14} />, color: "var(--accent)" },
          { label: "Link Clicks", value: campaign.clicks, icon: <MousePointerClick size={14} />, color: "var(--pink)" },
          { label: "Leads Captured", value: campaign.leads, icon: <Users size={14} />, color: "var(--green)" },
          { label: "Purchases", value: campaign.purchases, icon: <BarChart3 size={14} />, color: "var(--yellow)" },
        ].map((s) => (
          <div key={s.label} className="bg-[var(--surface-2)] rounded-[var(--radius-sm)] p-3 text-center">
            <div className="flex justify-center mb-1.5" style={{ color: s.color }}>{s.icon}</div>
            <p className="text-[20px] font-bold text-[var(--text-primary)]">{formatNumber(s.value)}</p>
            <p className="text-[11px] text-[var(--text-muted)]">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Funnel visual */}
      <div>
        <p className="text-[12px] font-medium text-[var(--text-muted)] mb-2.5">Conversion Funnel</p>
        <div className="space-y-1.5">
          {[
            { label: "DMs Sent", value: campaign.dms, color: "#7C5CFC", pct: 100 },
            { label: "Clicks", value: campaign.clicks, color: "#FF4D8F", pct: (campaign.clicks / campaign.dms) * 100 },
            { label: "Leads", value: campaign.leads, color: "#22D07A", pct: (campaign.leads / campaign.dms) * 100 },
            { label: "Purchases", value: campaign.purchases, color: "#FFB547", pct: (campaign.purchases / campaign.dms) * 100 },
          ].map((step) => (
            <div key={step.label} className="flex items-center gap-3">
              <span className="text-[12px] text-[var(--text-muted)] w-24 flex-shrink-0">{step.label}</span>
              <div className="flex-1 h-5 bg-[var(--surface-3)] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700 flex items-center justify-end pr-2"
                  style={{ width: `${step.pct}%`, background: step.color }}
                >
                  <span className="text-white text-[10px] font-semibold">{formatNumber(step.value)}</span>
                </div>
              </div>
              <span className="text-[12px] text-[var(--text-muted)] w-10 flex-shrink-0 text-right">
                {step.pct.toFixed(0)}%
              </span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

export default function ReportsPage() {
  const [generating, setGenerating] = useState(false);

  const { igAccounts } = useAuthStore();
  const { isPreviewingPlan } = useAppStore();
  const isIgConnected = igAccounts.length > 0 && !isPreviewingPlan;
  const [campaigns, setCampaigns] = useState(mockCampaigns);

  useEffect(() => {
    if (!isIgConnected) return;
    api.reportsList().then(({ data }) => {
      if (data?.items) setCampaigns(data.items);
    });
  }, [isIgConnected]);

  return (
    <DashboardLayout title="Brand Reports" subtitle="Auto-generated campaign PDFs for sponsors">
      <UpgradeGate
        feature="brandReports"
        mode="replace"
        message="Brand PDF reports are exclusive to Creator Pro and Agency plans."
      >
      {/* ADD — preview banner */}
      {!isIgConnected && (
        <div className="mb-4 flex items-center gap-2.5 px-4 py-2.5 rounded-[var(--radius)] bg-[var(--accent-dim)] border border-[var(--accent)]40 text-[12px] text-[var(--accent-hover)]">
          <span>👁️</span>
          <span><strong>Preview mode</strong> — sample reports shown. Connect Instagram to generate real brand reports.</span>
        </div>
      )}
      {/* Hero banner */}
      <div className="mb-5 relative overflow-hidden bg-gradient-to-br from-[var(--accent-dim)] via-[var(--surface)] to-[var(--pink-dim)] border border-[var(--accent)]20 rounded-[var(--radius-lg)] p-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Sparkles size={16} className="text-[var(--accent)]" />
              <span className="text-[12px] font-semibold text-[var(--accent-hover)] uppercase tracking-wider">Auto-generate</span>
            </div>
            <h2 className="text-[18px] font-bold text-[var(--text-primary)] mb-1">
              Show brands you deliver ROI
            </h2>
            <p className="text-[13px] text-[var(--text-muted)] max-w-md">
              DripLink generates professional PDF reports per campaign with DMs, clicks, leads, and purchases — automatically.
            </p>
          </div>
          <Button
            loading={generating}
            onClick={async () => {
              setGenerating(true);
              if (isIgConnected) {
                const { data } = await api.reportsCreate({ source: "manual" });
                if (data) setCampaigns((prev) => [data, ...prev]);
              } else {
                await new Promise(r => setTimeout(r, 1500)); // mock delay
              }
              setGenerating(false);
            }}
            icon={<FileText size={15} />}
            className="flex-shrink-0"
          >
            Generate New Report
          </Button>
        </div>
      </div>

      {/* Campaigns */}
      <div className="space-y-4">
        <h3 className="text-[14px] font-semibold text-[var(--text-secondary)]">Past Campaigns ({campaigns.length})</h3>
          {campaigns.map((c) => (
            <CampaignReport key={c.id} campaign={c} isIgConnected={isIgConnected} />
          ))}
      </div>

      {/* PDF preview mockup */}
      <Card className="mt-4">
        <CardHeader>
          <CardTitle>PDF Preview</CardTitle>
          <Badge variant="info">Creator Pro feature</Badge>
        </CardHeader>
        <div className="aspect-[4/3] bg-[var(--surface-2)] rounded-[var(--radius)] flex flex-col items-center justify-center border-2 border-dashed border-[var(--border)] gap-3">
          <FileText size={36} className="text-[var(--text-muted)]" />
          <div className="text-center">
            <p className="text-[14px] font-medium text-[var(--text-secondary)]">Brand Report PDF</p>
            <p className="text-[12px] text-[var(--text-muted)]">White-labelled, shareable, and downloadable</p>
          </div>
          <Button size="sm" variant="outline">Preview Sample PDF</Button>
        </div>
      </Card>

      {/* White-label upsell — Agency exclusive */}
      <div className="mt-4">
        <UpgradeGate
          feature="whiteLabelReports"
          mode="blur"
          message="White-labelled reports (your own logo, no DripLink branding) are an Agency plan feature"
        >
          <Card>
            <CardHeader>
              <CardTitle>White-Label Settings</CardTitle>
              <Badge variant="success" dot>Active</Badge>
            </CardHeader>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Reports are generated with your own logo and branding, with no mention of DripLink — ideal for agencies presenting to client brands.
            </p>
          </Card>
        </UpgradeGate>
      </div>
      </UpgradeGate>
    </DashboardLayout>
  );
}