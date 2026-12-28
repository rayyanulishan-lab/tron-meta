import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Clock, TrendingUp, DollarSign, RotateCcw, Wallet } from "lucide-react";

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

interface InvestmentPlansProps {
  userBalance: number;
  onInvestmentUpdate: () => void;
}

const InvestmentPlans: React.FC<InvestmentPlansProps> = ({ userBalance, onInvestmentUpdate }) => {
  const [activeInvestments, setActiveInvestments] = useState<InvestmentPlan[]>([]);
  const [loading, setLoading] = useState(false);
  const [countdowns, setCountdowns] = useState<{ [key: string]: string }>({});
  const [claimableInvestments, setClaimableInvestments] = useState<Set<string>>(new Set());
  const [hiddenInvestmentIds, setHiddenInvestmentIds] = useState<Set<string>>(new Set());

  const fetchInvestments = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('investment_plans')
        .select('*')
        .eq('user_id', user.id)
        .in('status', ['active', 'cancelled'])
        .order('created_at', { ascending: false });

      if (error) throw error;
      setActiveInvestments(
        (data || []).map(inv => ({
          ...inv,
          tier_name: inv.tier_name ?? 'Plan',
          total_earned: Number(inv.total_earned ?? 0),
        }))
      );
    } catch (error) {
      console.error('Error fetching investments:', error);
    }
  };

  useEffect(() => {
    fetchInvestments();

    // Real-time subscription
    const subscription = supabase
      .channel('investment_plans_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'investment_plans' },
        () => {
          fetchInvestments();
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Update countdowns and check claimability
  useEffect(() => {
    const updateCountdowns = () => {
      const newCountdowns: { [key: string]: string } = {};
      const newClaimable = new Set<string>();
      
      activeInvestments.forEach(investment => {
        if (investment.status === 'cancelled') {
          newCountdowns[investment.id] = 'Paused – choose an action';
          return;
        }

        const startTime = new Date(investment.start_time);
        const nextClaimTime = new Date(startTime.getTime() + 24 * 60 * 60 * 1000); // 24 hours after start
        const now = new Date();
        
        // If last_profit_date exists, use that + 24h for next claim
        if (investment.last_profit_date) {
          const lastProfitTime = new Date(investment.last_profit_date);
          const nextClaimAfterProfit = new Date(lastProfitTime.getTime() + 24 * 60 * 60 * 1000);
          
          if (now >= nextClaimAfterProfit) {
            newClaimable.add(investment.id);
            newCountdowns[investment.id] = "Ready to claim!";
          } else {
            const timeLeft = nextClaimAfterProfit.getTime() - now.getTime();
            const hours = Math.floor(timeLeft / (1000 * 60 * 60));
            const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);
            newCountdowns[investment.id] = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
          }
        } else {
          // First claim - check if 24h has passed since investment start
          if (now >= nextClaimTime) {
            newClaimable.add(investment.id);
            newCountdowns[investment.id] = "Ready to claim!";
          } else {
            const timeLeft = nextClaimTime.getTime() - now.getTime();
            const hours = Math.floor(timeLeft / (1000 * 60 * 60));
            const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);
            newCountdowns[investment.id] = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
          }
        }
      });
      
      setCountdowns(newCountdowns);
      setClaimableInvestments(newClaimable);
    };

    updateCountdowns();
    const interval = setInterval(updateCountdowns, 1000);

    return () => clearInterval(interval);
  }, [activeInvestments]);

  const claimProfit = async (investmentId: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('claim-investment-profit', {
        body: { investmentId }
      });
      
      if (error) throw error;
      
      toast({
        title: "Profit Claimed!",
        description: `$${data.profitAmount} has been added to your balance`,
        variant: "default"
      });
      
      fetchInvestments();
      onInvestmentUpdate();
    } catch (error: any) {
      toast({
        title: "Claim Failed",
        description: error.message || "Unable to claim profit",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const reActivateInvestment = async (investmentId: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('reactivate-investment', {
        body: { investmentId }
      });
      
      if (error) throw error;
      
      toast({
        title: "Investment Reactivated",
        description: "Your investment is now active for another 24 hours",
        variant: "default"
      });
      
      fetchInvestments();
      onInvestmentUpdate();
    } catch (error: any) {
      toast({
        title: "Reactivation Failed",
        description: error.message || "Unable to reactivate investment",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const withdrawInvestment = async (investmentId: string) => {
    if (!investmentId) {
      toast({ title: "Withdrawal Failed", description: "Invalid investment id", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('withdraw-investment', {
        body: { investmentId }
      });
      if (error) throw error;

      // Remove the card immediately on success
      setActiveInvestments((prev) => prev.filter((inv) => inv.id !== investmentId));

      toast({
        title: "Investment Withdrawn",
        description: `$${data?.withdrawnAmount ?? 0} has been added to your balance`,
        variant: "default"
      });

      // Keep other parts of the dashboard in sync
      onInvestmentUpdate();
    } catch (error: any) {
      toast({
        title: "Withdrawal Failed",
        description: error?.message || "Unable to withdraw investment",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const createInvestment = async (amount: number, tierName: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('start-investment-plan', {
        body: { amount, tier_name: tierName }
      });
      
      if (error) throw error;
      
      toast({
        title: "Investment Started",
        description: `Your $${amount} investment plan is now active`,
        variant: "default"
      });
      
      fetchInvestments();
      onInvestmentUpdate();
    } catch (error: any) {
      toast({
        title: "Investment Failed",
        description: error.message || "Please ensure you have sufficient balance",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const investmentPlans = [
    { amount: 50, daily: 0.75, tier: "Starter" },
    { amount: 100, daily: 1.5, tier: "Basic" },
    { amount: 300, daily: 4.5, tier: "Standard" },
    { amount: 500, daily: 7.5, tier: "Premium" },
    { amount: 1000, daily: 15, tier: "Elite" },
    { amount: 2500, daily: 37.5, tier: "VIP" },
    { amount: 5000, daily: 75, tier: "Platinum" },
    { amount: 10000, daily: 150, tier: "Diamond" }
  ];

  return (
    <div className="space-y-6">
      {/* Active Investments */}
      {activeInvestments.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-red-white">Active Investments</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {activeInvestments.filter(inv => !hiddenInvestmentIds.has(inv.id)).map((investment) => (
              <div key={investment.id} className="card-golden">
                <div className="space-y-4">
                  {/* Header */}
                  <div className="flex items-center justify-between">
                    <h3 className="text-red-white text-lg font-bold truncate">{investment.tier_name}</h3>
                    <div className={investment.status === 'active' ? 'badge-golden-active' : 'badge-golden-paused'}>
                      {investment.status === 'active' ? 'Active' : 'Paused'}
                    </div>
                  </div>
                  
                  <p className="text-premium-gray text-sm">Daily profit generation</p>

                  {/* Investment & Daily Profit */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center">
                      <div className="text-premium-gray text-sm mb-1">Investment</div>
                      <div className="balance-golden-shine text-xl">${investment.amount}</div>
                    </div>
                    <div className="text-center">
                      <div className="text-premium-gray text-sm mb-1">Daily Profit</div>
                      <div className="text-premium-white text-xl font-bold">${investment.daily_profit.toFixed(2)}</div>
                    </div>
                  </div>

                  {/* Next Claim Countdown */}
                  <div className="countdown-container">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-premium-white font-medium">Next Claim</span>
                      <Clock 
                        className="h-4 w-4" 
                        style={{
                          background: 'linear-gradient(90deg, hsl(257, 40%, 45%) 0%, #FFFFFF 30%, hsl(257, 40%, 45%) 50%, #FFFFFF 70%, hsl(257, 40%, 45%) 100%)',
                          backgroundSize: '200% 100%',
                          WebkitMask: 'url("data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12,6 12,12 16,14"/></svg>') + '") no-repeat center',
                          WebkitMaskSize: 'contain',
                          animation: 'redWhiteSlide 8s ease-in-out infinite'
                        }} 
                      />
                    </div>
                    <div className="text-center">
                      <div className={`text-lg font-mono ${
                        countdowns[investment.id] && 
                        countdowns[investment.id] !== 'Calculating...' && 
                        countdowns[investment.id] !== 'Ready to claim!' && 
                        countdowns[investment.id] !== 'Paused – choose an action' 
                          ? 'timer-red-white-pulse' 
                          : 'text-premium-white'
                      }`}>
                        {countdowns[investment.id] || "Calculating..."}
                      </div>
                    </div>
                  </div>

                  {/* Total Earned */}
                  <div className="text-center">
                    <span className="text-premium-gray text-sm">Total Earned: </span>
                    <span className="text-red-white font-bold">${investment.total_earned.toFixed(2)}</span>
                  </div>

                  {/* Action Buttons */}
                  <div className="space-y-2">
                    {claimableInvestments.has(investment.id) ? (
                      <>
                        <Button 
                          onClick={() => claimProfit(investment.id)}
                          disabled={loading}
                          className="w-full btn-golden-claim"
                        >
                          <TrendingUp className="mr-2 h-4 w-4" style={{ color: '#22c55e' }} />
                          Claim Profit (${investment.daily_profit.toFixed(2)})
                        </Button>
                        <Button 
                          onClick={() => reActivateInvestment(investment.id)}
                          disabled={loading}
                          className="w-full btn-black-golden"
                        >
                          <RotateCcw className="mr-2 h-4 w-4" style={{ color: '#FFFFFF' }} />
                          <span className="red-white-text">Re-Activate</span>
                        </Button>
                      </>
                    ) : investment.status === 'cancelled' ? (
                      <div className="grid grid-cols-2 gap-2">
                        <Button 
                          onClick={() => reActivateInvestment(investment.id)}
                          disabled={loading}
                          className="btn-black-golden"
                        >
                          <RotateCcw className="mr-2 h-4 w-4" style={{ color: '#FFFFFF' }} />
                          <span className="red-white-text">Re-Activate</span>
                        </Button>
                        <Button 
                          onClick={() => withdrawInvestment(investment.id)}
                          disabled={loading}
                          className="btn-black-golden"
                        >
                          <Wallet className="mr-2 h-4 w-4" style={{ color: '#FFFFFF' }} />
                          <span className="red-white-text">Withdraw</span>
                        </Button>
                      </div>
                    ) : (
                      <div className="text-center text-premium-gray py-2 italic">
                        Investment is actively generating profit...
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Investment Plans */}
      <div className="investment-plans-container">
        <div className="mb-6">
          <h2 className="text-red-white text-xl font-bold mb-2">Investment Plans</h2>
          <p className="plan-info-gray text-sm">Choose from multiple automated investment options</p>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {investmentPlans.map((plan, index) => {
            const isStarter = plan.tier === 'Starter' || plan.tier === 'Basic';
            const isPremium = plan.tier === 'Standard' || plan.tier === 'Premium' || plan.tier === 'Elite';
            const isVip = plan.tier === 'VIP' || plan.tier === 'Platinum' || plan.tier === 'Diamond';
            
            let cardClass = 'investment-plan-card-starter';
            if (isPremium) cardClass = 'investment-plan-card-premium';
            if (isVip) cardClass = 'investment-plan-card-vip';
            
            // Unified button styling for ALL plans
            const buttonStyle = {
              background: userBalance >= plan.amount 
                ? 'hsl(var(--destructive))'
                : 'linear-gradient(135deg, #555555, #333333)',
              color: userBalance >= plan.amount ? '#000000' : '#FFFFFF',
              fontWeight: 'bold',
              border: 'none',
              boxShadow: 'none'
            };
            
            return (
              <div key={index} className={cardClass}>
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <div className="plan-price-golden text-xl font-bold">${plan.amount}</div>
                    <div className="plan-info-gray text-sm">{plan.tier} Plan</div>
                  </div>
                  <div className="text-right">
                    <div className="plan-profit-green text-lg font-semibold">${plan.daily}/day</div>
                    <div className="plan-info-gray text-xs">1.5% Daily</div>
                  </div>
                </div>
                
                <div 
                  onClick={() => createInvestment(plan.amount, plan.tier)}
                  className="font-bold px-4 py-2 rounded-lg transition-all duration-300 w-full cursor-pointer text-center"
                  style={buttonStyle}
                  onMouseEnter={(e) => {
                    if (userBalance >= plan.amount) {
                      e.currentTarget.style.background = 'hsl(var(--destructive) / 0.9)';
                      e.currentTarget.style.color = '#000000';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (userBalance >= plan.amount) {
                      e.currentTarget.style.background = 'hsl(var(--destructive))';
                      e.currentTarget.style.color = '#000000';
                    }
                  }}
                >
                  {userBalance >= plan.amount ? 'Invest Now' : 'Insufficient Balance'}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default InvestmentPlans;
