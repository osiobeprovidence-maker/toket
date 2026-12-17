import { useEffect, useState } from 'react';
import { AlertTriangle, Files, HardDrive, ShieldCheck } from 'lucide-react';
import {
  AdminStorageData,
  fetchAdminStorage,
  formatBytes,
} from '../../services/adminApi';
import { HorizontalBreakdownCard, TimeSeriesChart } from './AdminCharts';

const FORMAT_COLORS: Record<string, string> = {
  pdf: '#2563EB',
  png: '#0F172A',
  jpg: '#475569',
  webp: '#0284C7',
};

export function AdminStorageView() {
  const [data, setData] = useState<AdminStorageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchAdminStorage()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load storage telemetry.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
        {error}
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
            File & Storage Monitoring
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Cumulative platform storage consumption, format distribution, and per-account footprint.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-[#475569]">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
          <span>Read-only policy · User files are never auto-deleted</span>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Total Storage Consumed</span>
            <HardDrive className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="font-display mt-3 text-2xl font-bold tabular-nums text-[#0F172A]">
            {formatBytes(data.summary.totalStorageBytes)}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Across all user accounts</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Stored Ticket Files</span>
            <Files className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="font-display mt-3 text-2xl font-bold tabular-nums text-[#0F172A]">
            {data.summary.storedFilesCount}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">PDFs, PNG, JPG & WEBP passes</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Average File Size</span>
            <HardDrive className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="font-display mt-3 text-2xl font-bold tabular-nums text-[#0F172A]">
            {formatBytes(data.summary.avgFileSizeBytes)}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Per attached ticket document</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Failed Upload Attempts</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </div>
          <p className="font-display mt-3 text-2xl font-bold tabular-nums text-[#0F172A]">
            {data.summary.failedUploadsCount}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Logged error diagnostics</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <TimeSeriesChart
            title="Cumulative Storage Growth (30 Days)"
            subtitle="Total platform storage footprint over time"
            data={data.storageGrowth}
            xKey="date"
            series={[
              { key: 'cumulativeBytes', label: 'Cumulative Storage', color: '#2563EB' },
            ]}
            valueFormatter={(val) => formatBytes(val)}
            height={220}
          />
        </div>

        <HorizontalBreakdownCard
          title="File Format Distribution"
          subtitle="Breakdown by stored document format"
          items={data.formatDistribution.map((f) => ({
            label: f.format.toUpperCase(),
            value: f.totalBytes,
            secondaryLabel: `${f.fileCount} ${f.fileCount === 1 ? 'file' : 'files'} · ${formatBytes(f.totalBytes)}`,
            color: FORMAT_COLORS[f.format] ?? '#475569',
          }))}
        />
      </div>

      {/* Per-User Storage Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="font-display text-sm font-semibold text-[#0F172A]">
            Storage Usage by Account
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4 text-right">Stored Files</th>
                <th className="py-3 px-4 text-right">Failed</th>
                <th className="py-3 px-4 text-right">Storage Consumed</th>
                <th className="py-3 px-4">Account Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {data.perUserStorage.map((row) => (
                <tr key={row.userId} className="hover:bg-slate-50/60">
                  <td className="py-3 px-4">
                    <p className="font-medium text-[#0F172A]">{row.name}</p>
                    <p className="text-[11px] text-[#64748B]">{row.email}</p>
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-[#0F172A]">
                    {row.fileCount}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-[#475569]">
                    {row.failedCount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-medium tabular-nums text-[#0F172A]">
                    {formatBytes(row.storageBytes)}
                  </td>
                  <td className="py-3 px-4 capitalize">
                    <span
                      className={row.status === 'active' ? 'text-emerald-700' : 'text-red-600'}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
