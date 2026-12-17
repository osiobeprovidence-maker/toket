import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  HardDrive,
  LifeBuoy,
  Ticket,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  AdminOverviewData,
  formatBytes,
  formatDateTimeShort,
} from '../../services/adminApi';
import { TimeSeriesChart } from './AdminCharts';

interface AdminOverviewViewProps {
  data: AdminOverviewData | null;
  loading: boolean;
  error: string | null;
  onNavigateTab: (tab: 'users' | 'tickets' | 'storage' | 'support' | 'security') => void;
}

export function AdminOverviewView({
  data,
  loading,
  error,
  onNavigateTab,
}: AdminOverviewViewProps) {
  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="h-28 rounded-xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
      >
        {error}
      </div>
    );
  }

  if (!data) return null;

  const { kpis, uploadTrend14d, recentActivity } = data;

  const kpiCards = [
    {
      label: 'Total Registered Users',
      value: kpis.totalUsers.toLocaleString(),
      sub: `${kpis.activeUsers} active · ${kpis.suspendedUsers} suspended`,
      icon: Users,
      onClick: () => onNavigateTab('users'),
    },
    {
      label: 'Total Uploaded Tickets',
      value: kpis.totalTickets.toLocaleString(),
      sub: 'Live across user wallets',
      icon: Ticket,
      onClick: () => onNavigateTab('tickets'),
    },
    {
      label: 'Total Storage Consumed',
      value: formatBytes(kpis.totalStorageBytes),
      sub: 'Stored files & diagnostic logs',
      icon: HardDrive,
      onClick: () => onNavigateTab('storage'),
    },
    {
      label: 'Daily Active Users',
      value: kpis.dailyActiveUsers.toLocaleString(),
      sub: 'Active in UTC today',
      icon: Activity,
      onClick: () => onNavigateTab('users'),
    },
    {
      label: 'New Registrations (7d)',
      value: kpis.newRegistrations7d.toLocaleString(),
      sub: `${kpis.newRegistrationsToday} joined today`,
      icon: UserPlus,
      onClick: () => onNavigateTab('users'),
    },
    {
      label: 'Successful Uploads',
      value: kpis.successfulUploads.toLocaleString(),
      sub: 'Saved & readable in wallets',
      icon: CheckCircle2,
      onClick: () => onNavigateTab('tickets'),
    },
    {
      label: 'Failed Uploads',
      value: kpis.failedUploads.toLocaleString(),
      sub: 'Available for error inspection',
      icon: AlertTriangle,
      tone: kpis.failedUploads > 0 ? 'text-amber-600' : 'text-[#0F172A]',
      onClick: () => onNavigateTab('tickets'),
    },
    {
      label: 'Open Support Queue',
      value: kpis.unresolvedSupportRequests.toLocaleString(),
      sub: 'Open & in-progress requests',
      icon: LifeBuoy,
      onClick: () => onNavigateTab('support'),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
          Platform Overview
        </h2>
        <p className="mt-1 text-sm text-[#64748B]">
          Live operational metrics queried directly from the tocket database.
        </p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className="text-left rounded-xl border border-slate-200 bg-white p-5 hover:border-slate-300 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-[#64748B]">{card.label}</span>
                <Icon className="h-4 w-4 text-[#64748B] shrink-0" aria-hidden="true" />
              </div>
              <p
                className={`font-display mt-3 text-2xl font-bold tracking-tight tabular-nums ${
                  card.tone ?? 'text-[#0F172A]'
                }`}
              >
                {card.value}
              </p>
              <p className="mt-1 text-xs text-[#64748B] tabular-nums">{card.sub}</p>
            </button>
          );
        })}
      </div>

      {/* 14-day Upload Trend + Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        <div className="xl:col-span-3">
          <TimeSeriesChart
            title="14-Day Ticket Upload Activity"
            subtitle="Successful vs failed ticket uploads per day"
            data={uploadTrend14d}
            xKey="date"
            series={[
              { key: 'success', label: 'Successful', color: '#2563EB' },
              { key: 'failed', label: 'Failed', color: '#DC2626' },
            ]}
            height={230}
          />
        </div>

        <div className="xl:col-span-2 rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                Recent Platform Activity
              </h3>
              <p className="text-xs text-[#64748B]">Latest security, account, and upload events</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('security')}
              className="text-xs font-medium text-[#2563EB] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              View audit log
            </button>
          </div>

          <div className="mt-3 divide-y divide-slate-100 flex-1 overflow-y-auto max-h-72">
            {recentActivity.length === 0 ? (
              <p className="py-6 text-xs text-[#64748B]">No recent platform activity.</p>
            ) : (
              recentActivity.map((item) => (
                <div key={item.id} className="py-3 first:pt-1 last:pb-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#0F172A] truncate">
                      {item.action}
                    </span>
                    <span className="text-[11px] text-[#64748B] tabular-nums shrink-0">
                      {formatDateTimeShort(item.created_at)}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed">{item.details}</p>
                  <p className="text-[11px] text-[#94A3B8] truncate">
                    Actor: {item.actor_email}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
