import { useEffect, useState, useCallback } from "react";
import { adminCall, adminLogin, getAdminToken, clearAdminToken, getSecToken, setSecToken, clearSecToken, securityUnlock } from "@/lib/adminApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import AdminEventsPanel from "@/components/admin/AdminEventsPanel";
import AdminSpotTrades from "@/components/admin/AdminSpotTrades";
import AdminBinaryTrades from "@/components/admin/AdminBinaryTrades";
import AdminDashboard from "@/components/admin/AdminDashboard";
import AdminUsers from "@/components/admin/AdminUsers";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Bot,
  CandlestickChart,
  CheckCircle2,
  Gift,
  Globe,
  KeyRound,
  LayoutDashboard,
  LineChart,
  Loader2,
  Lock,
  LogOut,
  PiggyBank,
  Mail,
  Menu,
  Moon,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  Users as UsersIcon,
  Wallet,
} from "lucide-react";


const money = (n: unknown) => `$${Number(n ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const when = (d: string) => (d ? new Date(d).toLocaleString() : "-");

function StatusBadge({ status }: { status: string }) {
  const variant = status === "approved" || status === "completed" ? "default" : status === "pending" || status === "info_requested" ? "secondary" : "destructive";
  return <Badge variant={variant as "default"}>{status}</Badge>;
}

function LoginScreen({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminLogin(password);
      onDone();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-center">Control Panel</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="pw">Password</Label>
              <Input id="pw" type="password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <Button type="submit" className="w-full" disabled={busy || !password}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Enter
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function useRows(action: string, payload: Record<string, unknown> = {}) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify(payload);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminCall<{ rows: any[] }>(action, JSON.parse(key));
      setRows(res.rows ?? []);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [action, key]);
  useEffect(() => {
    load();
  }, [load]);
  return { rows, loading, reload: load };
}

function Section({ title, onReload, children }: { title: string; onReload: () => void; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">{title}</CardTitle>
        <Button size="sm" variant="outline" onClick={onReload}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  );
}

function SecurityCenter() {
  const [unlocked, setUnlocked] = useState(Boolean(getSecToken()));
  const [gatePw, setGatePw] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);
  const [form, setForm] = useState({ slug: "", password_1: "", password_2: "", security_password: "" });

  const load = useCallback(() => {
    if (!getSecToken()) return;
    adminCall<any>("get_admin_security")
      .then((res) => {
        setData(res);
        setForm({ slug: res.slug ?? "", password_1: res.password_1 ?? "", password_2: res.password_2 ?? "", security_password: "" });
      })
      .catch((e) => {
        clearSecToken();
        setUnlocked(false);
        toast.error(e.message);
      });
  }, []);
  useEffect(() => {
    if (unlocked) load();
  }, [unlocked, load]);

  const unlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("unlock");
    try {
      await securityUnlock(gatePw);
      setGatePw("");
      setUnlocked(true);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setBusy("save");
    try {
      await adminCall("save_admin_security", {
        slug: form.slug.trim(),
        password_1: form.password_1.trim(),
        password_2: form.password_2.trim(),
        security_password: form.security_password.trim() || undefined,
      });
      toast.success("Security settings saved");
      setForm((f) => ({ ...f, security_password: "" }));
      load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (!unlocked) {
    return (
      <Card className="max-w-sm">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Lock className="h-4 w-4" /> Security center
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={unlock} className="space-y-3">
            <p className="text-sm text-muted-foreground">Enter the security password to continue.</p>
            <Input type="password" value={gatePw} onChange={(e) => setGatePw(e.target.value)} placeholder="Security password" />
            <Button type="submit" className="w-full" disabled={busy === "unlock" || !gatePw}>
              {busy === "unlock" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Unlock
            </Button>
            <p className="text-xs text-muted-foreground">
              Forgot it? Run in the database: <code>SELECT set_security_center_password('newPass123');</code>
            </p>
          </form>
        </CardContent>
      </Card>
    );
  }

  return (
    <Section title="Security center" onReload={load}>
      <div className="flex justify-end">
        <Button size="sm" variant="ghost" onClick={() => { clearSecToken(); setUnlocked(false); setData(null); }}>
          <Lock className="h-4 w-4 mr-1" /> Lock
        </Button>
      </div>

      <div className="space-y-1.5">
        <Label>Admin panel address (slug)</Label>
        <Input value={form.slug} onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))} placeholder="tm-control-9f3ax27q" />
        <p className="text-xs text-muted-foreground">
          Panel URL: <span className="font-medium">{window.location.origin}/{form.slug || "…"}</span>
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Password 1</Label>
          <Input value={form.password_1} onChange={(e) => setForm((f) => ({ ...f, password_1: e.target.value }))} />
        </div>
        <div className="space-y-1.5">
          <Label>Password 2 (optional)</Label>
          <Input value={form.password_2} onChange={(e) => setForm((f) => ({ ...f, password_2: e.target.value }))} />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Either password can be used to log in. Maximum two.</p>

      <div className="space-y-1.5">
        <Label>New security password (leave empty to keep current)</Label>
        <Input
          type="password"
          value={form.security_password}
          onChange={(e) => setForm((f) => ({ ...f, security_password: e.target.value }))}
          placeholder={data?.has_security_password ? "••••••" : "Not set yet"}
        />
      </div>

      <Button onClick={save} disabled={busy === "save"}>
        {busy === "save" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save security settings
      </Button>

      <div className="rounded-md border border-border bg-muted/40 p-3 text-xs space-y-1">
        <div className="font-medium">Database recovery commands</div>
        <div><code>SELECT set_admin_slug('new-secret-slug');</code></div>
        <div><code>SELECT set_admin_passwords('passOne123', 'passTwo456');</code></div>
        <div><code>SELECT set_security_center_password('secPin999');</code></div>
      </div>
    </Section>
  );
}


const SMTP_PRESET_OPTIONS = [
  { id: "hostinger", label: "Hostinger", host: "smtp.hostinger.com", port: 465 },
  { id: "zoho", label: "Zoho (business)", host: "smtppro.zoho.com", port: 465 },
  { id: "zoho_free", label: "Zoho (free)", host: "smtp.zoho.com", port: 465 },
  { id: "gmail", label: "Gmail", host: "smtp.gmail.com", port: 465 },
  { id: "custom", label: "Custom", host: "", port: 465 },
];

function EmailSettings() {
  const [form, setForm] = useState({
    preset: "hostinger",
    host: "smtp.hostinger.com",
    port: "465",
    username: "",
    password: "",
    sender_name: "TRON Meta",
    from_email: "",
  });
  const [current, setCurrent] = useState<any>(null);
  const [testTo, setTestTo] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    adminCall<any>("get_smtp_settings")
      .then((res) => {
        setCurrent(res);
        if (res.settings) {
          const s = res.settings;
          const preset = SMTP_PRESET_OPTIONS.find((p) => p.host === s.host)?.id ?? "custom";
          setForm({
            preset,
            host: s.host ?? "",
            port: String(s.port ?? 465),
            username: s.username ?? "",
            password: "",
            sender_name: s.sender_name ?? "TRON Meta",
            from_email: s.from_email ?? "",
          });
        }
      })
      .catch((e) => toast.error(e.message));
  }, []);
  useEffect(load, [load]);

  const pickPreset = (id: string) => {
    const p = SMTP_PRESET_OPTIONS.find((x) => x.id === id);
    setForm((f) => ({ ...f, preset: id, host: p && p.host ? p.host : f.host, port: p ? String(p.port) : f.port }));
  };

  const save = async (withTest: boolean) => {
    setBusy(withTest ? "save-test" : "save");
    try {
      await adminCall("save_smtp_settings", {
        preset: form.preset,
        host: form.host.trim(),
        port: Number(form.port),
        username: form.username.trim(),
        password: form.password,
        sender_name: form.sender_name.trim(),
        from_email: form.from_email.trim(),
        test_to: withTest ? testTo.trim() || form.username.trim() : undefined,
      });
      toast.success(withTest ? "Saved and test email sent" : "Email settings saved");
      setForm((f) => ({ ...f, password: "" }));
      load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const sendTest = async () => {
    setBusy("test");
    try {
      const res = await adminCall<{ from: string }>("test_smtp", { to: testTo.trim() });
      toast.success(`Test email sent from ${res.from}`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Section title="Email (SMTP) settings" onReload={load}>
      <p className="text-sm text-muted-foreground">
        Connect any mailbox here. Deposit confirmations and withdrawal password emails will be sent from it.
      </p>
      {current?.active_sender ? (
        <div className="rounded-md border border-border bg-muted/40 p-3 text-sm">
          Currently sending from <span className="font-medium">{current.active_sender}</span> via {current.active_host}
        </div>
      ) : (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
          No working email is connected yet.
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Provider</Label>
          <div className="flex flex-wrap gap-2">
            {SMTP_PRESET_OPTIONS.map((p) => (
              <Button
                key={p.id}
                size="sm"
                type="button"
                variant={form.preset === p.id ? "default" : "outline"}
                onClick={() => pickPreset(p.id)}
              >
                {p.label}
              </Button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Sender name</Label>
          <Input value={form.sender_name} onChange={(e) => setForm((f) => ({ ...f, sender_name: e.target.value }))} />
        </div>
        <div className="space-y-1.5">
          <Label>SMTP host</Label>
          <Input value={form.host} onChange={(e) => setForm((f) => ({ ...f, host: e.target.value }))} placeholder="smtp.hostinger.com" />
        </div>
        <div className="space-y-1.5">
          <Label>Port</Label>
          <Input value={form.port} onChange={(e) => setForm((f) => ({ ...f, port: e.target.value }))} placeholder="465" />
        </div>
        <div className="space-y-1.5">
          <Label>Email address (login)</Label>
          <Input
            value={form.username}
            onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
            placeholder="no-reply@tronmeta.site"
          />
        </div>
        <div className="space-y-1.5">
          <Label>Password {current?.settings?.has_password ? "(leave empty to keep current)" : ""}</Label>
          <Input
            type="password"
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            placeholder="Mailbox or app password"
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label>From address (optional, defaults to login email)</Label>
          <Input value={form.from_email} onChange={(e) => setForm((f) => ({ ...f, from_email: e.target.value }))} />
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-2 pt-1">
        <div className="space-y-1.5">
          <Label>Test email to</Label>
          <Input className="w-[240px]" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="you@example.com" />
        </div>
        <Button disabled={busy !== null} onClick={() => save(true)}>
          {busy === "save-test" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save & send test"}
        </Button>
        <Button variant="outline" disabled={busy !== null} onClick={() => save(false)}>
          {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save only"}
        </Button>
        <Button variant="outline" disabled={busy !== null || !testTo.trim()} onClick={sendTest}>
          {busy === "test" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send test with saved settings"}
        </Button>
      </div>
    </Section>
  );
}



function WithdrawPasswords() {
  const [query, setQuery] = useState("");
  const { rows, loading, reload } = useRows("withdraw_passwords");
  const [busy, setBusy] = useState<string | null>(null);
  const [custom, setCustom] = useState<Record<string, string>>({});

  const issue = async (userId: string, password?: string) => {
    setBusy(userId);
    try {
      const res = await adminCall<{ password: string }>("set_withdraw_password", { user_id: userId, password: password ?? "" });
      toast.success(`Password set: ${res.password}`);
      setCustom((c) => ({ ...c, [userId]: "" }));
      reload();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const approveAndEmail = async (userId: string) => {
    setBusy(userId);
    try {
      const res = await adminCall<{ email: string }>("email_withdraw_password", { user_id: userId });
      toast.success(`Password emailed to ${res.email}`);
      reload();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(null);
    }
  };


  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Copied");
    } catch {
      toast.error("Copy failed");
    }
  };

  const q = query.trim().toLowerCase();
  const filtered = q
    ? rows.filter((r) =>
        [r.email, r.profile?.username, r.profile?.full_name, r.profile?.uid]
          .some((v: unknown) => String(v ?? "").toLowerCase().includes(q)),
      )
    : rows;

  return (
    <Section title={`Withdrawal passwords (${filtered.length})`} onReload={reload}>
      <Input
        className="h-9"
        placeholder="Search by email, username, name or UID"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {!loading && filtered.length === 0 && <p className="text-sm text-muted-foreground">No requests yet.</p>}
      {filtered.map((r) => (
        <div key={r.id} className="border rounded-lg p-3 space-y-2">
          <div className="flex flex-wrap justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium">{r.profile?.full_name || r.profile?.username || r.email}</p>
              <p className="text-xs text-muted-foreground break-all">{r.email}</p>
              <p className="text-xs text-muted-foreground">
                Requested {when(r.created_at)}{r.profile?.uid ? ` · UID ${r.profile.uid}` : ""}
              </p>
            </div>
            <div className="text-right">
              {r.password ? (
                <button
                  type="button"
                  onClick={() => copy(r.password)}
                  className="font-mono text-lg font-semibold tracking-widest hover:text-primary"
                  title="Click to copy"
                >
                  {r.password}
                </button>
              ) : (
                <span className="text-xs text-muted-foreground">Hidden (old request) — issue a new one</span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Input
              className="h-8 max-w-[180px]"
              placeholder="Custom password"
              value={custom[r.user_id] ?? ""}
              onChange={(e) => setCustom((c) => ({ ...c, [r.user_id]: e.target.value }))}
            />
            <Button
              size="sm"
              variant="outline"
              disabled={busy === r.user_id || !(custom[r.user_id] ?? "").trim()}
              onClick={() => issue(r.user_id, (custom[r.user_id] ?? "").trim())}
            >
              Set
            </Button>
            <Button size="sm" variant="outline" disabled={busy === r.user_id} onClick={() => issue(r.user_id)}>
              {busy === r.user_id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Auto generate"}
            </Button>
            <Button
              size="sm"
              disabled={busy === r.user_id || !r.password}
              onClick={() => approveAndEmail(r.user_id)}
            >
              {busy === r.user_id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Approve & Send Email"}
            </Button>
          </div>

        </div>
      ))}
    </Section>
  );
}

function Requests({ kind }: { kind: "deposits" | "withdrawals" }) {
  const { rows, loading, reload } = useRows(kind);
  const setStatus = async (id: string, status: string) => {
    try {
      await adminCall(kind === "deposits" ? "set_deposit_status" : "set_withdrawal_status", { id, status });
      toast.success(`Marked ${status}`);
      reload();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  return (
    <Section title={kind === "deposits" ? "Deposit requests" : "Withdrawal requests"} onReload={reload}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {!loading && rows.length === 0 && <p className="text-sm text-muted-foreground">Nothing here yet.</p>}
      {rows.map((r) => (
        <div key={r.id} className="border rounded-lg p-3 space-y-2">
          <div className="flex flex-wrap justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium">{money(r.amount)} <StatusBadge status={r.status} /></p>
              <p className="text-xs text-muted-foreground">{r.profile?.email ?? r.user_id}</p>
              <p className="text-xs text-muted-foreground break-all">
                {kind === "deposits"
                  ? `${r.wallet_method ?? r.platform ?? ""} ${r.transaction_hash ?? ""}`
                  : `${r.platform ?? ""} ${r.wallet_address ?? ""}`}
              </p>
              <p className="text-xs text-muted-foreground">{when(r.created_at)}</p>
            </div>
            {r.status === "pending" && (
              <div className="flex gap-2">
                <Button size="sm" onClick={() => setStatus(r.id, "approved")}>Approve</Button>
                <Button size="sm" variant="destructive" onClick={() => setStatus(r.id, "rejected")}>Reject</Button>
              </div>
            )}
          </div>
        </div>
      ))}
    </Section>
  );
}

function Trades() {
  const { rows, loading, reload } = useRows("trades");
  const [profit, setProfit] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<"pending" | "completed" | "cancelled" | "all">("pending");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (id: string, action: string, payload: Record<string, unknown>, ok: string) => {
    setBusy(id);
    try {
      await adminCall(action, { id, ...payload });
      toast.success(ok);
      reload();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const settle = (t: any, sign: number, pct?: number) => {
    const base = Number(t.trade_amount ?? t.amount ?? 0);
    const value = pct !== undefined ? Math.round(base * pct) / 100 : Number(profit[t.id]) * sign;
    if (!Number.isFinite(value) || (pct === undefined && !profit[t.id])) return toast.error("Enter an amount");
    run(t.id, "settle_trade", { profit_amount: value }, "Trade settled");
  };
  const list = rows.filter((t) => (filter === "all" || t.status === filter) && (!q || `${t.profile?.email ?? ""} ${t.profile?.username ?? ""} ${t.coin_symbol ?? ""}`.toLowerCase().includes(q.toLowerCase())));
  const pending = rows.filter((t) => t.status === "pending");
  const settled = rows.filter((t) => t.balance_settled);
  const userNet = settled.reduce((a, t) => a + Number(t.net_profit ?? t.profit_amount ?? 0), 0);
  return (
    <Section title="AI trades" onReload={reload}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Pending" value={String(pending.length)} />
        <Stat label="Pending volume" value={money(pending.reduce((a, t) => a + Number(t.trade_amount ?? t.amount ?? 0), 0))} />
        <Stat label="Settled" value={String(settled.length)} />
        <Stat label="Paid to users (net)" value={money(userNet)} />
      </div>
      <div className="flex flex-wrap gap-2">
        {(["pending", "completed", "cancelled", "all"] as const).map((f) => (
          <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)} className="capitalize">{f}</Button>
        ))}
        <Input className="h-8 min-w-0 flex-1 sm:max-w-xs" placeholder="Search email / coin" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {!loading && list.length === 0 && <p className="text-sm text-muted-foreground">No trades here.</p>}
      {list.map((t) => (
        <div key={t.id} className="border rounded-lg p-3 space-y-2">
          <div className="flex flex-wrap justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium">{t.coin_symbol ?? t.coin_name ?? "Trade"} · {money(t.trade_amount ?? t.amount)} · <span className="uppercase text-xs">{t.direction ?? ""}</span> <StatusBadge status={t.status} /></p>
              <p className="text-xs text-muted-foreground truncate">{t.profile?.email ?? t.user_id}</p>
              <p className="text-xs text-muted-foreground">{when(t.created_at)}</p>
            </div>
            <p className="text-sm">{t.balance_settled ? `Profit ${money(t.profit_amount)} · Net ${money(t.net_profit)}` : ""}</p>
          </div>
          {t.status === "pending" && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {[5, 10, 15, 20].map((p) => (
                  <Button key={p} size="sm" variant="outline" disabled={busy === t.id} onClick={() => settle(t, 1, p)}>+{p}%</Button>
                ))}
                {[-3, -7, -15].map((p) => (
                  <Button key={p} size="sm" variant="outline" disabled={busy === t.id} onClick={() => settle(t, 1, p)}>{p}%</Button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <Input className="h-8 min-w-0 flex-1" placeholder="Custom amount ($)" inputMode="decimal" value={profit[t.id] ?? ""} onChange={(e) => setProfit((p) => ({ ...p, [t.id]: e.target.value }))} />
                <Button size="sm" disabled={busy === t.id} onClick={() => settle(t, 1)}>Profit</Button>
                <Button size="sm" variant="outline" disabled={busy === t.id} onClick={() => settle(t, -1)}>Loss</Button>
                <Button size="sm" variant="destructive" disabled={busy === t.id} onClick={() => confirm("Cancel this trade and refund the user?") && run(t.id, "cancel_trade", {}, "Cancelled & refunded")}>Cancel & refund</Button>
              </div>
            </div>
          )}
          {t.status !== "pending" && (
            <Button size="sm" variant="ghost" className="text-destructive" disabled={busy === t.id} onClick={() => confirm("Delete this trade record? Balance is not changed.") && run(t.id, "delete_trade", {}, "Deleted")}>Delete record</Button>
          )}
        </div>
      ))}
    </Section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-base font-semibold">{value}</p>
    </div>
  );
}

function Investments() {
  const { rows, loading, reload } = useRows("investments");
  const [filter, setFilter] = useState<"active" | "paused" | "completed" | "cancelled" | "all">("active");
  const [edit, setEdit] = useState<Record<string, { amount: string; daily_profit: string; total_earned: string; credit: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (id: string, action: string, payload: Record<string, unknown>, ok: string) => {
    setBusy(id);
    try {
      await adminCall(action, { id, ...payload });
      toast.success(ok);
      reload();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const list = rows.filter((r) => filter === "all" || r.status === filter);
  const active = rows.filter((r) => r.status === "active");
  const getE = (r: any) => edit[r.id] ?? { amount: String(r.amount ?? ""), daily_profit: String(r.daily_profit ?? ""), total_earned: String(r.total_earned ?? 0), credit: "" };
  const setE = (r: any, k: string, v: string) => setEdit((p) => ({ ...p, [r.id]: { ...getE(r), [k]: v } }));
  return (
    <Section title="Active investments" onReload={reload}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Running" value={String(active.length)} />
        <Stat label="Capital locked" value={money(active.reduce((a, r) => a + Number(r.amount ?? 0), 0))} />
        <Stat label="Daily payout" value={money(active.reduce((a, r) => a + Number(r.daily_profit ?? 0), 0))} />
        <Stat label="Total paid" value={money(rows.reduce((a, r) => a + Number(r.total_earned ?? 0), 0))} />
      </div>
      <div className="flex flex-wrap gap-2">
        {(["active", "paused", "completed", "cancelled", "all"] as const).map((f) => (
          <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)} className="capitalize">{f}</Button>
        ))}
      </div>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {!loading && list.length === 0 && <p className="text-sm text-muted-foreground">No investments here.</p>}
      {list.map((r) => {
        const e = getE(r);
        const running = ["active", "paused"].includes(r.status);
        return (
          <div key={r.id} className="border rounded-lg p-3 space-y-3">
            <div className="flex flex-wrap justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium">{r.tier_name ?? "Plan"} · {money(r.amount)} <StatusBadge status={r.status} /></p>
                <p className="text-xs text-muted-foreground truncate">{r.profile?.email ?? r.user_id}</p>
                <p className="text-xs text-muted-foreground">Started {when(r.start_time ?? r.created_at)} · Last profit {r.last_profit_date ?? "—"}</p>
              </div>
              <p className="text-sm">Earned {money(r.total_earned ?? 0)}</p>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <label className="text-xs space-y-1"><span className="text-muted-foreground">Amount</span><Input className="h-8" inputMode="decimal" value={e.amount} onChange={(ev) => setE(r, "amount", ev.target.value)} /></label>
              <label className="text-xs space-y-1"><span className="text-muted-foreground">Daily profit</span><Input className="h-8" inputMode="decimal" value={e.daily_profit} onChange={(ev) => setE(r, "daily_profit", ev.target.value)} /></label>
              <label className="text-xs space-y-1"><span className="text-muted-foreground">Total earned</span><Input className="h-8" inputMode="decimal" value={e.total_earned} onChange={(ev) => setE(r, "total_earned", ev.target.value)} /></label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={busy === r.id} onClick={() => run(r.id, "investment_update", { amount: Number(e.amount), daily_profit: Number(e.daily_profit), total_earned: Number(e.total_earned) }, "Saved")}>Save changes</Button>
              {r.status === "active" && <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => run(r.id, "investment_update", { status: "paused" }, "Paused")}>Pause</Button>}
              {r.status === "paused" && <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => run(r.id, "investment_update", { status: "active" }, "Resumed")}>Resume</Button>}
              {running && <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => confirm("Stop this investment (no refund)?") && run(r.id, "investment_close", { refund: false }, "Stopped")}>Stop</Button>}
              {running && <Button size="sm" variant="destructive" disabled={busy === r.id} onClick={() => confirm("Cancel and refund the principal to the user?") && run(r.id, "investment_close", { refund: true }, "Cancelled & refunded")}>Cancel & refund</Button>}
              {!running && <Button size="sm" variant="ghost" className="text-destructive" disabled={busy === r.id} onClick={() => confirm("Delete this record?") && run(r.id, "investment_delete", {}, "Deleted")}>Delete</Button>}
            </div>
            {running && (
              <div className="flex flex-wrap gap-2">
                <Input className="h-8 min-w-0 flex-1 sm:max-w-[200px]" placeholder="Credit profit ($)" inputMode="decimal" value={e.credit} onChange={(ev) => setE(r, "credit", ev.target.value)} />
                <Button size="sm" variant="secondary" disabled={busy === r.id || !e.credit} onClick={() => run(r.id, "investment_credit_profit", { amount: Number(e.credit) }, "Profit credited to balance")}>Credit profit now</Button>
                <Button size="sm" variant="secondary" disabled={busy === r.id} onClick={() => run(r.id, "investment_credit_profit", { amount: Number(r.daily_profit) }, "Daily profit credited")}>Pay today's profit</Button>
              </div>
            )}
          </div>
        );
      })}
    </Section>
  );
}

function Kyc() {
  const [filter, setFilter] = useState<"pending" | "verified" | "info_requested" | "rejected">("pending");
  const { rows, loading, reload } = useRows("kyc_list", { status: filter });
  const [open, setOpen] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const view = async (id: string) => {
    if (open === id) { setOpen(null); setDetail(null); return; }
    setOpen(id);
    setDetail(null);
    try {
      setDetail(await adminCall("kyc_detail", { id }));
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const decide = async (id: string, decision: "verified" | "rejected" | "info_requested") => {
    if (decision !== "verified" && !reason.trim()) return toast.error("Write a review note");
    setBusy(true);
    try {
      await adminCall("kyc_decide", { id, decision, reason });
      toast.success(decision === "verified" ? "User verified" : decision === "info_requested" ? "More information requested" : "Submission rejected");
      setOpen(null); setDetail(null); setReason("");
      reload();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="KYC submissions" onReload={reload}>
      <div className="flex flex-wrap gap-2">
        {(["pending", "verified", "info_requested", "rejected"] as const).map((f) => (
          <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)}>
            {f === "verified" ? "Approved" : f === "info_requested" ? "More info" : f}
          </Button>
        ))}
      </div>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {!loading && rows.length === 0 && <p className="text-sm text-muted-foreground">Nothing here.</p>}
      {rows.map((r) => (
        <div key={r.id} className="border rounded-lg p-3 space-y-2">
          <div className="flex flex-wrap justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium">{r.full_name} <StatusBadge status={r.status === "verified" ? "approved" : r.status} /></p>
              <p className="text-xs font-mono text-muted-foreground">UID {r.profile?.uid ?? "—"}</p>
              <p className="text-xs text-muted-foreground">{r.profile?.email ?? r.user_id}</p>
              <p className="text-xs text-muted-foreground">
                {String(r.document_type).replace("_", " ")} · {r.document_number} · {r.country ?? "-"} · {r.date_of_birth ?? "-"}
              </p>
              <p className="text-xs text-muted-foreground">{when(r.created_at)}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => view(r.id)}>
              {open === r.id ? "Hide" : "Review"}
            </Button>
          </div>

          {open === r.id && (
            <div className="space-y-3 pt-2 border-t">
              {!detail && <Loader2 className="h-4 w-4 animate-spin" />}
              {detail && (
                <>
                  <div className="grid sm:grid-cols-3 gap-2">
                    {(["front", "back", "selfie"] as const).map((k) =>
                      detail.images?.[k] ? (
                        <a key={k} href={detail.images[k]} target="_blank" rel="noreferrer" className="block">
                          <img src={detail.images[k]} alt={k} className="w-full h-40 object-cover rounded-md border" />
                          <p className="text-xs text-center text-muted-foreground mt-1 capitalize">{k} (click to zoom)</p>
                        </a>
                      ) : null,
                    )}
                  </div>
                   {detail.row?.ai_quality_report && (
                     <div className="rounded-md border bg-muted/20 p-3 space-y-2">
                       <div className="flex items-center gap-2 text-sm font-medium">
                         {detail.row.ai_quality_report.passed ? <CheckCircle2 className="h-4 w-4 text-success" /> : <AlertTriangle className="h-4 w-4 text-destructive" />}
                         AI image quality: {detail.row.ai_quality_report.passed ? "Passed" : "Attention needed"}
                       </div>
                       <p className="text-xs text-muted-foreground">{detail.row.ai_quality_report.summary} AI checks capture quality only; approval remains manual.</p>
                       <div className="grid gap-1 sm:grid-cols-3">
                         {(detail.row.ai_quality_report.findings ?? []).map((finding: any) => <p key={finding.kind} className="text-xs"><span className="capitalize font-medium">{finding.kind}:</span> {finding.message}</p>)}
                       </div>
                     </div>
                   )}
                  {r.status === "pending" && (
                    <div className="space-y-2">
                      <Input
                        className="h-8"
                         placeholder="Reason required for reject or more information"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                      />
                       <div className="flex flex-wrap gap-2">
                        <Button size="sm" disabled={busy} onClick={() => decide(r.id, "verified")}>Approve</Button>
                         <Button size="sm" variant="secondary" disabled={busy} onClick={() => decide(r.id, "info_requested")}>Request more info</Button>
                        <Button size="sm" variant="destructive" disabled={busy} onClick={() => decide(r.id, "rejected")}>Reject</Button>
                      </div>
                    </div>
                  )}
                  {r.status === "rejected" && r.rejection_reason && (
                    <p className="text-xs text-muted-foreground">Reason: {r.rejection_reason}</p>
                  )}
                   {r.status === "info_requested" && r.info_request_note && (
                     <p className="text-xs text-muted-foreground">Requested: {r.info_request_note}</p>
                   )}
                </>
              )}
            </div>
          )}
        </div>
      ))}
    </Section>
  );
}

function TableEditor({
  table,
  title,
  fields,
}: {
  table: string;
  title: string;
  fields: { key: string; label: string; type?: string }[];
}) {
  const { rows, loading, reload } = useRows("list", { table });
  const [draft, setDraft] = useState<Record<string, any>>({});

  const save = async (row: Record<string, any>) => {
    const payload: Record<string, any> = { ...row };
    fields.forEach((f) => {
      if (f.type === "number") payload[f.key] = Number(payload[f.key] ?? 0);
      if (f.type === "boolean") payload[f.key] = !!payload[f.key];
    });
    try {
      await adminCall("upsert", { table, row: payload });
      toast.success("Saved");
      setDraft({});
      reload();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const remove = async (id: string) => {
    try {
      await adminCall("remove", { table, id });
      toast.success("Deleted");
      reload();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const fieldInput = (row: Record<string, any>, set: (v: Record<string, any>) => void, f: { key: string; label: string; type?: string }) =>
    f.type === "boolean" ? (
      <label key={f.key} className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={!!row[f.key]} onChange={(e) => set({ ...row, [f.key]: e.target.checked })} />
        {f.label}
      </label>
    ) : (
      <div key={f.key} className="space-y-1">
        <Label className="text-xs">{f.label}</Label>
        <Input
          className="h-8"
          value={row[f.key] ?? ""}
          inputMode={f.type === "number" ? "decimal" : undefined}
          onChange={(e) => set({ ...row, [f.key]: e.target.value })}
        />
      </div>
    );

  return (
    <Section title={title} onReload={reload}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {rows.map((row) => (
        <EditableRow key={row.id} row={row} fields={fields} fieldInput={fieldInput} onSave={save} onRemove={remove} />
      ))}
      <div className="border border-dashed rounded-lg p-3 space-y-2">
        <div className="grid sm:grid-cols-2 gap-2">{fields.map((f) => fieldInput(draft, setDraft, f))}</div>
        <Button size="sm" onClick={() => save(draft)}>
          <Plus className="h-4 w-4 mr-1" /> Add new
        </Button>
      </div>
    </Section>
  );
}

function EditableRow({
  row,
  fields,
  fieldInput,
  onSave,
  onRemove,
}: {
  row: Record<string, any>;
  fields: { key: string; label: string; type?: string }[];
  fieldInput: (row: Record<string, any>, set: (v: Record<string, any>) => void, f: { key: string; label: string; type?: string }) => JSX.Element;
  onSave: (row: Record<string, any>) => void;
  onRemove: (id: string) => void;
}) {
  const [local, setLocal] = useState(row);
  useEffect(() => setLocal(row), [row]);
  return (
    <div className="border rounded-lg p-3 space-y-2">
      <div className="grid sm:grid-cols-2 gap-2">{fields.map((f) => fieldInput(local, setLocal, f))}</div>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => onSave(local)}>Save</Button>
        <Button size="sm" variant="ghost" onClick={() => onRemove(row.id)}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export default function ControlPanel() {
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!getAdminToken()) {
      setChecking(false);
      return;
    }
    adminCall("session")
      .then(() => setAuthed(true))
      .catch(() => clearAdminToken())
      .finally(() => setChecking(false));
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }
  if (!authed) return <LoginScreen onDone={() => setAuthed(true)} />;

  return <AdminShell onLogout={() => { clearAdminToken(); setAuthed(false); }} />;
}

/* ------------------------------------------------------------------ */
/* Shell: sidebar + topbar + theme toggle (desktop and phone)          */
/* ------------------------------------------------------------------ */

type NavItem = { key: string; label: string; icon: React.ElementType };

const NAV_GROUPS: { group: string; items: NavItem[] }[] = [
  {
    group: "Main",
    items: [
      { key: "overview", label: "Dashboard", icon: LayoutDashboard },
      { key: "users", label: "User Management", icon: UsersIcon },
    ],
  },
  {
    group: "Operations",
    items: [
      { key: "deposits", label: "Deposit Requests", icon: ArrowDownToLine },
      { key: "withdrawals", label: "Withdrawal Requests", icon: ArrowUpFromLine },
      { key: "withdraw-pw", label: "Withdrawal Passwords", icon: KeyRound },
      { key: "kyc", label: "KYC Verification", icon: ShieldCheck },
      { key: "binary", label: "Binary Market", icon: LineChart },
      { key: "spot", label: "Spot Trades", icon: CandlestickChart },
      { key: "trades", label: "AI Trades", icon: Bot },
      { key: "investments", label: "Active Investments", icon: PiggyBank },
      { key: "events", label: "Rewards Hub", icon: Gift },
    ],
  },
  {
    group: "Settings",
    items: [
      { key: "deposit-settings", label: "Payment Methods", icon: Wallet },
      { key: "email", label: "Email (SMTP)", icon: Mail },
      { key: "site", label: "Site Content", icon: Globe },
      { key: "security", label: "Security Center", icon: Lock },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);
const THEME_KEY = "tron-meta-theme";

function AdminShell({ onLogout }: { onLogout: () => void }) {
  const [active, setActive] = useState<string>(() => sessionStorage.getItem("tm_admin_tab") || "overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    document.documentElement.classList.contains("light") ? "light" : "dark",
  );

  useEffect(() => {
    sessionStorage.setItem("tm_admin_tab", active);
  }, [active]);

  const applyTheme = (next: "light" | "dark") => {
    document.documentElement.classList.remove("light", "dark");
    document.documentElement.classList.add(next);
    localStorage.setItem(THEME_KEY, next);
    setTheme(next);
  };

  const go = (key: string) => {
    setActive(key);
    setMenuOpen(false);
    window.scrollTo({ top: 0 });
  };

  const current = ALL_ITEMS.find((i) => i.key === active) ?? ALL_ITEMS[0];

  const nav = (
    <nav className="space-y-5 p-3">
      {NAV_GROUPS.map((g) => (
        <div key={g.group}>
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{g.group}</p>
          <div className="space-y-0.5">
            {g.items.map((item) => {
              const Icon = item.icon;
              const isActive = item.key === active;
              return (
                <button
                  key={item.key}
                  onClick={() => go(item.key)}
                  className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors ${
                    isActive
                      ? "bg-primary text-primary-foreground font-medium"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <div className="border-t pt-3">
        <button
          onClick={onLogout}
          className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm text-destructive transition-colors hover:bg-destructive/10"
        >
          <LogOut className="h-4 w-4" /> Log out
        </button>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 overflow-y-auto border-r bg-background lg:block">
        <div className="flex h-14 items-center gap-2 border-b px-5">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <span className="font-bold tracking-tight">TRON Meta Admin</span>
        </div>
        {nav}
      </aside>

      {/* Mobile drawer */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-72 overflow-y-auto p-0">
          <SheetHeader className="flex h-14 flex-row items-center gap-2 space-y-0 border-b px-5 text-left">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <SheetTitle className="text-base font-bold tracking-tight">TRON Meta Admin</SheetTitle>
          </SheetHeader>
          {nav}
        </SheetContent>
      </Sheet>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur">
          <Button size="icon" variant="ghost" className="lg:hidden" onClick={() => setMenuOpen(true)}>
            <Menu className="h-5 w-5" />
          </Button>
          <h1 className="truncate text-sm font-semibold sm:text-base">{current.label}</h1>
          <div className="ml-auto flex items-center gap-1">
            <Button
              size="icon"
              variant="ghost"
              title="Switch theme"
              onClick={() => applyTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button size="sm" variant="outline" className="hidden sm:inline-flex" onClick={onLogout}>
              <LogOut className="mr-1 h-4 w-4" /> Log out
            </Button>
          </div>
        </header>

        <main className="mx-auto max-w-7xl space-y-4 p-3 sm:p-5">
          {active === "overview" && <AdminDashboard onNavigate={go} />}
          {active === "users" && <AdminUsers />}
          {active === "deposits" && <Requests kind="deposits" />}
          {active === "withdrawals" && <Requests kind="withdrawals" />}
          {active === "withdraw-pw" && <WithdrawPasswords />}
          {active === "kyc" && <Kyc />}
          {active === "binary" && <AdminBinaryTrades />}
          {active === "spot" && <AdminSpotTrades />}
          {active === "trades" && <Trades />}
          {active === "investments" && <Investments />}
          {active === "events" && <AdminEventsPanel />}
          {active === "email" && <EmailSettings />}
          {active === "security" && <SecurityCenter />}

          {active === "deposit-settings" && (
            <>
              <TableEditor
                table="admin_wallet"
                title="On-chain deposit wallets"
                fields={[
                  { key: "method", label: "Network / method (e.g. TRC20)" },
                  { key: "address", label: "Wallet address" },
                ]}
              />
              <TableEditor
                table="binance_direct_options"
                title="Binance Direct amounts & links"
                fields={[
                  { key: "amount", label: "Amount", type: "number" },
                  { key: "currency", label: "Currency" },
                  { key: "link_url", label: "Payment link" },
                  { key: "sort_order", label: "Order", type: "number" },
                  { key: "active", label: "Active", type: "boolean" },
                ]}
              />
            </>
          )}

          {active === "site" && (
            <>
              <TableEditor
                table="contact_info"
                title="Contact details"
                fields={[
                  { key: "email", label: "Support email" },
                  { key: "whatsapp_number", label: "WhatsApp number" },
                ]}
              />
              <TableEditor
                table="social_media_links"
                title="Social links"
                fields={[
                  { key: "platform", label: "Platform" },
                  { key: "icon_name", label: "Icon name" },
                  { key: "url", label: "URL" },
                  { key: "sort_order", label: "Order", type: "number" },
                  { key: "is_active", label: "Active", type: "boolean" },
                ]}
              />
              <TableEditor
                table="coins"
                title="Coins"
                fields={[
                  { key: "name", label: "Name" },
                  { key: "symbol", label: "Symbol" },
                  { key: "fake_price", label: "Price", type: "number" },
                  { key: "price_change_24h", label: "24h change %", type: "number" },
                ]}
              />
              <TableEditor
                table="leaderboard"
                title="Leaderboard"
                fields={[
                  { key: "rank", label: "Rank", type: "number" },
                  { key: "name", label: "Name" },
                  { key: "country_flag", label: "Flag" },
                  { key: "investment_amount", label: "Investment", type: "number" },
                  { key: "earnings", label: "Earnings", type: "number" },
                ]}
              />
            </>
          )}
        </main>
      </div>
    </div>
  );
}

