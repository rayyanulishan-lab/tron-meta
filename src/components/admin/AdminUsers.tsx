import { useCallback, useEffect, useMemo, useState } from "react";
import { adminCall } from "@/lib/adminApi";
import AdminHoldings from "./AdminHoldings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import {
  ArrowLeft,
  Ban,
  Check,
  Loader2,
  Lock,
  Eye,
  EyeOff,
  Pencil,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from "lucide-react";

const money = (n: unknown) =>
  `$${Number(n ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`;
const when = (d?: string | null) => (d ? new Date(d).toLocaleString() : "—");
const toLocalInput = (d?: string | null) => {
  if (!d) return "";
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const KYC_STYLES: Record<string, string> = {
  verified: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
  pending: "bg-amber-500/15 text-amber-500 border-amber-500/30",
  info_requested: "bg-amber-500/15 text-amber-500 border-amber-500/30",
  rejected: "bg-destructive/15 text-destructive border-destructive/30",
  unverified: "bg-muted text-muted-foreground border-border",
};

function KycBadge({ status }: { status?: string | null }) {
  const s = status ?? "unverified";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
        KYC_STYLES[s] ?? KYC_STYLES.unverified
      }`}
    >
      {s.replace("_", " ")}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Editable record row (overwrite mode)                                */
/* ------------------------------------------------------------------ */

type FieldDef = { key: string; label: string; type?: "text" | "number" | "datetime" };

function RecordRow({
  entity,
  row,
  fields,
  summary,
  overwrite,
  onChanged,
}: {
  entity: string;
  row: any;
  fields: FieldDef[];
  summary: React.ReactNode;
  overwrite: boolean;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const startEdit = () => {
    const d: Record<string, string> = {};
    fields.forEach((f) => {
      d[f.key] = f.type === "datetime" ? toLocalInput(row[f.key]) : row[f.key] == null ? "" : String(row[f.key]);
    });
    setDraft(d);
    setEditing(true);
  };

  const save = async () => {
    setBusy(true);
    try {
      const patch: Record<string, unknown> = {};
      fields.forEach((f) => {
        const v = draft[f.key];
        if (v === undefined) return;
        if (f.type === "number") patch[f.key] = v === "" ? null : Number(v);
        else if (f.type === "datetime") patch[f.key] = v === "" ? null : new Date(v).toISOString();
        else patch[f.key] = v;
      });
      await adminCall("overwrite_record", { entity, id: row.id, patch });
      toast.success("Record updated");
      setEditing(false);
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await adminCall("delete_record", { entity, id: row.id });
      toast.success("Record deleted");
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-lg border p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">{summary}</div>
        {overwrite && !editing && (
          <div className="flex gap-1">
            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={startEdit} title="Edit record">
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-destructive"
              disabled={busy}
              onClick={remove}
              title="Delete record"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            </Button>
          </div>
        )}
      </div>

      {editing && (
        <div className="mt-3 space-y-3 border-t pt-3">
          <div className="grid gap-2 sm:grid-cols-2">
            {fields.map((f) => (
              <div key={f.key} className="space-y-1">
                <Label className="text-xs">{f.label}</Label>
                <Input
                  className="h-8"
                  type={f.type === "datetime" ? "datetime-local" : "text"}
                  inputMode={f.type === "number" ? "decimal" : undefined}
                  value={draft[f.key] ?? ""}
                  onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
                />
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={save} disabled={busy}>
              {busy ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Check className="mr-1 h-3.5 w-3.5" />} Save
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              <X className="mr-1 h-3.5 w-3.5" /> Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function RecordList({
  entity,
  rows,
  fields,
  overwrite,
  onChanged,
  userId,
  render,
  empty,
}: {
  entity: string;
  rows: any[];
  fields: FieldDef[];
  overwrite: boolean;
  onChanged: () => void;
  userId: string;
  render: (row: any) => React.ReactNode;
  empty: string;
}) {
  const [clearing, setClearing] = useState(false);
  const clearAll = async () => {
    setClearing(true);
    try {
      await adminCall("clear_user_records", { entity, user_id: userId });
      toast.success("History cleared");
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="space-y-2">
      {overwrite && rows.length > 0 && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button size="sm" variant="destructive" disabled={clearing}>
              {clearing ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Trash2 className="mr-1 h-3.5 w-3.5" />}
              Clear all ({rows.length})
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this entire history?</AlertDialogTitle>
              <AlertDialogDescription>
                All {rows.length} records for this user will be permanently removed. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={clearAll}>Delete everything</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      {rows.length === 0 && <p className="text-sm text-muted-foreground">{empty}</p>}
      {rows.map((r) => (
        <RecordRow
          key={r.id}
          entity={entity}
          row={r}
          fields={fields}
          overwrite={overwrite}
          onChanged={onChanged}
          summary={render(r)}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* User detail                                                         */
/* ------------------------------------------------------------------ */

function UserDetail({ userId, onBack, onDeleted }: { userId: string; onBack: () => void; onDeleted: () => void }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [overwrite, setOverwrite] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [banReason, setBanReason] = useState("");
  const [banUntil, setBanUntil] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminCall<any>("user_detail", { user_id: userId });
      setData(res);
      setBanReason(res.profile?.ban_reason ?? "");
      setBanUntil(toLocalInput(res.profile?.banned_until));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  const p = data?.profile;
  const s = data?.stats;

  const adjust = async (sign: number) => {
    const delta = Number(amount) * sign;
    if (!delta || !Number.isFinite(delta)) return toast.error("Enter an amount");
    setBusy("balance");
    try {
      await adminCall("adjust_balance", { user_id: userId, delta, reason: reason.trim() || "Adjusted from control panel" });
      toast.success("Balance updated");
      setAmount("");
      setReason("");
      load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const setFlags = async (patch: Record<string, unknown>, label: string) => {
    setBusy(label);
    try {
      await adminCall("set_user_flags", { user_id: userId, ...patch });
      toast.success("Account updated");
      load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const setKyc = async (status: "verified" | "unverified") => {
    setBusy("kyc");
    try {
      await adminCall("set_user_kyc", { user_id: userId, status });
      toast.success(status === "verified" ? "Verified — all features unlocked" : "Verification revoked");
      load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const deleteAccount = async () => {
    setBusy("delete");
    try {
      await adminCall("delete_user", { user_id: userId });
      toast.success("Account deleted");
      onDeleted();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex h-60 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button size="sm" variant="ghost" onClick={onBack}>
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to users
        </Button>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-md border px-3 py-1.5">
            <Switch id="ow" checked={overwrite} onCheckedChange={setOverwrite} />
            <Label htmlFor="ow" className="cursor-pointer text-xs font-semibold uppercase tracking-wide">
              Overwrite mode
            </Label>
          </div>
          <Button size="sm" variant="outline" onClick={load}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {overwrite && (
        <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-600 dark:text-amber-400">
          Overwrite mode is on. You can edit or delete this user's transactions, trades, dates and activity records.
        </div>
      )}

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-lg font-semibold">{p?.full_name || p?.username || p?.email || "User"}</h2>
                <KycBadge status={p?.kyc_status} />
                {p?.is_banned && <Badge variant="destructive">Suspended</Badge>}
                {p?.withdrawals_locked && <Badge variant="secondary">Withdrawals locked</Badge>}
                {p?.trading_locked && <Badge variant="secondary">Trading locked</Badge>}
                {p?.leaderboard_hidden && <Badge variant="secondary">Hidden from leaderboard</Badge>}
              </div>
              <p className="mt-1 break-all text-sm text-muted-foreground">
                {p?.email} · UID {p?.uid ?? "—"}
              </p>
              <p className="text-xs text-muted-foreground">
                Joined {when(p?.created_at)} · Ref {p?.ref_code ?? "—"} · {p?.country ?? "No country"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          ["Real balance", money(s?.balance)],
          ["Total deposited", money(s?.totalDeposited)],
          ["Total withdrawn", money(s?.totalWithdrawn)],
          ["Trade volume", money(s?.tradeVolume)],
          ["Trade net P/L", money(s?.tradeNet)],
        ].map(([label, value]) => (
          <Card key={label}>
            <CardContent className="p-3">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
              <p className="mt-1 text-base font-bold sm:text-lg">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Real balance manager</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Amount</Label>
              <Input inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Reason (optional)</Label>
              <Input placeholder="e.g. bonus credit" value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            <div className="flex gap-2">
              <Button className="flex-1" disabled={busy === "balance"} onClick={() => adjust(1)}>
                Add
              </Button>
              <Button className="flex-1" variant="outline" disabled={busy === "balance"} onClick={() => adjust(-1)}>
                Deduct
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Suspension</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm">
              {p?.is_banned ? (
                <span className="font-medium text-destructive">
                  Suspended {p?.banned_until ? `until ${when(p.banned_until)}` : "permanently"}
                </span>
              ) : (
                <span className="text-muted-foreground">Account in good standing</span>
              )}
            </p>
            <div className="space-y-1.5">
              <Label className="text-xs">Suspend until (leave empty = permanent)</Label>
              <Input type="datetime-local" value={banUntil} onChange={(e) => setBanUntil(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Reason shown to the user</Label>
              <Input
                placeholder="e.g. Suspicious trading pattern"
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
              />
            </div>
            {p?.is_banned ? (
              <Button
                className="w-full"
                variant="outline"
                disabled={busy === "ban"}
                onClick={() => setFlags({ is_banned: false, ban_reason: "", banned_until: "" }, "ban")}
              >
                <Unlock className="mr-1 h-4 w-4" /> Lift suspension
              </Button>
            ) : (
              <Button
                className="w-full"
                variant="destructive"
                disabled={busy === "ban"}
                onClick={() => setFlags({ is_banned: true, ban_reason: banReason, banned_until: banUntil }, "ban")}
              >
                <Ban className="mr-1 h-4 w-4" /> Suspend account
              </Button>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Account controls</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button
              className="w-full justify-start"
              variant="outline"
              disabled={busy === "wd"}
              onClick={() => setFlags({ withdrawals_locked: !p?.withdrawals_locked }, "wd")}
            >
              {p?.withdrawals_locked ? <Unlock className="mr-2 h-4 w-4" /> : <Lock className="mr-2 h-4 w-4" />}
              {p?.withdrawals_locked ? "Unlock withdrawals" : "Lock withdrawals"}
            </Button>
            <Button
              className="w-full justify-start"
              variant="outline"
              disabled={busy === "tr"}
              onClick={() => setFlags({ trading_locked: !p?.trading_locked }, "tr")}
            >
              {p?.trading_locked ? <Unlock className="mr-2 h-4 w-4" /> : <Lock className="mr-2 h-4 w-4" />}
              {p?.trading_locked ? "Unlock trading" : "Lock trading"}
            </Button>
            <Button
              className="w-full justify-start"
              variant="outline"
              disabled={busy === "lb"}
              onClick={() => setFlags({ leaderboard_hidden: !p?.leaderboard_hidden }, "lb")}
            >
              {p?.leaderboard_hidden ? <Eye className="mr-2 h-4 w-4" /> : <EyeOff className="mr-2 h-4 w-4" />}
              {p?.leaderboard_hidden ? "Show on leaderboard" : "Hide from leaderboard"}
            </Button>
            <PnlOverride userId={userId} />
            <Button
              className="w-full justify-start"
              variant="outline"
              disabled={busy === "kyc"}
              onClick={() => setKyc(p?.kyc_status === "verified" ? "unverified" : "verified")}
            >
              <ShieldCheck className="mr-2 h-4 w-4" />
              {p?.kyc_status === "verified" ? "Revoke KYC" : "Verify & unlock"}
            </Button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button className="w-full justify-start" variant="destructive" disabled={busy === "delete"}>
                  <Trash2 className="mr-2 h-4 w-4" /> Delete account
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this account permanently?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Every trade, transaction, document and log for {p?.email} will be erased. This cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={deleteAccount}>Delete account</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">History</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="trades">
            <TabsList className="flex h-auto flex-wrap justify-start">
              <TabsTrigger value="trades">Trades ({data?.binary_trades?.length ?? 0})</TabsTrigger>
              <TabsTrigger value="deposits">Deposits ({data?.deposits?.length ?? 0})</TabsTrigger>
              <TabsTrigger value="withdrawals">Withdrawals ({data?.withdrawals?.length ?? 0})</TabsTrigger>
              <TabsTrigger value="spot">Spot ({data?.spot_trades?.length ?? 0})</TabsTrigger>
              <TabsTrigger value="bot">AI trades ({data?.bot_trades?.length ?? 0})</TabsTrigger>
              <TabsTrigger value="assets">Holdings ({data?.assets?.length ?? 0})</TabsTrigger>
              <TabsTrigger value="logs">Activity ({data?.logs?.length ?? 0})</TabsTrigger>
            </TabsList>

            <TabsContent value="trades" className="mt-3">
              <RecordList
                entity="binary_trades"
                userId={userId}
                rows={data?.binary_trades ?? []}
                overwrite={overwrite}
                onChanged={load}
                empty="No trades yet."
                fields={[
                  { key: "status", label: "Status (win / loss / pending / tie)" },
                  { key: "direction", label: "Direction (UP / DOWN)" },
                  { key: "amount", label: "Amount", type: "number" },
                  { key: "payout_amount", label: "Payout", type: "number" },
                  { key: "entry_price", label: "Entry price", type: "number" },
                  { key: "exit_price", label: "Exit price", type: "number" },
                  { key: "placed_at", label: "Placed at", type: "datetime" },
                  { key: "expire_at", label: "Expire at", type: "datetime" },
                  { key: "settled_at", label: "Settled at", type: "datetime" },
                  { key: "created_at", label: "Created at", type: "datetime" },
                ]}
                render={(t) => (
                  <>
                    <div className="text-sm font-medium">
                      {t.coin_symbol} · {t.direction} · {money(t.amount)}{" "}
                      <Badge variant={t.status === "win" ? "default" : t.status === "loss" ? "destructive" : "secondary"}>
                        {t.status}
                      </Badge>
                      {t.is_demo && <Badge variant="outline" className="ml-1">demo</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Entry {t.entry_price} → Exit {t.exit_price ?? "—"} · payout {money(t.payout_amount)}
                    </p>
                    <p className="text-xs text-muted-foreground">Placed {when(t.placed_at)}</p>
                  </>
                )}
              />
            </TabsContent>

            <TabsContent value="deposits" className="mt-3">
              <RecordList
                entity="deposits"
                userId={userId}
                rows={data?.deposits ?? []}
                overwrite={overwrite}
                onChanged={load}
                empty="No deposits yet."
                fields={[
                  { key: "status", label: "Status (pending / approved / rejected)" },
                  { key: "amount", label: "Amount", type: "number" },
                  { key: "wallet_method", label: "Method" },
                  { key: "transaction_hash", label: "TXID" },
                  { key: "created_at", label: "Created at", type: "datetime" },
                  { key: "approved_at", label: "Approved at", type: "datetime" },
                ]}
                render={(r) => (
                  <>
                    <div className="text-sm font-medium">
                      {money(r.amount)}{" "}
                      <Badge variant={r.status === "approved" ? "default" : r.status === "rejected" ? "destructive" : "secondary"}>
                        {r.status}
                      </Badge>
                    </div>
                    <p className="break-all text-xs text-muted-foreground">
                      {r.wallet_method ?? r.platform ?? "—"} · {r.transaction_hash ?? "no TXID"}
                    </p>
                    <p className="text-xs text-muted-foreground">{when(r.created_at)}</p>
                  </>
                )}
              />
            </TabsContent>

            <TabsContent value="withdrawals" className="mt-3">
              <RecordList
                entity="withdrawals"
                userId={userId}
                rows={data?.withdrawals ?? []}
                overwrite={overwrite}
                onChanged={load}
                empty="No withdrawals yet."
                fields={[
                  { key: "status", label: "Status (pending / approved / rejected)" },
                  { key: "amount", label: "Amount", type: "number" },
                  { key: "wallet_address", label: "Wallet address" },
                  { key: "transaction_hash", label: "TXID" },
                  { key: "created_at", label: "Created at", type: "datetime" },
                  { key: "processed_at", label: "Processed at", type: "datetime" },
                ]}
                render={(r) => (
                  <>
                    <div className="text-sm font-medium">
                      {money(r.amount)}{" "}
                      <Badge variant={r.status === "approved" ? "default" : r.status === "rejected" ? "destructive" : "secondary"}>
                        {r.status}
                      </Badge>
                    </div>
                    <p className="break-all text-xs text-muted-foreground">{r.wallet_address ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">{when(r.created_at)}</p>
                  </>
                )}
              />
            </TabsContent>

            <TabsContent value="spot" className="mt-3">
              <RecordList
                entity="spot_trades"
                userId={userId}
                rows={data?.spot_trades ?? []}
                overwrite={overwrite}
                onChanged={load}
                empty="No spot trades yet."
                fields={[
                  { key: "trade_type", label: "Type (BUY / SELL)" },
                  { key: "price", label: "Price", type: "number" },
                  { key: "quantity", label: "Quantity", type: "number" },
                  { key: "total_usdt", label: "Total USDT", type: "number" },
                  { key: "fee_amount", label: "Fee", type: "number" },
                  { key: "created_at", label: "Created at", type: "datetime" },
                ]}
                render={(r) => (
                  <>
                    <p className="text-sm font-medium">
                      {r.trade_type} {r.coin_symbol} · {money(r.total_usdt)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {r.quantity} @ {r.price} · fee {money(r.fee_amount)}
                    </p>
                    <p className="text-xs text-muted-foreground">{when(r.created_at)}</p>
                  </>
                )}
              />
            </TabsContent>

            <TabsContent value="bot" className="mt-3">
              <RecordList
                entity="bot_trades"
                userId={userId}
                rows={data?.bot_trades ?? []}
                overwrite={overwrite}
                onChanged={load}
                empty="No AI trades yet."
                fields={[
                  { key: "status", label: "Status" },
                  { key: "trade_amount", label: "Amount", type: "number" },
                  { key: "profit_amount", label: "Profit", type: "number" },
                  { key: "created_at", label: "Created at", type: "datetime" },
                  { key: "resolved_at", label: "Resolved at", type: "datetime" },
                ]}
                render={(r) => (
                  <>
                    <div className="text-sm font-medium">
                      {r.coin_symbol ?? "Trade"} · {money(r.trade_amount ?? r.amount)} <Badge variant="secondary">{r.status}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Profit {money(r.profit_amount)} · net {money(r.net_profit)}
                    </p>
                    <p className="text-xs text-muted-foreground">{when(r.created_at)}</p>
                  </>
                )}
              />
            </TabsContent>

            <TabsContent value="assets" className="mt-3 space-y-2">
              <AdminHoldings assets={data?.assets ?? []} overwrite={overwrite} onChanged={load} />
            </TabsContent>

            <TabsContent value="logs" className="mt-3">
              <RecordList
                entity="user_activity_logs"
                userId={userId}
                rows={data?.logs ?? []}
                overwrite={overwrite}
                onChanged={load}
                empty="No activity yet."
                fields={[
                  { key: "activity_type", label: "Type" },
                  { key: "description", label: "Description" },
                  { key: "amount", label: "Amount", type: "number" },
                  { key: "created_at", label: "Created at", type: "datetime" },
                ]}
                render={(r) => (
                  <>
                    <p className="text-sm font-medium">{r.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.activity_type} · {when(r.created_at)}
                      {r.amount != null ? ` · ${money(r.amount)}` : ""}
                    </p>
                  </>
                )}
              />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* User list                                                           */
/* ------------------------------------------------------------------ */

export default function AdminUsers() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminCall<{ rows: any[] }>("users");
      setRows(res.rows ?? []);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((u) =>
      [u.email, u.username, u.full_name, u.uid, u.ref_code, u.phone].some((v) =>
        String(v ?? "").toLowerCase().includes(q),
      ),
    );
  }, [rows, query]);

  if (selected) {
    return (
      <UserDetail
        userId={selected}
        onBack={() => {
          setSelected(null);
          load();
        }}
        onDeleted={() => {
          setSelected(null);
          load();
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold sm:text-xl">User management</h2>
          <p className="text-xs text-muted-foreground">
            Showing {filtered.length} of {rows.length} accounts
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={load} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        </Button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Search by email, username, name, UID or phone"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {loading && rows.length === 0 && (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}
      {!loading && filtered.length === 0 && <p className="text-sm text-muted-foreground">No accounts found.</p>}

      {/* Table on wide screens */}
      <div className="hidden overflow-hidden rounded-lg border lg:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 text-left font-medium">User</th>
              <th className="px-4 py-2.5 text-right font-medium">Balance</th>
              <th className="px-4 py-2.5 text-left font-medium">KYC</th>
              <th className="px-4 py-2.5 text-left font-medium">Status</th>
              <th className="px-4 py-2.5 text-left font-medium">Joined</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.id} className="border-t transition-colors hover:bg-muted/40">
                <td className="px-4 py-2.5">
                  <p className="font-medium">{u.full_name || u.username || "—"}</p>
                  <p className="text-xs text-muted-foreground">{u.email}</p>
                </td>
                <td className="px-4 py-2.5 text-right font-semibold">{money(u.balance)}</td>
                <td className="px-4 py-2.5">
                  <KycBadge status={u.kyc_status} />
                </td>
                <td className="px-4 py-2.5">
                  {u.is_banned ? (
                    <Badge variant="destructive">Suspended</Badge>
                  ) : u.withdrawals_locked || u.trading_locked ? (
                    <Badge variant="secondary">Restricted</Badge>
                  ) : (
                    <span className="text-xs text-muted-foreground">Active</span>
                  )}
                </td>
                <td className="px-4 py-2.5 text-xs text-muted-foreground">{when(u.created_at)}</td>
                <td className="px-4 py-2.5 text-right">
                  <Button size="sm" variant="outline" onClick={() => setSelected(u.user_id)}>
                    View
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Cards on phones */}
      <div className="space-y-2 lg:hidden">
        {filtered.map((u) => (
          <button
            key={u.id}
            onClick={() => setSelected(u.user_id)}
            className="w-full rounded-lg border p-3 text-left transition-colors active:bg-muted/50"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-medium">{u.full_name || u.username || "—"}</p>
                <p className="truncate text-xs text-muted-foreground">{u.email}</p>
              </div>
              <p className="shrink-0 font-semibold">{money(u.balance)}</p>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <KycBadge status={u.kyc_status} />
              {u.is_banned && <Badge variant="destructive">Suspended</Badge>}
              {(u.withdrawals_locked || u.trading_locked) && !u.is_banned && <Badge variant="secondary">Restricted</Badge>}
              <span className="text-[11px] text-muted-foreground">UID {u.uid ?? "—"}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function PnlOverride({ userId }: { userId: string }) {
  const [enabled, setEnabled] = useState(false);
  const [value, setValue] = useState("0");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    adminCall<any>("get_pnl_override", { user_id: userId })
      .then((r) => { setEnabled(!!r.row?.use_today_override); setValue(String(r.row?.today_profit_override ?? 0)); })
      .catch(() => {});
  }, [userId]);
  const save = async (en = enabled) => {
    setSaving(true);
    try {
      await adminCall("set_pnl_override", { user_id: userId, enabled: en, value: Number(value) || 0 });
      toast.success(en ? "User P&L override saved" : "P&L back to real value");
    } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
  };
  return (
    <div className="space-y-2 rounded-md border p-3">
      <div className="flex items-center justify-between">
        <Label className="text-sm">Custom 24h P&L</Label>
        <Switch checked={enabled} onCheckedChange={(v) => { setEnabled(v); save(v); }} />
      </div>
      <div className="flex gap-2">
        <Input type="number" step="0.01" value={value} onChange={(e) => setValue(e.target.value)} placeholder="e.g. 25.50 or -10" />
        <Button size="sm" disabled={saving} onClick={() => save(true).then(() => setEnabled(true))}>Save</Button>
      </div>
      <p className="text-xs text-muted-foreground">When on, the user's dashboard shows this amount instead of the real P&L.</p>
    </div>
  );
}
