import { fmtCompact } from "@/lib/utils";
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, ArrowDownLeft, ArrowUpRight, ChevronRight, Wallet as WalletIcon, CandlestickChart } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import DepositForm from "@/components/DepositForm";
import WithdrawForm from "@/components/WithdrawForm";
import BrandLogo from "@/components/BrandLogo";
import BinanceDirect from "@/components/BinanceDirect";
import BottomNavBar from "@/components/BottomNavBar";
import KycGate from "@/components/KycGate";
import { useCryptoPortfolio } from "@/hooks/useCryptoPortfolio";
import { Button } from "@/components/ui/button";
import AssetLogo from "@/components/market/AssetLogo";
import type { AssetCategory } from "@/lib/assets";

type AssetTab = "all" | AssetCategory;

const CATEGORY_LABEL: Record<AssetTab, string> = {
  all: "All",
  crypto: "Crypto",
  forex: "Forex",
  stocks: "Stocks",
  commodities: "Metals",
};

const Wallet = () => {
  const navigate = useNavigate();
  const { assets: cryptoAssets, totalValue: cryptoValue, totalPnl: cryptoPnl, totalPnlPercent: cryptoPnlPercent } = useCryptoPortfolio();
  const [assetTab, setAssetTab] = useState<AssetTab>("all");
  const assetTabs = ["all", ...(["crypto", "forex", "stocks", "commodities"] as AssetCategory[]).filter(
    (c) => cryptoAssets.some((a) => a.category === c),
  )] as AssetTab[];
  const visibleAssets = assetTab === "all" ? cryptoAssets : cryptoAssets.filter((a) => a.category === assetTab);
  // P&L of bought spot assets only (crypto / forex / stocks / metals) for the selected tab.
  const visiblePnl = visibleAssets.reduce((s, a) => s + a.pnl, 0);
  const visibleCost = visibleAssets.reduce((s, a) => s + a.total_spent_usdt, 0);
  const visiblePnlPercent = visibleCost > 0 ? (visiblePnl / visibleCost) * 100 : 0;
  const [currentView, setCurrentView] = useState<'main' | 'deposit_onchain' | 'deposit_binance' | 'withdraw'>('main');
  const [userBalance, setUserBalance] = useState(0);
  const [inUseBalance, setInUseBalance] = useState(0);
  const [balanceVisible, setBalanceVisible] = useState(true);
  const [showDepositSheet, setShowDepositSheet] = useState(false);
  const [todayEarned, setTodayEarned] = useState(0);
  const [override, setOverride] = useState<number | null>(null);
  const [recentTx, setRecentTx] = useState<{ id: string; amount: number; status: string; created_at: string; kind: 'deposit' | 'withdraw' }[]>([]);

  useEffect(() => { fetchUserData(); }, []);

  useEffect(() => {
    const setup = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const channel = supabase
        .channel('wallet-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `user_id=eq.${user.id}` }, () => fetchUserData())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'investment_plans', filter: `user_id=eq.${user.id}` }, () => fetchUserData())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'bot_trades', filter: `user_id=eq.${user.id}` }, () => fetchUserData())
        .subscribe();
      return () => { supabase.removeChannel(channel); };
    };
    setup();
  }, []);

  const fetchUserData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: profile } = await supabase.from('profiles').select('balance').eq('user_id', user.id).single();
      if (profile) { setUserBalance(profile.balance || 0); }

      const now = new Date();
      const pivot = new Date(); pivot.setHours(4, 0, 0, 0);
      if (now < pivot) pivot.setDate(pivot.getDate() - 1);
      const windowDate = `${pivot.getFullYear()}-${String(pivot.getMonth() + 1).padStart(2, '0')}-${String(pivot.getDate()).padStart(2, '0')}`;

      const [{ data: activePlans }, { data: activeTrades }, { data: profits }, { data: bots }, { data: ovr }, { data: deps }, { data: wds }] = await Promise.all([
        supabase.from('investment_plans').select('amount').eq('user_id', user.id).eq('status', 'active'),
        (supabase as any).from('bot_trades').select('amount').eq('user_id', user.id).in('status', ['pending', 'approved', 'active']),
        (supabase as any).from('daily_profits').select('amount,source').eq('user_id', user.id).eq('date', windowDate),
        (supabase as any).from('bot_trades').select('profit_amount').eq('user_id', user.id).eq('status', 'completed').gte('resolved_at', pivot.toISOString()),
        (supabase as any).from('dashboard_overrides').select('use_today_override,today_profit_override').eq('user_id', user.id).maybeSingle(),
        (supabase as any).from('deposits').select('id,amount,status,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(5),
        (supabase as any).from('withdrawals').select('id,amount,status,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(5),
      ]);
      const investmentSum = (activePlans || []).reduce((s: number, p: any) => s + Number(p.amount || 0), 0);
      const tradeSum = (activeTrades || []).reduce((s: number, t: any) => s + Number(t.amount || 0), 0);
      setInUseBalance(investmentSum + tradeSum);

      const investP = (profits || []).filter((p: any) => p.source !== 'bot').reduce((s: number, p: any) => s + Number(p.amount || 0), 0);
      const botP = (bots || []).reduce((s: number, t: any) => s + Number(t.profit_amount || 0), 0);
      setTodayEarned(investP + botP);
      setOverride(ovr?.use_today_override ? Number(ovr.today_profit_override || 0) : null);

      const tx = [
        ...(deps || []).map((d: any) => ({ ...d, kind: 'deposit' as const })),
        ...(wds || []).map((w: any) => ({ ...w, kind: 'withdraw' as const })),
      ].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).slice(0, 5);
      setRecentTx(tx);
    } catch (e) { console.error(e); }
  };

  const totalAssets = userBalance + inUseBalance + cryptoValue;
  const todayPnl = override ?? (todayEarned + cryptoPnl);
  const pnlBase = totalAssets - todayPnl;
  const todayPnlPct = pnlBase > 0 ? (todayPnl / pnlBase) * 100 : 0;
  const pnlUp = todayPnl >= 0;
  const hidden = '****';

  if (currentView === 'deposit_onchain') {
    return (
      <div className="min-h-screen bg-[#0b0b0f] p-4">
        <div className="max-w-lg mx-auto">
          <button onClick={() => setCurrentView('main')} className="flex items-center gap-2 text-muted-foreground mb-6 hover:text-white transition-colors">
            <ArrowLeft className="w-5 h-5" /> Back
          </button>
          <DepositForm />
        </div>
      </div>
    );
  }
  if (currentView === 'deposit_binance') {
    return (
      <div className="h-screen overflow-hidden" style={{ background: '#0F0F0F' }}>
        <BinanceDirect onBack={() => setCurrentView('main')} />
      </div>
    );
  }
  if (currentView === 'withdraw') {
    return (
      <div className="min-h-screen bg-[#0b0b0f] p-4">
        <div className="max-w-lg mx-auto">
          <button onClick={() => setCurrentView('main')} className="flex items-center gap-2 text-muted-foreground mb-6 hover:text-white transition-colors">
            <ArrowLeft className="w-5 h-5" /> Back
          </button>
          <KycGate feature="withdrawals">
            <WithdrawForm userBalance={userBalance} onWithdrawSubmitted={() => { setCurrentView('main'); fetchUserData(); }} />
          </KycGate>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-background pb-24 text-foreground">
      {/* Header */}
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 pb-2 pt-4 sm:px-6">
        <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')} className="text-muted-foreground" aria-label="Back to home">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <BrandLogo size={22} />
        <span className="text-lg font-semibold">Wallet</span>
      </div>

      {/* Total Assets */}
      <main className="mx-auto max-w-5xl px-5 pb-2 pt-4 sm:px-6">
        <section className="rounded-lg border border-border/60 bg-card/60 p-5 sm:p-7">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-sm text-[#8a8a8e]">Total Assets</span>
          <Button variant="ghost" size="icon" onClick={() => setBalanceVisible(!balanceVisible)} className="h-7 w-7 text-muted-foreground" aria-label={balanceVisible ? "Hide balances" : "Show balances"}>
            {balanceVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </Button>
        </div>
        <div className="flex items-baseline gap-2 mb-1">
          <span className="text-[36px] font-bold leading-tight">{balanceVisible ? fmtCompact(totalAssets) : hidden}</span>
          <span className="text-[#8a8a8e] text-base">USD</span>
        </div>
        <div className="flex items-center gap-1 mb-3">
          <span className="text-sm text-[#8a8a8e]">Today's P&L</span>
          <span className={`text-sm tabular-nums ${pnlUp ? 'text-[#2ebd85]' : 'text-[#f6465d]'}`}>
            {balanceVisible ? `${pnlUp ? '+' : ''}${fmtCompact(todayPnl)} USD (${pnlUp ? '+' : ''}${todayPnlPct.toFixed(2)}%)` : hidden}
          </span>
        </div>

        <div className="mb-5">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wide text-[#8a8a8e]">Recent transactions</span>
            {recentTx.length > 0 && (
              <button onClick={() => navigate('/wallet/history')} className="text-[11px] font-medium text-primary hover:underline">
                View more
              </button>
            )}
          </div>
          {recentTx.length === 0 ? (
            <div className="text-xs text-muted-foreground">No deposits or withdrawals yet</div>
          ) : (
            <div className="divide-y divide-border/40">
              {recentTx.slice(0, 1).map((t) => {
                const dep = t.kind === 'deposit';
                return (
                  <div key={t.kind + t.id} className="flex items-center gap-2 py-1.5 text-xs">
                    {dep ? <ArrowDownLeft className="h-3.5 w-3.5 text-[#2ebd85]" /> : <ArrowUpRight className="h-3.5 w-3.5 text-[#f6465d]" />}
                    <span className="font-medium">{dep ? 'Deposit' : 'Withdrawal'}</span>
                    <span className="text-[10px] capitalize text-[#8a8a8e]">{t.status}</span>
                    <span className="ml-auto text-[10px] text-[#8a8a8e]">{new Date(t.created_at).toLocaleDateString()}</span>
                    <span className={`w-20 text-right font-semibold tabular-nums ${dep ? 'text-[#2ebd85]' : 'text-[#f6465d]'}`}>
                      {balanceVisible ? `${dep ? '+' : '-'}${fmtCompact(Number(t.amount))}` : hidden}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="mb-8 grid grid-cols-3 gap-3 border-y border-border/60 py-4">
          <div>
            <span className="text-xs text-[#8a8a8e] block mb-0.5">Available balance</span>
            <span className="text-base font-semibold">{balanceVisible ? fmtCompact(userBalance) : hidden} <span className="text-[#8a8a8e] text-xs font-normal">USD</span></span>
          </div>
          <div>
            <span className="text-xs text-[#8a8a8e] block mb-0.5">In Use</span>
            <span className="text-base font-semibold">{balanceVisible ? fmtCompact(inUseBalance) : hidden} <span className="text-[#8a8a8e] text-xs font-normal">USD</span></span>
          </div>
          <div>
            <span className="text-xs text-[#8a8a8e] block mb-0.5">Coins</span>
            <span className="text-base font-semibold">{balanceVisible ? fmtCompact(cryptoValue) : hidden} <span className="text-[#8a8a8e] text-xs font-normal">USD</span></span>
          </div>
        </div>

        {/* Action Buttons - Premium Square Style */}
        <div className="mb-2 flex justify-center gap-4">
          <Button
            variant="outline"
            onClick={() => setShowDepositSheet(true)}
            className="h-12 min-w-36 border-primary/40 bg-primary/10 font-semibold text-primary hover:bg-primary/15 hover:text-primary"
          >
            <ArrowDownLeft className="h-5 w-5" />Add Funds
          </Button>
          <Button
            variant="outline"
            onClick={() => userBalance >= 10 ? setCurrentView('withdraw') : toast({ title: 'Insufficient balance', description: 'Minimum $10 required.', variant: 'destructive' })}
            className="h-12 min-w-36 border-border bg-muted/30 font-semibold text-foreground hover:bg-muted"
          >
            <ArrowUpRight className="h-5 w-5" />Withdraw
          </Button>
        </div>
        </section>

      {/* Crypto Assets */}
      <section className="mt-4 rounded-lg border border-border/60 bg-card/60 p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-semibold">My Assets</span>
          <Button variant="ghost" size="sm" onClick={() => navigate('/spot')} className="h-8 text-xs text-primary hover:text-primary"><CandlestickChart className="w-3.5 h-3.5" /> Spot</Button>
        </div>
        {cryptoAssets.length === 0 ? (
          <Button variant="outline" onClick={() => navigate('/spot')} className="h-16 w-full border-dashed text-xs text-muted-foreground">
            No assets yet — make your first trade
          </Button>
        ) : (
          <>
            <div className="flex items-baseline gap-2 mb-3">
              <span className="text-xs text-[#8a8a8e]">Total P&L</span>
              <span className={`text-xs font-semibold tabular-nums ${visiblePnl >= 0 ? 'text-[#2ebd85]' : 'text-[#f6465d]'}`}>
                {balanceVisible ? `${visiblePnl >= 0 ? '+' : ''}${fmtCompact(visiblePnl)} USD (${visiblePnlPercent.toFixed(2)}%)` : hidden}
              </span>
            </div>

            <div className="no-scrollbar mb-3 flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {assetTabs.map((tab) => (
                <button
                  key={tab}
                  onClick={() => setAssetTab(tab)}
                  className={`whitespace-nowrap rounded-sm px-3 py-1.5 text-xs font-medium transition-colors ${assetTab === tab ? 'bg-foreground text-background' : 'bg-muted/40 text-muted-foreground hover:text-foreground'}`}
                >
                  {CATEGORY_LABEL[tab]}
                </button>
              ))}
            </div>

            <div className="space-y-1">
              {visibleAssets.length === 0 ? (
                <div className="py-6 text-center text-xs text-muted-foreground">Nothing held in this category yet</div>
              ) : visibleAssets.map(a => (
                <button
                  key={a.id}
                  onClick={() => navigate(`/spot?coin=${a.coin_id}&side=SELL`)}
                  className="w-full flex items-center gap-3 rounded-md px-2 py-3 text-left transition-colors hover:bg-muted/50"
                >
                  <AssetLogo symbol={a.coin_symbol} image={a.image ?? undefined} size={36} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold">{a.coin_symbol}</div>
                    <div className="text-[11px] text-[#8a8a8e] tabular-nums">
                      {balanceVisible ? `${a.quantity.toLocaleString('en-US', { maximumFractionDigits: 8 })} · avg $${a.avgPrice.toFixed(a.avgPrice < 1 ? 6 : 2)}` : hidden}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold tabular-nums">{balanceVisible ? `$${fmtCompact(a.value)}` : hidden}</div>
                    <div className={`text-[11px] tabular-nums ${a.pnl >= 0 ? 'text-[#2ebd85]' : 'text-[#f6465d]'}`}>
                      {balanceVisible ? `${a.pnl >= 0 ? '+' : ''}${a.pnl.toFixed(2)} (${a.pnlPercent.toFixed(2)}%)` : hidden}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </section>
      </main>

      {/* Deposit Bottom Sheet */}
      {showDepositSheet && (
        <>
          <div className="fixed inset-0 bg-black/60 z-40" onClick={() => setShowDepositSheet(false)} />
          <div className="sheet-drop fixed top-0 left-0 right-0 z-50 bg-[#1a1a1e] rounded-b-2xl max-w-lg mx-auto pt-[env(safe-area-inset-top)]">
            <div className="flex justify-center pt-3 pb-2">
              <div className="w-10 h-1 rounded-full bg-[#3a3a3e]" />
            </div>
            <div className="px-5 pb-6 max-h-[80dvh] overflow-y-auto overscroll-contain">

              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold">Select Payment Method</h3>
                <div className="flex items-center gap-1.5 bg-[#2a2a2e] px-3 py-1.5 rounded-full">
                  <div className="w-5 h-5 rounded-full bg-[#2ebd85] flex items-center justify-center text-[10px] font-bold text-white">$</div>
                  <span className="text-sm font-medium">USD</span>
                </div>
              </div>

              {/* On Chain Deposit */}
              <button
                onClick={() => { setShowDepositSheet(false); setCurrentView('deposit_onchain'); }}
                className="w-full flex items-center gap-4 py-4 hover:bg-[#2a2a2e] rounded-xl px-3 transition-colors"
              >
                <div className="w-10 h-10 rounded-full bg-[#2a2a2e] flex items-center justify-center">
                  <WalletIcon className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1 text-left">
                  <div className="text-sm font-semibold">On Chain Deposit</div>
                  <div className="text-xs text-[#8a8a8e]">Transfer crypto from your on-chain wallet or another exchange.</div>
                  <div className="text-[11px] text-[#c89028] mt-0.5 font-medium">Minimum Deposit: $1</div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8a8a8e]" />
              </button>

              {/* Binance Direct */}
              <button
                onClick={() => { setShowDepositSheet(false); setCurrentView('deposit_binance'); }}
                className="w-full flex items-center gap-4 py-4 hover:bg-[#2a2a2e] rounded-xl px-3 transition-colors"
              >
                <div className="w-10 h-10 rounded-full bg-[#2a2a2e] flex items-center justify-center">
                  <img src="/lovable-uploads/f69604ab-8d17-4503-978f-81fd62e4e8a1.png" alt="Binance" className="w-5 h-5" />
                </div>
                <div className="flex-1 text-left">
                  <div className="text-sm font-semibold">Binance Direct</div>
                  <div className="text-xs text-[#8a8a8e]">More Choices, Better Prices</div>
                  <div className="text-[11px] text-[#c89028] mt-0.5 font-medium">Minimum Deposit: $10</div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8a8a8e]" />
              </button>
            </div>
          </div>
        </>
      )}
      <BottomNavBar />
    </div>
  );
};

export default Wallet;
