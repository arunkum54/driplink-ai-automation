"use client";
import React, { useState, useEffect  } from "react";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend
} from "recharts";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { UpgradeGate } from "@/components/ui/UpgradeGate";
import { mockDmAnalytics, mockTopPosts } from "@/lib/mock-data";
import { formatNumber } from "@/lib/utils";
import { useAuthStore } from "@/lib/auth-store";
import { useAppStore } from "@/lib/store";
import { api } from "@/lib/api";                

const TIME_RANGES = ["7d", "14d", "30d", "90d"];


interface TooltipPayloadItem {
  name: string;
  value: number;
  color: string;
}

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: TooltipPayloadItem[]; label?: string }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[var(--surface-3)] border border-[var(--border)] rounded-[var(--radius-sm)] p-3 text-[12px]">
      <p className="text-[var(--text-muted)] mb-2">{label}</p>
      {payload.map((e, i) => (
        <div key={i} className="flex items-center gap-2 mb-1">
          <span className="w-2 h-2 rounded-full" style={{ background: e.color }} />
          <span className="text-[var(--text-secondary)]">{e.name}:</span>
          <span className="text-[var(--text-primary)] font-semibold">{formatNumber(e.value)}</span>
        </div>
      ))}
    </div>
  );
};

export default function AnalyticsPage() {
  const [range, setRange] = useState("14d");
  const { igAccounts } = useAuthStore();
  const { isPreviewingPlan } = useAppStore();
  const isIgConnected = igAccounts.length > 0 && !isPreviewingPlan;

  const [dmAnalytics, setDmAnalytics]     = useState(mockDmAnalytics);
  const [topPosts, setTopPosts]           = useState(mockTopPosts);
  const [sourceData, setSourceData]       = useState([
    { name: "Reels", value: 58, color: "#7C5CFC" },
    { name: "Posts", value: 24, color: "#22D07A" },
    { name: "Stories", value: 12, color: "#FF4D8F" },
    { name: "Bio Link", value: 6, color: "#FFB547" },
  ]);

  useEffect(() => {
    if (!isIgConnected) return;
    api.analyticsTimeline(range).then(({ data }) => { if (data) setDmAnalytics(data); });
    api.analyticsTopPosts().then(({ data }) => { if (data) setTopPosts(data); });
    api.analyticsTrafficSources().then(({ data }) => { if (data) setSourceData(data); });
  }, [isIgConnected, range]);

  return (
    <DashboardLayout title="Analytics" subtitle="Per-post attribution & funnel data">
      <UpgradeGate
        feature="analytics"
        mode="replace"
        message="Analytics is available on DM Starter and above. Link Pro alone doesn't include a dashboard."
      > 
        {/* Preview mode banner */}
        {!isIgConnected && (
          <div className="mb-4 flex items-center gap-2.5 px-4 py-2.5 rounded-[var(--radius)] bg-[var(--accent-dim)] border border-[var(--accent)]40 text-[12px] text-[var(--accent-hover)]">
            <span>👁️</span>
            <span><strong>Preview mode</strong> — sample data shown. Connect Instagram to see real analytics.</span>
          </div>
        )}

        {/* Range picker */}
        <div className="flex items-center gap-1 mb-5 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-sm)] p-1 w-fit">
          {TIME_RANGES.map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`px-3 py-1.5 rounded-[var(--radius-sm)] text-[13px] font-medium transition-all ${
                range === r
                  ? "bg-[var(--accent)] text-white shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {/* Main chart — included in "basic analytics", available from DM Starter */}
        <Card className="mb-4">
          <CardHeader>
            <CardTitle>DMs → Clicks → Leads Funnel</CardTitle>
            <Badge variant="info">Last {range}</Badge>
          </CardHeader>
          <div className="h-64 -mx-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dmAnalytics} barCategoryGap="20%" margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: "var(--text-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "var(--text-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: "var(--surface-2)" }} />
                <Legend
                  iconType="circle" iconSize={8}
                  formatter={(v) => <span style={{ color: "var(--text-secondary)", fontSize: 12 }}>{v}</span>}
                />
                <Bar dataKey="dms" name="DMs Sent" fill="#7C5CFC" radius={[3, 3, 0, 0]} />
                <Bar dataKey="clicks" name="Clicks" fill="#FF4D8F" radius={[3, 3, 0, 0]} />
                <Bar dataKey="leads" name="Leads" fill="#22D07A" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Per-post breakdown — Creator plan and above */}
        <UpgradeGate feature="perPostAnalytics" mode="blur" message="Per-post analytics available from Creator plan onward">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
            {/* Source breakdown */}
            <Card>
              <CardHeader>
                <CardTitle>Traffic Source</CardTitle>
              </CardHeader>
              <div className="flex items-center gap-4">
                <div className="h-44 w-44 flex-shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={sourceData} cx="50%" cy="50%" innerRadius={40} outerRadius={70} paddingAngle={3} dataKey="value">
                        {sourceData.map((entry, index) => (
                          <Cell key={index} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => [`${v}%`]} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-3 flex-1">
                  {sourceData.map((s) => (
                    <div key={s.name} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: s.color }} />
                        <span className="text-[13px] text-[var(--text-secondary)]">{s.name}</span>
                      </div>
                      <span className="text-[13px] font-semibold text-[var(--text-primary)]">{s.value}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            {/* Lead conversion */}
            <Card>
              <CardHeader>
                <CardTitle>Lead Conversion Rate</CardTitle>
              </CardHeader>
              <div className="h-44 -mx-1">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dmAnalytics.slice(-7)} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: "var(--text-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "var(--text-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomTooltip />} cursor={{ stroke: "var(--border)" }} />
                    <Line
                      type="monotone"
                      dataKey="leads"
                      name="Leads"
                      stroke="#22D07A"
                      strokeWidth={2.5}
                      dot={{ fill: "#22D07A", r: 3 }}
                      activeDot={{ r: 5, fill: "#22D07A" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Top posts */}
          <Card>
            <CardHeader>
              <CardTitle>Top Performing Posts</CardTitle>
              <Badge variant="info">By DMs generated</Badge>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border)]">
                    {["Post", "Type", "DMs", "Leads", "Clicks", "Date"].map((h) => (
                      <th key={h} className="text-left px-3 pb-3 text-[12px] font-medium text-[var(--text-muted)]">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {topPosts.map((p, i) => (
                    <tr key={i} className="border-b border-[var(--border-subtle)] hover:bg-[var(--surface-2)] transition-colors">
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-[var(--text-muted)] w-5 flex-shrink-0">{i + 1}.</span>
                          <span className="text-[var(--text-primary)] font-medium">{p.post}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3"><Badge variant="default">{p.type}</Badge></td>
                      <td className="px-3 py-3 font-semibold text-[var(--accent)]">{formatNumber(p.dms)}</td>
                      <td className="px-3 py-3 font-semibold text-[var(--green)]">{formatNumber(p.leads)}</td>
                      <td className="px-3 py-3 font-semibold text-[var(--pink)]">{formatNumber(p.clicks)}</td>
                      <td className="px-3 py-3 text-[var(--text-muted)]">{p.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </UpgradeGate>
      </UpgradeGate>
    </DashboardLayout>
  );
}
