import { useCallback, useEffect, useRef, useState } from "react";
import { adminCall } from "@/lib/adminApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { ImagePlus, Loader2, Plus, RefreshCw, Trash2, X } from "lucide-react";

type EventRow = {
  id?: string;
  title: string;
  description: string;
  type: string;
  goal_amount: number | string;
  secondary_goal_amount: number | string | null;
  reward_amount: number | string;
  is_active: boolean;
  expires_at: string | null;
  banner_url: string | null;
  slug: string | null;
  theme: string | null;
};

const TYPES = [
  { value: "trading_milestone", label: "Trading milestone (trade volume)" },
  { value: "first_deposit", label: "First deposit" },
  { value: "referral", label: "Referral count" },
  { value: "single_deposit_then_volume", label: "Deposit then trade volume" },
  { value: "custom", label: "Custom" },
];

const THEMES = [
  { value: "default", label: "Default (gold)" },
  { value: "eid-emerald-gold", label: "Eid (emerald + gold)" },
];

const blank: EventRow = {
  title: "",
  description: "",
  type: "trading_milestone",
  goal_amount: 500,
  secondary_goal_amount: 0,
  reward_amount: 5,
  is_active: true,
  expires_at: null,
  banner_url: null,
  slug: null,
  theme: "default",
};

const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const slugify = (value: string) =>
  value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

function goalLabel(type: string) {
  if (type === "first_deposit") return "Minimum first deposit ($) — 0 means any deposit";
  if (type === "referral") return "Referrals required";
  if (type === "single_deposit_then_volume") return "Qualifying deposit amount ($)";
  return "Goal amount ($)";
}

function EventForm({
  value,
  onChange,
  onSubmit,
  onDelete,
  busy,
  submitLabel,
}: {
  value: EventRow;
  onChange: (row: EventRow) => void;
  onSubmit: () => void;
  onDelete?: () => void;
  busy: boolean;
  submitLabel: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const pickBanner = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be 5 MB or smaller");
      return;
    }
    setUploading(true);
    try {
      const dataUrl: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Could not read the image"));
        reader.readAsDataURL(file);
      });
      const res = await adminCall<{ url: string }>("upload_banner", { data: dataUrl });
      onChange({ ...value, banner_url: res.url });
      toast.success("Banner uploaded");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const isSDV = value.type === "single_deposit_then_volume";

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label className="text-xs">Title</Label>
        <Input value={value.title} onChange={(e) => onChange({ ...value, title: e.target.value })} placeholder="Trade $500 and earn $5" />
      </div>

      <div className="space-y-1">
        <Label className="text-xs">Description / task text shown to users</Label>
        <Textarea
          rows={2}
          value={value.description}
          onChange={(e) => onChange({ ...value, description: e.target.value })}
          placeholder="Complete AI trades totalling $500 in volume"
        />
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Task type</Label>
          <Select value={value.type} onValueChange={(v) => onChange({ ...value, type: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Reward amount ($)</Label>
          <Input
            type="number"
            step="0.01"
            value={value.reward_amount}
            onChange={(e) => onChange({ ...value, reward_amount: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">{goalLabel(value.type)}</Label>
          <Input
            type="number"
            step="0.01"
            value={value.goal_amount}
            onChange={(e) => onChange({ ...value, goal_amount: e.target.value })}
          />
        </div>
        {isSDV && (
          <div className="space-y-1">
            <Label className="text-xs">Trade volume goal after deposit ($)</Label>
            <Input
              type="number"
              step="0.01"
              value={value.secondary_goal_amount ?? 0}
              onChange={(e) => onChange({ ...value, secondary_goal_amount: e.target.value })}
            />
          </div>
        )}
        <div className="space-y-1">
          <Label className="text-xs">Ends at (optional)</Label>
          <Input
            type="datetime-local"
            value={toLocalInput(value.expires_at)}
            onChange={(e) => onChange({ ...value, expires_at: e.target.value ? new Date(e.target.value).toISOString() : null })}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Page link (slug) — needed for banner tap</Label>
          <Input
            value={value.slug ?? ""}
            placeholder="eid-bonus"
            onChange={(e) => onChange({ ...value, slug: slugify(e.target.value) || null })}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Theme</Label>
          <Select value={value.theme ?? "default"} onValueChange={(v) => onChange({ ...value, theme: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {THEMES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-xs">Banner image (shown at the top of Rewards Hub)</Label>
        {value.banner_url ? (
          <div className="relative w-full max-w-sm">
            <img src={value.banner_url} alt="Event banner" className="w-full rounded-lg border object-cover aspect-[16/9]" />
            <Button
              type="button"
              size="icon"
              variant="secondary"
              className="absolute top-2 right-2 h-7 w-7"
              onClick={() => onChange({ ...value, banner_url: null })}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No banner yet. 16:9 image works best.</p>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) pickBanner(f); }}
        />
        <Button type="button" size="sm" variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}>
          {uploading ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <ImagePlus className="h-4 w-4 mr-1" />}
          {value.banner_url ? "Replace banner" : "Upload banner"}
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Switch checked={value.is_active} onCheckedChange={(v) => onChange({ ...value, is_active: v })} />
        <span className="text-sm">Visible to users</span>
      </div>

      <div className="flex gap-2">
        <Button size="sm" onClick={onSubmit} disabled={busy || uploading}>
          {busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
          {submitLabel}
        </Button>
        {onDelete && (
          <Button size="sm" variant="ghost" onClick={onDelete}>
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        )}
      </div>
    </div>
  );
}

function EventCard({ row, onSaved }: { row: EventRow; onSaved: () => void }) {
  const [local, setLocal] = useState<EventRow>(row);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => setLocal(row), [row]);

  const save = async () => {
    setBusy(true);
    try {
      await adminCall("upsert", { table: "events", row: normalize(local) });
      toast.success("Event updated");
      onSaved();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!confirm("Delete this event? User progress for it is removed too.")) return;
    try {
      await adminCall("remove", { table: "events", id: row.id });
      toast.success("Event deleted");
      onSaved();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const toggle = async (active: boolean) => {
    setLocal({ ...local, is_active: active });
    try {
      await adminCall("upsert", { table: "events", row: normalize({ ...local, is_active: active }) });
      onSaved();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  return (
    <div className="border rounded-lg p-3 space-y-2">
      <div className="flex items-start gap-3">
        {row.banner_url && <img src={row.banner_url} alt="" className="h-12 w-20 rounded object-cover border" />}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium truncate">{row.title}</span>
            <Badge variant={row.is_active ? "default" : "secondary"}>{row.is_active ? "Visible" : "Hidden"}</Badge>
            <Badge variant="outline" className="capitalize">{row.type.replace(/_/g, " ")}</Badge>
          </div>
          <p className="text-xs text-muted-foreground line-clamp-1">{row.description}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Goal {Number(row.goal_amount)} · Reward ${Number(row.reward_amount).toFixed(2)}
            {row.expires_at ? ` · Ends ${new Date(row.expires_at).toLocaleString()}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Switch checked={local.is_active} onCheckedChange={toggle} />
          <Button size="sm" variant="outline" onClick={() => setOpen((o) => !o)}>{open ? "Close" : "Edit"}</Button>
        </div>
      </div>
      {open && (
        <div className="pt-2 border-t">
          <EventForm value={local} onChange={setLocal} onSubmit={save} onDelete={remove} busy={busy} submitLabel="Save changes" />
        </div>
      )}
    </div>
  );
}

function normalize(row: EventRow) {
  return {
    ...(row.id ? { id: row.id } : {}),
    title: row.title.trim(),
    description: row.description.trim(),
    type: row.type,
    goal_amount: Number(row.goal_amount || 0),
    secondary_goal_amount:
      row.type === "single_deposit_then_volume" ? Number(row.secondary_goal_amount || 0) : null,
    reward_amount: Number(row.reward_amount || 0),
    is_active: !!row.is_active,
    expires_at: row.expires_at,
    banner_url: row.banner_url,
    slug: row.slug || null,
    theme: row.theme === "default" ? null : row.theme,
  };
}

export default function AdminEventsPanel() {
  const [rows, setRows] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<EventRow>(blank);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminCall<{ rows: EventRow[] }>("list", { table: "events" });
      setRows(res.rows ?? []);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const create = async () => {
    if (!draft.title.trim() || !draft.description.trim()) {
      toast.error("Title and description are required");
      return;
    }
    if (Number(draft.reward_amount) <= 0) {
      toast.error("Reward must be greater than 0");
      return;
    }
    setCreating(true);
    try {
      await adminCall("upsert", { table: "events", row: normalize({ ...draft, slug: draft.slug || slugify(draft.title) }) });
      toast.success("Event created");
      setDraft(blank);
      load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Rewards Hub events</CardTitle>
          <Button size="sm" variant="outline" onClick={load}><RefreshCw className="h-4 w-4" /></Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {!loading && rows.length === 0 && <p className="text-sm text-muted-foreground">No events yet.</p>}
          {rows.map((row) => <EventCard key={row.id} row={{ ...blank, ...row, theme: row.theme ?? "default" }} onSaved={load} />)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><Plus className="h-4 w-4" /> New event</CardTitle>
        </CardHeader>
        <CardContent>
          <EventForm value={draft} onChange={setDraft} onSubmit={create} busy={creating} submitLabel="Create event" />
        </CardContent>
      </Card>
    </div>
  );
}
