import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  ExternalLink,
  HardDrive,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  RefreshCw,
  ShieldCheck,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import {
  AdminOverviewData,
  AdminUser,
  fetchAdminOverview,
  logoutAdminAccount,
  setOnAdminUnauthorized,
} from '../../services/adminApi';
import { AdminAuthScreen } from './AdminAuthScreen';
import { AdminOverviewView } from './AdminOverviewView';
import { AdminUsersView } from './AdminUsersView';
import { AdminTicketsView } from './AdminTicketsView';
import { AdminStorageView } from './AdminStorageView';
import { AdminAnalyticsView } from './AdminAnalyticsView';
import { AdminSupportView } from './AdminSupportView';
import { AdminSecurityView } from './AdminSecurityView';

type AdminTabId =
  | 'overview'
  | 'users'
  | 'tickets'
  | 'storage'
  | 'analytics'
  | 'support'
  | 'security';

interface AdminConsoleProps {
  onNavigateHome: () => void;
}

const NAV_ITEMS: {
  id: AdminTabId;
  label: string;
  permission: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'overview', label: 'Overview', permission: 'overview:read', icon: LayoutDashboard },
  { id: 'users', label: 'Users', permission: 'users:read', icon: Users },
  { id: 'tickets', label: 'Tickets', permission: 'tickets:read', icon: Ticket },
  { id: 'storage', label: 'Storage', permission: 'storage:read', icon: HardDrive },
  { id: 'analytics', label: 'Analytics', permission: 'analytics:read', icon: BarChart3 },
  { id: 'support', label: 'Support', permission: 'support:read', icon: LifeBuoy },
  { id: 'security', label: 'Security & Roles', permission: 'audit:read', icon: ShieldCheck },
];

export function AdminConsole({ onNavigateHome }: AdminConsoleProps) {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [overviewData, setOverviewData] = useState<AdminOverviewData | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    setOnAdminUnauthorized(() => {
      setAdmin(null);
      setPermissions([]);
      setOverviewData(null);
    });
    return () => setOnAdminUnauthorized(null);
  }, []);

  const loadOverview = useCallback(async () => {
    if (!admin) return;
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const res = await fetchAdminOverview();
      setOverviewData(res);
    } catch (err) {
      setOverviewError(err instanceof Error ? err.message : 'Failed to load dashboard overview.');
    } finally {
      setOverviewLoading(false);
    }
  }, [admin]);

  useEffect(() => {
    if (admin && permissions.includes('overview:read')) {
      void loadOverview();
    }
  }, [admin, permissions, refreshTick, loadOverview]);

  const handleLogout = async () => {
    await logoutAdminAccount();
    setAdmin(null);
    setPermissions([]);
    setOverviewData(null);
    setActiveTab('overview');
  };

  if (!admin) {
    return (
      <AdminAuthScreen
        onAuthenticated={({ admin: authedAdmin, permissions: authedPermissions }) => {
          setAdmin(authedAdmin);
          setPermissions(authedPermissions);
          const firstPermitted = NAV_ITEMS.find((item) =>
            authedPermissions.includes(item.permission)
          );
          setActiveTab(firstPermitted ? firstPermitted.id : 'overview');
        }}
        onReturnHome={onNavigateHome}
      />
    );
  }

  const visibleNavItems = NAV_ITEMS.filter((item) => permissions.includes(item.permission));
  const currentTabMeta =
    visibleNavItems.find((i) => i.id === activeTab) ?? visibleNavItems[0] ?? NAV_ITEMS[0];

  const handleSelectTab = (tab: AdminTabId) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between p-4 text-slate-200">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2 pt-1">
          <div>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              tocket
            </span>
            <p className="text-[11px] font-medium text-slate-400">Admin Console</p>
          </div>

          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation drawer"
            className="lg:hidden min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Admin sections" className="space-y-1">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`w-full min-h-[42px] flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white/12 text-white font-semibold'
                    : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-white/10 pt-4 space-y-3">
        <div className="px-2">
          <p className="text-xs font-semibold text-white truncate">{admin.name}</p>
          <p className="text-[11px] text-slate-400 truncate">{admin.email}</p>
          <p className="mt-0.5 text-[11px] font-mono uppercase text-slate-400">
            {admin.role.replace('_', ' ')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="w-full min-h-[42px] flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] px-3 py-2 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
        >
          <span>Log out</span>
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-[#0F172A] border-r border-slate-800 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-[#0F172A] h-full shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 text-[#0F172A] cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
                tocket Admin
              </p>
              <h1 className="font-display text-sm font-semibold text-[#0F172A] truncate">
                {currentTabMeta.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRefreshTick((t) => t + 1)}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${overviewLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={onNavigateHome}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Public site</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && (
            <AdminOverviewView
              key={`ov-${refreshTick}`}
              data={overviewData}
              loading={overviewLoading}
              error={overviewError}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          )}
          {activeTab === 'users' && (
            <AdminUsersView
              key={`usr-${refreshTick}`}
              permissions={permissions}
              onDataChanged={() => setRefreshTick((t) => t + 1)}
            />
          )}
          {activeTab === 'tickets' && <AdminTicketsView key={`tkt-${refreshTick}`} />}
          {activeTab === 'storage' && <AdminStorageView key={`stg-${refreshTick}`} />}
          {activeTab === 'analytics' && <AdminAnalyticsView key={`anl-${refreshTick}`} />}
          {activeTab === 'support' && (
            <AdminSupportView
              key={`sup-${refreshTick}`}
              permissions={permissions}
              onDataChanged={() => setRefreshTick((t) => t + 1)}
            />
          )}
          {activeTab === 'security' && (
            <AdminSecurityView
              key={`sec-${refreshTick}`}
              permissions={permissions}
              currentAdminId={admin.id}
            />
          )}
        </main>
      </div>
    </div>
  );
}
