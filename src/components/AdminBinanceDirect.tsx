import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface BinanceDirectOption {
  id: string;
  amount: number;
  currency: string;
  link_url: string;
  active: boolean;
  sort_order: number;
}

const AdminBinanceDirect = () => {
  const [options, setOptions] = useState<BinanceDirectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newAmount, setNewAmount] = useState<string>("");
  const [newCurrency, setNewCurrency] = useState<string>("USDT");
  const [newLink, setNewLink] = useState<string>("");
  const [newActive, setNewActive] = useState<boolean>(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  const fetchOptions = async () => {
    try {
      const { data, error } = await supabase
        .from('binance_direct_options')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('amount', { ascending: true });
      if (error) throw error;
      setOptions(data || []);
    } catch (e: any) {
      toast({ title: 'Error', description: e.message || 'Failed to load options', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchOptions(); }, []);

  const saveRow = async (row: BinanceDirectOption) => {
    try {
      setSavingId(row.id);
      const { error } = await supabase
        .from('binance_direct_options')
        .update({
          link_url: row.link_url,
          active: row.active,
          sort_order: row.sort_order,
        })
        .eq('id', row.id);
      if (error) throw error;
      toast({ title: 'Saved', description: `Updated $${row.amount}` });
    } catch (e: any) {
      toast({ title: 'Save failed', description: e.message || 'Unable to update', variant: 'destructive' });
    } finally {
      setSavingId(null);
      fetchOptions();
    }
  };

  const createRow = async () => {
    if (!newAmount) {
      toast({ title: 'Amount required', description: 'Enter an amount', variant: 'destructive' });
      return;
    }
    setCreating(true);
    try {
      const { error } = await supabase
        .from('binance_direct_options')
        .insert({
          amount: Number(newAmount),
          currency: newCurrency,
          link_url: newLink.trim(),
          active: newActive,
          sort_order: (options[options.length - 1]?.sort_order || 0) + 1,
        });
      if (error) throw error;
      setNewAmount("");
      setNewLink("");
      setNewActive(true);
      toast({ title: 'Added', description: 'New option added' });
      fetchOptions();
    } catch (e: any) {
      toast({ title: 'Add failed', description: e.message || 'Unable to add', variant: 'destructive' });
    } finally {
      setCreating(false);
    }
  };

  return (
    <Card className="card-neon">
      <CardHeader>
        <CardTitle>Manage Binance Direct</CardTitle>
        <CardDescription>Create and edit redirect links for preset amounts</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Create new */}
        <div className="grid md:grid-cols-6 gap-3 p-3 border border-border/50 rounded-lg">
          <div className="md:col-span-1">
            <Label>Amount</Label>
            <Input type="number" placeholder="e.g. 75" value={newAmount} onChange={(e) => setNewAmount(e.target.value)} />
          </div>
          <div className="md:col-span-1">
            <Label>Currency</Label>
            <Input value={newCurrency} onChange={(e) => setNewCurrency(e.target.value)} />
          </div>
          <div className="md:col-span-3">
            <Label>Link URL</Label>
            <Input placeholder="https://..." value={newLink} onChange={(e) => setNewLink(e.target.value)} />
          </div>
          <div className="md:col-span-1 flex items-end justify-between">
            <div className="flex items-center gap-2">
              <Switch checked={newActive} onCheckedChange={setNewActive} id="new-active" />
              <Label htmlFor="new-active">Active</Label>
            </div>
            <Button onClick={createRow} disabled={creating} className="ml-auto">
              {creating ? 'Adding...' : 'Add'}
            </Button>
          </div>
        </div>

        {/* List */}
        {loading ? (
          <div className="text-center py-6">Loading...</div>
        ) : options.length === 0 ? (
          <div className="text-center py-6 text-muted-foreground">No options yet</div>
        ) : (
          <div className="space-y-3">
            {options.map((opt) => (
              <div key={opt.id} className="grid md:grid-cols-7 gap-3 items-center p-3 rounded-lg border border-border/50 bg-card/30">
                <div className="md:col-span-1 font-semibold">${opt.amount.toFixed(2)} {opt.currency}</div>
                <div className="md:col-span-3">
                  <Label className="text-xs">Link URL</Label>
                  <Input value={opt.link_url} onChange={(e) => setOptions(prev => prev.map(o => o.id === opt.id ? { ...o, link_url: e.target.value } : o))} />
                </div>
                <div className="md:col-span-1">
                  <Label className="text-xs">Sort</Label>
                  <Input type="number" value={opt.sort_order} onChange={(e) => setOptions(prev => prev.map(o => o.id === opt.id ? { ...o, sort_order: Number(e.target.value) } : o))} />
                </div>
                <div className="md:col-span-1 flex items-center gap-2">
                  <Switch checked={opt.active} onCheckedChange={(v) => setOptions(prev => prev.map(o => o.id === opt.id ? { ...o, active: v } : o))} id={`active-${opt.id}`} />
                  <Label htmlFor={`active-${opt.id}`}>Active</Label>
                </div>
                <div className="md:col-span-1">
                  <Button size="sm" onClick={() => saveRow(opt)} disabled={savingId === opt.id} className="w-full">
                    {savingId === opt.id ? 'Saving...' : 'Save'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default AdminBinanceDirect;
