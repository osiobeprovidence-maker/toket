import { useEffect, useState } from 'react';
import {
  AdminAnalyticsData,
  fetchAdminAnalytics,
  formatBytes,
} from '../../services/adminApi';
import { HorizontalBreakdownCard, TimeSeriesChart } from './AdminCharts';

export function AdminAnalyticsView() {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [data, setData] = useState<AdminAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void fetchAdminAnalytics(days)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load analytics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [days]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
            Analytics & Reports
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Registration trends, active engagement, upload format ratios, and storage growth.
          </p>
        </div>

        <div
          role="group"
          aria-label="Analytics timeframe"
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 self-start"
        >
          {([7, 30, 90] as const).map((windowDays) => (
            <button
              key={windowDays}
              type="button"
              onClick={() => setDays(windowDays)}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                days === windowDays
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {windowDays}D
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
      ) : data ? (
        <>
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-[#64748B]">Registered Users</p>
              <p className="font-display mt-2 text-2xl font-bold tabular-nums text-[#0F172A]">
                {data.totals.totalRegisteredUsers}
              </p>
              <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                {data.totals.monthlyActiveUsers} active in last 30d
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-[#64748B]">Upload Success Rate</p>
              <p className="font-display mt-2 text-2xl font-bold tabular-nums text-emerald-700">
                {data.totals.successRate}%
              </p>
              <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                {data.totals.successCount} succeeded · {data.totals.failedCount} failed
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-[#64748B]">PDF Ticket Passes</p>
              <p className="font-display mt-2 text-2xl font-bold tabular-nums text-[#0F172A]">
                {data.totals.pdfUploads}
              </p>
              <p className="mt-0.5 text-xs text-[#64748B]">Document uploads</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-[#64748B]">Image & Screenshot Passes</p>
              <p className="font-display mt-2 text-2xl font-bold tabular-nums text-[#0F172A]">
                {data.totals.imageUploads}
              </p>
              <p className="mt-0.5 text-xs text-[#64748B]">
                + {data.totals.manualEntries} manual passes
              </p>
            </div>
          </div>

          {/* Trend Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <TimeSeriesChart
              title={`User Registration Trends (${days}D)`}
              subtitle="Daily new tocket account signups"
              data={data.registrationsTrend}
              xKey="date"
              series={[{ key: 'registrations', label: 'New Users', color: '#2563EB' }]}
            />

            <TimeSeriesChart
              title={`Daily Active vs Monthly Active Users (${days}D)`}
              subtitle="Daily active wallets compared against 30-day rolling active baseline"
              data={data.activeUsersTrend}
              xKey="date"
              series={[
                { key: 'mau', label: 'MAU Baseline', color: '#94A3B8' },
                { key: 'dau', label: 'DAU', color: '#0F172A' },
              ]}
            />

            <TimeSeriesChart
              title={`Ticket Upload Trends & Error Rate (${days}D)`}
              subtitle="Successful vs failed upload volume"
              data={data.uploadTrends}
              xKey="date"
              series={[
                { key: 'success', label: 'Successful', color: '#2563EB' },
                { key: 'failed', label: 'Failed', color: '#DC2626' },
              ]}
            />

            <TimeSeriesChart
              title={`PDF vs Image Upload Activity (${days}D)`}
              subtitle="Comparison of document PDFs against raster images/screenshots"
              data={data.uploadTrends}
              xKey="date"
              series={[
                { key: 'pdf', label: 'PDF', color: '#2563EB' },
                { key: 'image', label: 'Image / Screenshot', color: '#0EA5E9' },
              ]}
            />

            <TimeSeriesChart
              title={`Storage Growth (${days}D)`}
              subtitle="Cumulative file bytes retained across tocket wallets"
              data={data.storageGrowth}
              xKey="date"
              series={[
                { key: 'cumulativeBytes', label: 'Total Bytes', color: '#0F172A' },
              ]}
              valueFormatter={(v) => formatBytes(v)}
            />

            <HorizontalBreakdownCard
              title="Format & Upload Health Breakdown"
              subtitle="Overall platform upload ratios"
              items={[
                {
                  label: 'Successful Uploads',
                  value: data.totals.successCount,
                  secondaryLabel: `${data.totals.successCount} (${data.totals.successRate}%)`,
                  color: '#16A34A',
                },
                {
                  label: 'Failed Uploads',
                  value: data.totals.failedCount,
                  secondaryLabel: `${data.totals.failedCount} (${data.totals.failureRate}%)`,
                  color: '#DC2626',
                },
                {
                  label: 'PDF Uploads',
                  value: data.totals.pdfUploads,
                  secondaryLabel: `${data.totals.pdfUploads} files`,
                  color: '#2563EB',
                },
                {
                  label: 'Image / Screenshot Uploads',
                  value: data.totals.imageUploads,
                  secondaryLabel: `${data.totals.imageUploads} files`,
                  color: '#0284C7',
                },
              ]}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}
