import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import BottomNavBar from '@/components/BottomNavBar';
import { ArrowLeft, TrendingUp, Clock, RotateCcw, Wallet, DollarSign } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';

interface InvestmentPlan {
  id: string;
  amount: number;
  daily_profit: number;
  status: string;
  start_time: string;
  last_profit_date: string | null;
  tier_name: string;
  total_earned: number;
}

const PLANS = [
  { amount: 50, daily: 0.75, tier: "Starter" },
  { amount: 100, daily: 1.5, tier: "Basic" },
  { amount: 300, daily: 4.5, tier: "Standard" },
  { amount: 500, daily: 7.5, tier: "Premium" },
  { amount: 1000, daily: 15, tier: "Elite" },
  { amount: 2500, daily: 37.5, tier: "VIP" },
  { amount: 5000, daily: 75, tier: "Platinum" },
  { amount: 10000, daily: 150, tier: "Diamond" },
];

const ActiveInvestmentPage = () => {
  const navigate = useNavigate();
  const [balance, setBalance] = useState(0);
  const [investments, setInvestments] = useState<InvestmentPlan[]>([]);
  const [loading, setLoading] = useState(false);
  const [countdowns, setCountdowns] = useState<Record<string, string>>({});
  const [claimable, setClaimable] = useState<Set<string>>(new Set());

  const fetchData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { navigate('/auth'); return; }
    const { data: p } = await (supabase as any).from('profiles').select('balance').eq('user_id', user.id).single();
    if (p) setBalance(p.balance || 0);
    const { data: inv } = await supabase
      .from('investment_plans')
      .select('*')
      .eq('user_id', user.id)
      .in('status', ['active', 'cancelled'])
      .order('created_at', { ascending: false });
    setInvestments(
      (inv || []).map(item => ({
        ...item,
        tier_name: item.tier_name ?? 'Plan',
        total_earned: Number(item.total_earned ?? 0),
      }))
    );
  };

  useEffect(() => { fetchData(); }, []);

  useEffect(() => {
    const sub = supabase
      .channel('inv_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'investment_plans' }, () => fetchData())
      .subscribe();
    return () => { sub.unsubscribe(); };
  }, []);

  useEffect(() => {
    const update = () => {
      const cd: Record<string, string> = {};
      const cl = new Set<string>();
      investments.forEach(inv => {
        if (inv.status === 'cancelled') { cd[inv.id] = 'Paused'; return; }
        const base = inv.last_profit_date ? new Date(inv.last_profit_date) : new Date(inv.start_time);
        const next = new Date(base.getTime() + 24 * 60 * 60 * 1000);
        const now = new Date();
        if (now >= next) { cl.add(inv.id); cd[inv.id] = 'Ready!'; }
        else {
          const t = next.getTime() - now.getTime();
          const h = Math.floor(t / 3600000);
          const m = Math.floor((t % 3600000) / 60000);
          const s = Math.floor((t % 60000) / 1000);
          cd[inv.id] = `${h.toString().padStart(2,'0')}:${m.toString().padStart(2,'0')}:${s.toString().padStart(2,'0')}`;
        }
      });
      setCountdowns(cd);
      setClaimable(cl);
    };
    update();
    const i = setInterval(update, 1000);
    return () => clearInterval(i);
  }, [investments]);

  const claimProfit = async (id: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('claim-investment-profit', { body: { investmentId: id } });
      if (error) throw error;
      toast({ title: "Profit Claimed!", description: `$${data.profitAmount} added to balance` });
      fetchData();
    } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); }
    finally { setLoading(false); }
  };

  const reactivate = async (id: string) => {
    setLoading(true);
    try {
      const { error } = await supabase.functions.invoke('reactivate-investment', { body: { investmentId: id } });
      if (error) throw error;
      toast({ title: "Reactivated", description: "Investment is active again" });
      fetchData();
    } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); }
    finally { setLoading(false); }
  };

  const withdraw = async (id: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('withdraw-investment', { body: { investmentId: id } });
      if (error) throw error;
      setInvestments(prev => prev.filter(i => i.id !== id));
      toast({ title: "Withdrawn", description: `$${data?.withdrawnAmount ?? 0} added to balance` });
      fetchData();
    } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); }
    finally { setLoading(false); }
  };

  const createInvestment = async (amount: number, tier: string) => {
    setLoading(true);
    try {
      const { error } = await supabase.functions.invoke('start-investment-plan', { body: { amount, tier_name: tier } });
      if (error) throw error;
      toast({ title: "Investment Started", description: `$${amount} ${tier} plan is now active` });
      fetchData();
    } catch (e: any) { toast({ title: "Failed", description: e.message || "Insufficient balance", variant: "destructive" }); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-[#0b0b0f] pb-20">
      <header className="sticky top-0 z-50 bg-[#0b0b0f]/95 backdrop-blur-md">
        <div className="flex items-center gap-3 px-4 py-3">
          <button onClick={() => navigate('/dashboard')} className="text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <TrendingUp className="h-5 w-5 text-[hsl(var(--primary))]" />
          <h1 className="text-lg font-bold text-foreground">Active Investment</h1>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-0">
        <Tabs defaultValue="plans" className="w-full">
          <TabsList className="w-full bg-[#12121a] rounded-none border-b border-[#1e1e2e] h-10">
            <TabsTrigger value="plans" className="flex-1 text-xs data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:border-b-2 data-[state=active]:border-[hsl(var(--primary))] rounded-none">
              Investment Plans
            </TabsTrigger>
            <TabsTrigger value="active" className="flex-1 text-xs data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:border-b-2 data-[state=active]:border-[hsl(var(--primary))] rounded-none">
              My Investments ({investments.length})
            </TabsTrigger>
          </TabsList>

          {/* Plans Tab */}
          <TabsContent value="plans" className="mt-0">
            <div className="px-4 py-4 space-y-3">
              {/* Balance bar */}
              <div className="flex items-center justify-between bg-[#1a1a2e] rounded-lg px-4 py-3 border border-[#2a2a3e]">
                <span className="text-xs text-muted-foreground">Available Balance</span>
                <span className="text-sm font-bold text-foreground">${balance.toFixed(2)} USDT</span>
              </div>

              {PLANS.map((plan, i) => (
                <div key={i} className="bg-[#12121a] border border-[#1e1e2e] rounded-xl p-4 flex items-center justify-between hover:border-[#2a2a3e] transition-colors">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-base font-bold text-foreground">${plan.amount}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#1a1a2e] text-muted-foreground border border-[#2a2a3e]">{plan.tier}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-green-400 font-medium">${plan.daily}/day</span>
                      <span className="text-[10px] text-muted-foreground">1.5% ROI</span>
                    </div>
                  </div>
                  <button
                    onClick={() => createInvestment(plan.amount, plan.tier)}
                    disabled={loading || balance < plan.amount}
                    className={`px-5 py-2 rounded-lg text-xs font-bold transition-all ${
                      balance >= plan.amount
                        ? 'bg-green-500 hover:bg-green-600 text-white'
                        : 'bg-[#1a1a2e] text-muted-foreground border border-[#2a2a3e] cursor-not-allowed'
                    }`}
                  >
                    {balance >= plan.amount ? 'Invest' : 'Low Balance'}
                  </button>
                </div>
              ))}
            </div>
          </TabsContent>

          {/* Active Investments Tab */}
          <TabsContent value="active" className="mt-0">
            <div className="px-4 py-4 space-y-3">
              {investments.length === 0 ? (
                <div className="text-center py-16">
                  <TrendingUp className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">No active investments</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Start an investment plan to see it here</p>
                </div>
              ) : (
                investments.map(inv => (
                  <div key={inv.id} className="bg-[#12121a] border border-[#1e1e2e] rounded-xl p-4 space-y-3">
                    {/* Header */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <DollarSign className="h-4 w-4 text-green-400" />
                        <span className="text-sm font-bold text-foreground">{inv.tier_name}</span>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                        inv.status === 'active' ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'
                      }`}>
                        {inv.status === 'active' ? 'Active' : 'Paused'}
                      </span>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="bg-[#1a1a2e] rounded-lg p-2 text-center">
                        <div className="text-[10px] text-muted-foreground mb-0.5">Invested</div>
                        <div className="text-sm font-bold text-foreground">${inv.amount}</div>
                      </div>
                      <div className="bg-[#1a1a2e] rounded-lg p-2 text-center">
                        <div className="text-[10px] text-muted-foreground mb-0.5">Daily</div>
                        <div className="text-sm font-bold text-green-400">${inv.daily_profit.toFixed(2)}</div>
                      </div>
                      <div className="bg-[#1a1a2e] rounded-lg p-2 text-center">
                        <div className="text-[10px] text-muted-foreground mb-0.5">Earned</div>
                        <div className="text-sm font-bold text-foreground">${inv.total_earned.toFixed(2)}</div>
                      </div>
                    </div>

                    {/* Countdown */}
                    <div className="flex items-center justify-between bg-[#1a1a2e] rounded-lg px-3 py-2 border border-[#2a2a3e]">
                      <div className="flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">Next Claim</span>
                      </div>
                      <span className={`text-xs font-mono font-bold ${claimable.has(inv.id) ? 'text-green-400' : 'text-foreground'}`}>
                        {countdowns[inv.id] || '...'}
                      </span>
                    </div>

                    {/* Actions */}
                    {claimable.has(inv.id) ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => claimProfit(inv.id)}
                          disabled={loading}
                          className="py-2.5 rounded-lg text-xs font-bold bg-green-500 hover:bg-green-600 text-white transition-colors"
                        >
                          Claim ${inv.daily_profit.toFixed(2)}
                        </button>
                        <button
                          onClick={() => reactivate(inv.id)}
                          disabled={loading}
                          className="py-2.5 rounded-lg text-xs font-bold bg-[#1a1a2e] border border-[#2a2a3e] text-foreground hover:bg-[#2a2a3e] transition-colors flex items-center justify-center gap-1"
                        >
                          <RotateCcw className="h-3 w-3" /> Re-Activate
                        </button>
                      </div>
                    ) : inv.status === 'cancelled' ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => reactivate(inv.id)}
                          disabled={loading}
                          className="py-2.5 rounded-lg text-xs font-bold bg-[#1a1a2e] border border-[#2a2a3e] text-foreground hover:bg-[#2a2a3e] transition-colors flex items-center justify-center gap-1"
                        >
                          <RotateCcw className="h-3 w-3" /> Re-Activate
                        </button>
                        <button
                          onClick={() => withdraw(inv.id)}
                          disabled={loading}
                          className="py-2.5 rounded-lg text-xs font-bold bg-red-500/20 border border-red-500/30 text-red-400 hover:bg-red-500/30 transition-colors flex items-center justify-center gap-1"
                        >
                          <Wallet className="h-3 w-3" /> Withdraw
                        </button>
                      </div>
                    ) : (
                      <div className="text-center text-[11px] text-muted-foreground py-1 italic">
                        Generating profit...
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <BottomNavBar />
    </div>
  );
};

export default ActiveInvestmentPage;
