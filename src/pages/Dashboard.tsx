import { fmtCompact } from "@/lib/utils";
import { useCryptoPortfolio as usePortfolioForPnl } from "@/hooks/useCryptoPortfolio";
import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useNavigate } from "react-router-dom";

import { supabase } from "@/integrations/supabase/client";
import BrandLogo from "@/components/BrandLogo";
import ProfileDialog from "@/components/ProfileDialog";
import SecurityDialog from "@/components/SecurityDialog";
import JoinUsSection from "@/components/JoinUsSection";
import SupportSection from "@/components/SupportSection";
import CryptoMarketList from "@/components/CryptoMarketList";
import BottomNavBar from "@/components/BottomNavBar";

import {
  LogOut, Wallet, History, User, Shield, MessageSquare, Bot,
  UserPlus, Headphones, ChevronDown, Search, TrendingUp, Trophy, Sparkles,
} from "lucide-react";
import { useContactInfo } from "@/hooks/useContactInfo";

interface Profile {
  id: string;
  user_id: string;
  balance: number;
  ref_code: string;
  role: string;
  email?: string;
  username?: string;
  avatar_url?: string | null;
}

const formatBalance = (val: number) => {
  if (val >= 1_000_000) return `$${fmtCompact(val)}`;
  if (val >= 1_000) return `$${val.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (val >= 0.01) return `$${val.toFixed(2)}`;
  if (val === 0) return "$0.00";
  return `$${val.toFixed(2)}`;
};

const formatPnl = (val: number) => {
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${val >= 0 ? '+' : '-'}$${fmtCompact(abs)}`;
  if (abs >= 1_000) return `${val >= 0 ? '+' : '-'}$${abs.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  return `${val >= 0 ? '+' : '-'}$${abs.toFixed(2)}`;
};

const Dashboard = () => {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [user, setUser] = useState<any>(null);
  const [session, setSession] = useState<any>(null);
  const [todayProfit, setTodayProfit] = useState(0);
  const [todayBotProfit, setTodayBotProfit] = useState(0);
  const [todayInvestProfit, setTodayInvestProfit] = useState(0);
  const [referredCount, setReferredCount] = useState(0);
  const [inUse, setInUse] = useState(0);
  const [overrides, setOverrides] = useState({ useToday: false, todayValue: 0 });
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [securityDialogOpen, setSecurityDialogOpen] = useState(false);
  const [joinUsOpen, setJoinUsOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();
  const { assets: spotAssets } = usePortfolioForPnl();
  const { contactInfo } = useContactInfo();

  const getProfitWindowDate = () => {
    const now = new Date();
    const pivot = new Date(); pivot.setHours(4, 0, 0, 0);
    const d = new Date(now);
    if (now < pivot) d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  // Returns the pivot timestamp (4 AM local) that opens the current profit window
  const getProfitWindowStart = () => {
    const now = new Date();
    const pivot = new Date(); pivot.setHours(4, 0, 0, 0);
    if (now < pivot) pivot.setDate(pivot.getDate() - 1);
    return pivot;
  };

  const isInCurrentWindow = (iso?: string | null) => {
    if (!iso) return false;
    const t = new Date(iso).getTime();
    return t >= getProfitWindowStart().getTime();
  };

  const handleSignOut = async () => { await supabase.auth.signOut(); navigate('/'); };

  const fetchUserData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { navigate('/auth'); return; }
      setUser(user);

      const windowDate = getProfitWindowDate();
      const windowStartIso = getProfitWindowStart().toISOString();
      const [profileResult, profitResult, botResult, referralResult, overrideResult] = await Promise.all([
        (supabase as any).from('profiles').select('*').eq('user_id', user.id).single(),
        (supabase as any).from('daily_profits').select('amount,source').eq('user_id', user.id).eq('date', windowDate),
        (supabase as any).from('bot_trades').select('profit_amount,resolved_at').eq('user_id', user.id).eq('status', 'completed').gte('resolved_at', windowStartIso),
        supabase.functions.invoke('referral-stats'),
        (supabase as any).from('dashboard_overrides').select('use_today_override,today_profit_override').eq('user_id', user.id).maybeSingle(),
      ]);
      const prof = profileResult.data;
      const [{ data: plans }, { data: openBots }] = await Promise.all([
        (supabase as any).from('investment_plans').select('amount').eq('user_id', user.id).eq('status', 'active'),
        (supabase as any).from('bot_trades').select('amount').eq('user_id', user.id).in('status', ['pending', 'approved', 'active']),
      ]);
      setInUse([...(plans || []), ...(openBots || [])].reduce((s: number, r: any) => s + Number(r.amount || 0), 0));
      if (prof) setProfile(prof); else setProfile({ id: 'temp', user_id: user.id, balance: 0, ref_code: 'TRX000000', role: 'user' });

      const profitData = profitResult.data;
      let investP = 0;
      (profitData || []).forEach((p: any) => {
        const amt = Number(p.amount || 0);
        // Only count non-bot rows here; bot profits come from bot_trades to avoid double counting
        if (p.source !== 'bot') investP += amt;
      });

      const todayBots = botResult.data;
      let botP = 0;
      (todayBots || []).forEach((t: any) => { botP += Number(t.profit_amount || 0); });

      setTodayBotProfit(botP);
      setTodayInvestProfit(investP);
      setTodayProfit(investP + botP);

      if (!referralResult.error && referralResult.data) setReferredCount(referralResult.data.totalReferrals || 0);
      const ovr = overrideResult.data;
      if (ovr) setOverrides({ useToday: !!ovr.use_today_override, todayValue: Number(ovr.today_profit_override || 0) });
    } catch (error) { console.error('Error fetching user data:', error); }
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session); setUser(session?.user ?? null);
      if (session?.user) setTimeout(() => fetchUserData(), 0); else navigate('/auth');
    });
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session); setUser(session?.user ?? null);
      if (session?.user) fetchUserData(); else navigate('/auth');
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase.channel('dashboard-pnl');
    channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'daily_profits', filter: `user_id=eq.${user.id}` }, (payload: any) => {
      const amt = Number(payload.new?.amount || 0);
      if (payload.new?.date === getProfitWindowDate()) {
        // Skip bot rows here — bot profits are tracked via bot_trades to avoid double counting
        if (payload.new?.source === 'bot') return;
        setTodayInvestProfit((p) => p + amt);
        setTodayProfit((p) => p + amt);
      }
    });
    // Admin-manual completed trade inserted directly
    channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bot_trades', filter: `user_id=eq.${user.id}` }, (payload: any) => {
      if (payload.new?.status === 'completed' && isInCurrentWindow(payload.new?.resolved_at)) {
        const p = Number(payload.new.profit_amount || 0);
        setTodayBotProfit((prev) => prev + p);
        setTodayProfit((prev) => prev + p);
      }
    });
    // Pending trade transitioned to completed (auto or admin)
    channel.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'bot_trades', filter: `user_id=eq.${user.id}` }, (payload: any) => {
      if (payload.old?.status !== 'completed' && payload.new?.status === 'completed' && isInCurrentWindow(payload.new?.resolved_at)) {
        const p = Number(payload.new.profit_amount || 0);
        setTodayBotProfit((prev) => prev + p);
        setTodayProfit((prev) => prev + p);
      }
    });
    channel.on('postgres_changes', { event: '*', schema: 'public', table: 'dashboard_overrides', filter: `user_id=eq.${user.id}` }, (payload: any) => {
      const row = payload.new || {};
      setOverrides({ useToday: !!row.use_today_override, todayValue: Number(row.today_profit_override || 0) });
    });
    channel.subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user?.id]);

  const spotValue = spotAssets.reduce((sum, a) => sum + (Number.isFinite(a.value) ? a.value : 0), 0);
  const balance = Number(profile?.balance ?? 0) + inUse + spotValue;
  const spotPnl = spotAssets.reduce((sum, a) => sum + (Number.isFinite(a.pnl) ? a.pnl : 0), 0);
  const displayPnl = overrides.useToday ? overrides.todayValue : todayProfit + spotPnl;

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Top Bar */}
      <header className="sticky top-0 z-50 border-b border-border/70 bg-background/90 backdrop-blur-xl">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <BrandLogo size={24} />
            <span className="text-sm font-bold text-foreground tracking-wide">TRON META</span>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm font-bold text-foreground border-b-2 border-primary pb-0.5">Exchange</span>
            <span className="text-sm text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => navigate('/wallet')}>Wallet</span>
          </div>

          <button
            onClick={() => navigate('/profile')}
            aria-label="Profile"
            className="w-8 h-8 rounded-full bg-muted border border-border flex items-center justify-center hover:border-primary transition-colors overflow-hidden"
          >
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <User className="h-4 w-4 text-muted-foreground" />
            )}
          </button>
        </div>
      </header>

      <div className="px-4 pt-4 space-y-5">
        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search Coin Pairs"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-10 pl-10 pr-4 rounded-lg bg-card/70 border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 transition-colors"
          />
        </div>

        {/* Balance Section */}
        <div>
          <div className="flex items-center gap-1 mb-1">
            <span className="text-sm text-muted-foreground">Est. Total Value (USD)</span>
            <ChevronDown className="h-3 w-3 text-muted-foreground rotate-180" />
          </div>
          <div className="flex items-center justify-between">
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight">
              {formatBalance(balance)}
            </h2>
            <Button
              onClick={() => navigate('/wallet')}
              className="font-bold px-5 py-2 rounded-lg text-sm"
              style={{ backgroundColor: 'hsl(50 100% 50%)', color: '#000' }}
            >
              Add Funds
            </Button>
          </div>

          {/* 24h PNL with breakdown */}
          <div className="mt-2 space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">24h PNL</span>
              <span className={`text-xs font-semibold ${displayPnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {formatPnl(displayPnl)}
                {balance > 0 ? ` (${displayPnl >= 0 ? '+' : ''}${((displayPnl / balance) * 100).toFixed(2)}%)` : ''}
              </span>
            </div>
          </div>
        </div>

        {/* Rewards Hub entry */}
        <button
          onClick={() => navigate('/events')}
          className="w-full flex items-center justify-between rounded-xl px-4 py-3 transition-transform active:scale-[0.99]"
          style={{
            background: 'linear-gradient(135deg, hsl(45 100% 12%) 0%, hsl(35 80% 8%) 100%)',
            border: '1px solid hsl(45 100% 25%)',
          }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: 'hsl(45 100% 50% / 0.15)' }}>
              <Trophy className="h-5 w-5" style={{ color: 'hsl(45 100% 60%)' }} />
            </div>
            <div className="text-left">
              <div className="text-sm font-bold text-white flex items-center gap-1">
                Rewards Hub <Sparkles className="h-3 w-3" style={{ color: 'hsl(45 100% 60%)' }} />
              </div>
              <div className="text-xs text-white/60">Trade & earn bonus rewards</div>
            </div>
          </div>
          <ChevronDown className="h-4 w-4 -rotate-90 text-white/60" />
        </button>

        {/* Market List */}
        <CryptoMarketList searchQuery={searchQuery} />
      </div>

      <ProfileDialog open={profileDialogOpen} onOpenChange={setProfileDialogOpen} user={user} profile={profile} onProfileUpdated={fetchUserData} />
      <SecurityDialog open={securityDialogOpen} onOpenChange={setSecurityDialogOpen} />
      <JoinUsSection isOpen={joinUsOpen} onClose={() => setJoinUsOpen(false)} />
      <SupportSection isOpen={supportOpen} onClose={() => setSupportOpen(false)} />
      <BottomNavBar />
    </div>
  );
};

export default Dashboard;
