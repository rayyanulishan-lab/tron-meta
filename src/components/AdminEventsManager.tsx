import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Trash2, Plus, Trophy, Search, ChevronLeft, ChevronRight, Calendar as CalendarIcon, Target, Gift } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface EventRow {
  id: string;
  title: string;
  description: string;
  type: string;
  goal_amount: number;
  reward_amount: number;
  is_active: boolean;
  expires_at: string | null;
}

const empty = {
  title: "",
  description: "",
  type: "trading_milestone",
  goal_amount: 100,
  reward_amount: 5,
  is_active: true,
  expires_at: "",
};

const AdminEventsManager = () => {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [form, setForm] = useState(empty);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const load = async () => {
    const { data } = await supabase.from("events").select("*").order("created_at", { ascending: false });
    setEvents((data as EventRow[]) || []);
  };

  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    if (!form.title || !form.description) {
      toast({ title: "Title & description required", variant: "destructive" });
      return;
    }
    if (Number(form.reward_amount) <= 0) {
      toast({ title: "Reward must be greater than 0", variant: "destructive" });
      return;
    }
    if (form.type !== "first_deposit" && Number(form.goal_amount) <= 0) {
      toast({ title: "Goal amount must be greater than 0", variant: "destructive" });
      return;
    }
    setLoading(true);
    // For first_deposit: goal_amount represents the minimum deposit threshold
    // (0 = any first deposit qualifies). Other types use it as a literal goal.
    const goal = form.type === "first_deposit"
      ? Math.max(0, Number(form.goal_amount) || 0)
      : Number(form.goal_amount);
    const payload: any = {
      title: form.title,
      description: form.description,
      type: form.type,
      goal_amount: goal,
      reward_amount: Number(form.reward_amount),
      is_active: form.is_active,
      expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
    };
    const { error } = await supabase.from("events").insert(payload);
    setLoading(false);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Event created" });
    setForm(empty);
    load();
  };

  const toggleActive = async (ev: EventRow) => {
    await supabase.from("events").update({ is_active: !ev.is_active }).eq("id", ev.id);
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this event? All user progress will be removed.")) return;
    await supabase.from("events").delete().eq("id", id);
    load();
  };

  return (
    <Card className="card-neon mt-8">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-primary" />
          Events / Rewards Hub
        </CardTitle>
        <CardDescription>Create reward missions for users. Toggle off to instantly hide from UI.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Create form */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 rounded-lg border border-border/50 bg-card/30">
          <div className="md:col-span-2">
            <label className="text-xs text-muted-foreground">Title</label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Trade $500 to earn $5" />
          </div>
          <div className="md:col-span-2">
            <label className="text-xs text-muted-foreground">Description</label>
            <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Complete AI trades totaling $500 in volume" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Type</label>
            <Select
              value={form.type}
              onValueChange={(v) => {
                // Apply sensible defaults per type
                setForm((f) => ({
                  ...f,
                  type: v,
                  goal_amount:
                    v === "first_deposit" ? 100 :
                    v === "trading_milestone" ? (f.goal_amount || 500) :
                    (f.goal_amount || 1),
                }));
              }}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="trading_milestone">Trading Milestone</SelectItem>
                <SelectItem value="first_deposit">First Deposit</SelectItem>
                <SelectItem value="referral">Referral</SelectItem>
                <SelectItem value="custom">Custom</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col">
            <label className="text-xs text-muted-foreground mb-1">Expires At (optional)</label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !form.expires_at && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {form.expires_at ? format(new Date(form.expires_at), "PPP") : <span>No expiry</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={form.expires_at ? new Date(form.expires_at) : undefined}
                  onSelect={(d) => {
                    if (!d) { setForm({ ...form, expires_at: "" }); return; }
                    const end = new Date(d);
                    end.setHours(23, 59, 59, 999);
                    setForm({ ...form, expires_at: end.toISOString() });
                  }}
                  disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))}
                  initialFocus
                  className={cn("p-3 pointer-events-auto")}
                />
                {form.expires_at && (
                  <div className="p-2 border-t border-border">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="w-full"
                      onClick={() => setForm({ ...form, expires_at: "" })}
                    >
                      Clear
                    </Button>
                  </div>
                )}
              </PopoverContent>
            </Popover>
          </div>
          {form.type === "first_deposit" ? (
            <div>
              <label className="text-xs text-muted-foreground">Minimum Deposit ($)</label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.goal_amount}
                onChange={(e) => setForm({ ...form, goal_amount: parseFloat(e.target.value || "0") })}
                placeholder="100"
              />
              <p className="text-[10px] text-muted-foreground mt-1">
                User's first approved deposit must be ≥ this amount.
              </p>
            </div>
          ) : (
            <div>
              <label className="text-xs text-muted-foreground">
                {form.type === "trading_milestone"
                  ? "Trade Volume Goal ($)"
                  : form.type === "referral"
                  ? "Referrals Required"
                  : "Goal Amount"}
              </label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.goal_amount}
                onChange={(e) => setForm({ ...form, goal_amount: parseFloat(e.target.value || "0") })}
              />
            </div>
          )}
          <div>
            <label className="text-xs text-muted-foreground">Reward Amount ($)</label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.reward_amount}
              onChange={(e) => setForm({ ...form, reward_amount: parseFloat(e.target.value || "0") })}
            />
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
            <span className="text-sm">Active</span>
          </div>
          <div className="flex justify-end md:col-span-2">
            <Button onClick={create} disabled={loading}>
              <Plus className="h-4 w-4 mr-1" /> Create Event
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col md:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by title or description"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={(v: any) => { setStatusFilter(v); setPage(1); }}>
            <SelectTrigger className="md:w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v); setPage(1); }}>
            <SelectTrigger className="md:w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="trading_milestone">Trading Milestone</SelectItem>
              <SelectItem value="first_deposit">First Deposit</SelectItem>
              <SelectItem value="referral">Referral</SelectItem>
              <SelectItem value="custom">Custom</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* List */}
        {(() => {
          const q = search.trim().toLowerCase();
          const filtered = events.filter((e) => {
            if (statusFilter === "active" && !e.is_active) return false;
            if (statusFilter === "inactive" && e.is_active) return false;
            if (typeFilter !== "all" && e.type !== typeFilter) return false;
            if (q && !(e.title.toLowerCase().includes(q) || e.description.toLowerCase().includes(q))) return false;
            return true;
          });
          const total = filtered.length;
          const totalPages = Math.max(1, Math.ceil(total / pageSize));
          const safePage = Math.min(page, totalPages);
          const start = (safePage - 1) * pageSize;
          const slice = filtered.slice(start, start + pageSize);

          return (
            <>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{total} event{total === 1 ? "" : "s"}</span>
                <span>Page {safePage} of {totalPages}</span>
              </div>

              <div className="space-y-2">
                {slice.length === 0 && (
                  <div className="text-sm text-muted-foreground text-center py-8 border border-dashed border-border/50 rounded-lg">
                    No events match these filters.
                  </div>
                )}
                {slice.map((ev) => {
                  const expired = ev.expires_at && new Date(ev.expires_at).getTime() < Date.now();
                  return (
                    <div
                      key={ev.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg border border-border/50 bg-card/30 hover:bg-card/50 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="font-semibold truncate">{ev.title}</span>
                          <Badge variant={ev.is_active ? "default" : "secondary"} className="text-[10px]">
                            {ev.is_active ? "Active" : "Hidden"}
                          </Badge>
                          {expired && <Badge variant="destructive" className="text-[10px]">Expired</Badge>}
                          <Badge variant="outline" className="text-[10px] capitalize">{ev.type.replace("_", " ")}</Badge>
                        </div>
                        <div className="text-xs text-muted-foreground line-clamp-1 mb-1.5">{ev.description}</div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Target className="h-3 w-3" />
                            {ev.type === "first_deposit"
                              ? (Number(ev.goal_amount) > 0 ? `Min $${Number(ev.goal_amount).toFixed(2)}` : "Any first deposit")
                              : ev.type === "referral"
                              ? `${Number(ev.goal_amount)} referrals`
                              : `$${Number(ev.goal_amount).toFixed(2)}`}
                          </span>
                          <span className="flex items-center gap-1 text-yellow-500"><Gift className="h-3 w-3" /> ${Number(ev.reward_amount).toFixed(2)}</span>
                          {ev.expires_at && (
                            <span className="flex items-center gap-1">
                              <CalendarIcon className="h-3 w-3" />
                              {new Date(ev.expires_at).toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 sm:gap-2 self-end sm:self-center">
                        <div className="flex items-center gap-2">
                          <Switch checked={ev.is_active} onCheckedChange={() => toggleActive(ev)} />
                          <span className="text-xs text-muted-foreground sm:hidden">
                            {ev.is_active ? "On" : "Off"}
                          </span>
                        </div>
                        <Button size="icon" variant="ghost" onClick={() => remove(ev.id)} aria-label="Delete event">
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" /> Prev
                  </Button>
                  <span className="text-xs text-muted-foreground px-2">
                    {safePage} / {totalPages}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </>
          );
        })()}
      </CardContent>
    </Card>
  );
};

export default AdminEventsManager;
