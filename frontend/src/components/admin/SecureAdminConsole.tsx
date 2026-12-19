import { useEffect, useRef, useState } from "react";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { makeFunctionReference } from "convex/server";
import { Activity, BarChart3, ExternalLink, HardDrive, LayoutDashboard, LifeBuoy, ShieldCheck, Ticket, Users } from "lucide-react";
import { sendEmailVerification } from "firebase/auth";
import { auth } from "../../firebase/config";
import { TimeSeriesChart } from "./AdminCharts";

type Access = { isSuperAdmin: boolean; needsVerification: boolean };
type Dashboard = {
  limited: boolean;
  members: { id: string; name: string; email: string; createdAt: number; lastSeen: number }[];
  files: { createdAt: number; size: number }[];
  visits: { email: string; at: number }[];
};
const accessRef = makeFunctionReference<"query">("admin:access");
const dashboardRef = makeFunctionReference<"query">("admin:dashboard");
const enterRef = makeFunctionReference<"mutation">("admin:enter");

export function AdminAccessButton({ onOpen }: { onOpen: () => void }) {
  const { isAuthenticated } = useConvexAuth();
  const access = useQuery(accessRef, isAuthenticated ? {} : "skip") as Access | undefined;
  const [notice, setNotice] = useState("");
  if (!access?.isSuperAdmin && !access?.needsVerification) return null;
  const verify = async () => {
    try {
      if (!auth.currentUser) throw new Error();
      await sendEmailVerification(auth.currentUser);
      setNotice("Verification email sent. Open the link, then sign in again.");
    } catch {
      setNotice("Could not send verification. Please try again.");
    }
  };
  return (
    <section aria-label="Super admin access" className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#14171E] p-5 space-y-3">
      <div className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-5 w-5" /> Super admin</div>
      <p className="text-sm text-[#646870] dark:text-[#9499A6]">
        {access.isSuperAdmin ? "Open the administration console." : "Verify your email to enable administrator access."}
      </p>
      <button type="button" onClick={access.isSuperAdmin ? onOpen : () => void verify()} className="rounded-xl bg-[#1A56DB] px-4 py-2.5 text-sm font-semibold text-white">
        {access.isSuperAdmin ? "Open super admin console" : "Send verification email"}
      </button>
      {notice && <p role="status" className="text-sm">{notice}</p>}
    </section>
  );
}

const sections = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "users", label: "Users", icon: Users },
  { id: "storage", label: "Storage", icon: HardDrive },
  { id: "tickets", label: "Tickets", icon: Ticket },
  { id: "support", label: "Support", icon: LifeBuoy },
  { id: "security", label: "Security", icon: ShieldCheck },
] as const;
type Section = typeof sections[number]["id"];

export function SecureAdminConsole({ onNavigateHome }: { onNavigateHome: () => void }) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const access = useQuery(accessRef, isAuthenticated ? {} : "skip") as Access | undefined;
  const data = useQuery(dashboardRef, access?.isSuperAdmin ? {} : "skip") as Dashboard | undefined;
  const enter = useMutation(enterRef);
  const recorded = useRef(false);
  const [section, setSection] = useState<Section>("overview");
  const [days, setDays] = useState(30);
  useEffect(() => {
    if (access?.isSuperAdmin && !recorded.current) {
      recorded.current = true;
      void enter({}).catch(() => { recorded.current = false; });
    }
  }, [access?.isSuperAdmin, enter]);
  if (isLoading || (isAuthenticated && access === undefined)) return <p className="p-6">Checking administrator access…</p>;
  if (!access?.isSuperAdmin) return (
    <main className="min-h-screen bg-slate-50 p-8 text-slate-900">
      <h1 className="text-xl font-bold">Administrator access required</h1>
      <p className="mt-2 text-sm">{access?.needsVerification ? "Verify your email and sign in again." : "Sign in with an authorized account to open this console."}</p>
      <button className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-white" onClick={onNavigateHome}>Return to site</button>
    </main>
  );
  const chart = Array.from({ length: days }, (_, i) => {
    const date = new Date(Date.now() - (days - 1 - i) * 86400000).toISOString().slice(0, 10);
    return {
      date,
      members: data?.members.filter(m => new Date(m.createdAt).toISOString().slice(0, 10) === date).length ?? 0,
      avatars: data?.files.filter(f => new Date(f.createdAt).toISOString().slice(0, 10) === date).length ?? 0,
    };
  });
  const bytes = data?.files.reduce((sum, f) => sum + f.size, 0) ?? 0;
  const cards = [
    ["Tracked users", data?.members.length ?? 0],
    ["Active in 24 hours", data?.members.filter(m => m.lastSeen > Date.now() - 86400000).length ?? 0],
    ["Profile pictures", data?.files.length ?? 0],
    ["Profile storage", (bytes / 1024 / 1024).toFixed(2) + " MB"],
  ];
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] lg:flex">
      <aside className="lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 bg-[#0F172A] p-4 text-slate-200">
        <div className="px-2 py-3"><strong className="text-lg text-white">tocket</strong><p className="text-xs text-slate-400">Super Admin Console</p></div>
        <nav aria-label="Admin sections" className="mt-3 flex flex-wrap gap-1 lg:flex-col">
          {sections.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setSection(id)} aria-current={section === id ? "page" : undefined}
              className={"flex items-center gap-2 rounded-lg px-3 py-2 text-sm " + (section === id ? "bg-white/15 text-white" : "hover:bg-white/5")}>
              <Icon className="h-4 w-4" />{label}
            </button>
          ))}
        </nav>
        <p className="mt-6 px-2 text-xs text-slate-400">{auth.currentUser?.email} · Super Admin</p>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-8">
        <header className="mb-6 flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">{sections.find(s => s.id === section)?.label}</h1>
          <button onClick={onNavigateHome} className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">Return to site <ExternalLink className="h-4 w-4" /></button>
        </header>
        {!data ? <p>Loading dashboard…</p> : (
          <div className="space-y-6">
            {data.limited && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm">Totals include the first 1,000 tracked records only.</p>}
            {(section === "overview" || section === "analytics") && <>
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                {cards.map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold">{value}</p>
                </div>)}
              </div>
              {section === "analytics" && <div className="flex gap-2">{[7, 30, 90].map(n =>
                <button key={n} onClick={() => setDays(n)} aria-pressed={days === n} className={"rounded-lg border px-3 py-2 text-sm " + (days === n ? "bg-slate-900 text-white" : "bg-white")}>{n} days</button>
              )}</div>}
              <TimeSeriesChart title="Account activity" subtitle="Tracked accounts and current profile-picture records by creation date"
                data={chart} xKey="date" series={[{ key: "members", label: "Accounts", color: "#2563EB" }, { key: "avatars", label: "Pictures", color: "#059669" }]} />
              <p className="text-xs text-slate-500">Accounts are tracked when they use the app after this feature launches. Replaced pictures are excluded.</p>
            </>}
            {section === "users" && <div className="overflow-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-sm"><thead className="bg-slate-100"><tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Last seen</th></tr></thead>
                <tbody>{data.members.map(m => <tr key={m.id} className="border-t border-slate-100"><td className="p-3">{m.name || "—"}</td><td className="p-3">{m.email}</td><td className="p-3">{new Date(m.lastSeen).toLocaleString()}</td></tr>)}</tbody>
              </table>
            </div>}
            {section === "storage" && <div className="rounded-xl border border-slate-200 bg-white p-5"><h2 className="font-semibold">Profile picture storage</h2><p className="mt-2">{data.files.length} pictures · {(bytes / 1024 / 1024).toFixed(2)} MB</p><p className="mt-2 text-sm text-slate-500">Current saved avatars in Convex.</p></div>}
            {section === "security" && <div className="rounded-xl border border-slate-200 bg-white p-5"><h2 className="font-semibold">Recent admin visits</h2>
              {data.visits.map((v, i) => <p key={i} className="mt-2 text-sm"><Activity className="mr-2 inline h-4 w-4" />{v.email} · {new Date(v.at).toLocaleString()}</p>)}
            </div>}
            {(section === "tickets" || section === "support") && <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm">This section is not connected to a shared backend yet. Ticket wallets currently stay in each user's browser.</div>}
          </div>
        )}
      </main>
    </div>
  );
}
