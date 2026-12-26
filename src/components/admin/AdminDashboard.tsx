import { useCallback, useEffect, useState } from "react";
import { adminCall } from "@/lib/adminApi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  Users,
  ArrowDownToLine,
  ArrowUpFromLine,
  Wallet,
  TrendingUp,
  ShieldCheck,
  Activity,
  RefreshCw,
  Loader2,
} from "lucide-react";

const money = (n: unknown) =>
  `$${Number(n ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`;
const when = (d: string) => (d ? new Date(d).toLocaleString() : "-");

type Nav = (key: string) => void;

function Stat({
  label,
  value,
  sub,
  icon: Icon,
  tone = "default",
  onClick,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ElementType;
  tone?: "default" | "positive" | "negative" | "warning";
  onClick?: () => void;
}) {
  const toneClass =
    tone === "positive"
      ? "text-emerald-500"
      : tone === "negative"
      ? "text-destructive"
      : tone === "warning"
      ? "text-amber-500"
      : "text-foreground";
  return (
    <Card
      onClick={onClick}
      className={`overflow-hidden ${onClick ? "cursor-pointer transition-colors hover:border-primary/50" : ""}`}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
          <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
        </div>
        <p className={`mt-2 text-xl font-bold sm:text-2xl ${toneClass}`}>{value}</p>
        {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

function FlowChart({ rows }: { rows: { day: string; deposits: number; withdrawals: number; house: number }[] }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.deposits, r.withdrawals]));
  return (
    <div className="space-y-3">
      <div className="flex h-44 items-end gap-2">
        {rows.map((r) => (
          <div key={r.day} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex h-36 w-full items-end justify-center gap-1">
              <div
                className="w-1/2 rounded-t bg-emerald-500/80"
                style={{ height: `${Math.max(2, (r.deposits / max) * 100)}%` }}
                title={`Deposits ${money(r.deposits)}`}
              />
              <div
                className="w-1/2 rounded-t bg-destructive/80"
                style={{ height: `${Math.max(2, (r.withdrawals / max) * 100)}%` }}
                title={`Withdrawals ${money(r.withdrawals)}`}
              />
            </div>
            <span className="text-[10px] text-muted-foreground">{r.day.slice(5)}</span>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> Deposits
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-destructive" /> Withdrawals
        </span>
      </div>
    </div>
  );
}

export default function AdminDashboard({ onNavigate }: { onNavigate: Nav }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await adminCall("dashboard"));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  if (loading && !data) {
    return (
      <div className="flex h-60 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold sm:text-xl">Dashboard</h2>
          <p className="text-xs text-muted-foreground">Live platform overview, updates every 30 seconds.</p>
        </div>
        <Button size="sm" variant="outline" onClick={load} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Total users"
          value={String(data?.users ?? 0)}
          sub={`+${data?.newToday ?? 0} today`}
          icon={Users}
          onClick={() => onNavigate("users")}
        />
        <Stat
          label="Pending deposits"
          value={String(data?.pendingDeposits ?? 0)}
          sub="Awaiting approval"
          icon={ArrowDownToLine}
          tone={data?.pendingDeposits ? "warning" : "default"}
          onClick={() => onNavigate("deposits")}
        />
        <Stat
          label="Pending withdrawals"
          value={String(data?.pendingWithdrawals ?? 0)}
          sub="Awaiting approval"
          icon={ArrowUpFromLine}
          tone={data?.pendingWithdrawals ? "warning" : "default"}
          onClick={() => onNavigate("withdrawals")}
        />
        <Stat
          label="Pending KYC"
          value={String(data?.pendingKyc ?? 0)}
          sub="Identity reviews"
          icon={ShieldCheck}
          tone={data?.pendingKyc ? "warning" : "default"}
          onClick={() => onNavigate("kyc")}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total deposited" value={money(data?.totalDeposited)} sub="All approved deposits" icon={ArrowDownToLine} tone="positive" />
        <Stat label="Total withdrawn" value={money(data?.totalWithdrawn)} sub="All approved withdrawals" icon={ArrowUpFromLine} tone="negative" />
        <Stat label="User balances" value={money(data?.totalBalance)} sub="Held across all accounts" icon={Wallet} />
        <Stat
          label="Net platform profit"
          value={money(data?.netRevenue)}
          sub={`Trades ${money(data?.binaryHouse)} · fees ${money(data?.spotFees)}`}
          icon={TrendingUp}
          tone={Number(data?.netRevenue ?? 0) >= 0 ? "positive" : "negative"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Financial flow — last 7 days</CardTitle>
          </CardHeader>
          <CardContent>
            <FlowChart rows={data?.flow ?? []} />
            <div className="mt-4 grid grid-cols-2 gap-3 border-t pt-4 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Cash flow (in − out)</p>
                <p className={`font-semibold ${Number(data?.cashFlow ?? 0) >= 0 ? "text-emerald-500" : "text-destructive"}`}>
                  {money(data?.cashFlow)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Open trades</p>
                <p className="font-semibold">{data?.pendingTrades ?? 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4" /> Live activity
            </CardTitle>
          </CardHeader>
          <CardContent className="max-h-[360px] space-y-2 overflow-y-auto">
            {(data?.feed ?? []).length === 0 && <p className="text-sm text-muted-foreground">Nothing yet.</p>}
            {(data?.feed ?? []).map((f: any) => (
              <div key={f.id} className="rounded-md border p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium">{f.description}</p>
                  {f.amount != null && (
                    <span className={`text-sm font-semibold ${Number(f.amount) >= 0 ? "text-emerald-500" : "text-destructive"}`}>
                      {money(f.amount)}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {f.profile?.username || f.profile?.email || "User"} · {when(f.created_at)}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quick actions</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ["users", "Users"],
            ["deposits", "Deposits"],
            ["withdrawals", "Withdrawals"],
            ["kyc", "KYC"],
            ["binary", "Binary market"],
            ["withdraw-pw", "Withdraw passwords"],
          ].map(([key, label]) => (
            <Button key={key} variant="outline" size="sm" className="justify-center" onClick={() => onNavigate(key)}>
              {label}
            </Button>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
