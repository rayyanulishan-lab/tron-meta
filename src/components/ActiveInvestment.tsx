import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { DollarSign, TrendingUp } from "lucide-react";

interface ActiveInvestmentProps {
  investmentPlan: {
    id: string;
    amount: number;
    daily_profit?: number;
    status: string;
    start_time: string;
  };
  onWithdraw: () => void;
}

const ActiveInvestment: React.FC<ActiveInvestmentProps> = ({ investmentPlan, onWithdraw }) => {
  const [loading, setLoading] = useState(false);
  const [withdrawn, setWithdrawn] = useState(investmentPlan.status !== 'active');

  const handleWithdraw = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('withdraw-investment', {
        body: { investmentId: investmentPlan.id }
      });
      
      if (error) throw error;
      
      toast({
        title: "Investment Withdrawn",
        description: `$${data.withdrawnAmount} has been added back to your balance`
      });
      setWithdrawn(true);
      onWithdraw();
    } catch (error: any) {
      console.error('Withdrawal error:', error);
      toast({
        title: "Withdrawal Failed",
        description: error?.message || "Unable to withdraw investment",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  return (
    <Card className="card-neon border-primary">
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-sm sm:text-base">
          <span className="text-primary">Investment</span>
          <Badge variant="secondary" className={`text-xs ${withdrawn ? 'bg-yellow-500/20 text-yellow-400' : 'bg-green-500/20 text-green-400'}`}>
            {withdrawn ? 'Withdrawn' : 'Active'}
          </Badge>
        </CardTitle>
        <CardDescription className="text-xs sm:text-sm">Your current investment plan</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-1 sm:space-x-2 min-w-0">
            <DollarSign className="h-3 w-3 sm:h-4 sm:w-4 text-primary flex-shrink-0" />
            <span className="font-semibold text-xs sm:text-sm truncate">Investment Amount:</span>
          </div>
          <span className="text-lg sm:text-xl font-bold text-primary break-all">${investmentPlan.amount}</span>
        </div>
        
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-1 sm:space-x-2 min-w-0">
            <TrendingUp className="h-3 w-3 sm:h-4 sm:w-4 text-secondary flex-shrink-0" />
            <span className="font-semibold text-xs sm:text-sm truncate">Daily Profit:</span>
          </div>
          <span className="text-base sm:text-lg font-bold text-secondary break-all">${(investmentPlan.daily_profit || 0).toFixed(2)}</span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:gap-4 p-3 bg-card/30 rounded-lg border border-border/50">
          <div className="text-center">
            <div className="text-xs sm:text-sm text-muted-foreground">ROI Rate</div>
            <div className="text-sm sm:text-lg font-bold text-accent">1.5% Daily</div>
          </div>
          <div className="text-center">
            <div className="text-xs sm:text-sm text-muted-foreground">Duration</div>
            <div className="text-sm sm:text-lg font-bold text-accent">Flexible</div>
          </div>
        </div>

        {/* Investment Progress Bar */}
        <div className="space-y-3 p-4 bg-gradient-to-r from-primary/10 to-secondary/10 rounded-lg border border-primary/20">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">Investment Status</span>
            <span className="text-xs text-accent">{withdrawn ? 'Withdrawn' : 'Active'}</span>
          </div>
          
          <div className="space-y-2">
            <div className="flex justify-between text-xs sm:text-sm gap-2">
              <span className="truncate">Invested Amount</span>
              <span className="font-bold text-primary break-all">${investmentPlan.amount}</span>
            </div>
            <div className="flex justify-between text-xs sm:text-sm gap-2">
              <span className="truncate">Daily Profit</span>
              <span className="font-bold text-secondary break-all">+${(investmentPlan.daily_profit || 0).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-xs sm:text-sm gap-2">
              <span className="truncate">Total Earned</span>
              <span className="font-bold text-accent break-all">+${((investmentPlan.daily_profit || 0) * Math.floor((Date.now() - new Date(investmentPlan.start_time).getTime()) / (24 * 60 * 60 * 1000))).toFixed(2)}</span>
            </div>
          </div>
          
          {/* Visual Progress Bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Earning Progress</span>
              <span>1.5% Daily</span>
            </div>
            <div className="w-full bg-muted rounded-full h-2">
              <div 
                className="bg-gradient-to-r from-primary to-secondary h-2 rounded-full transition-all duration-1000"
                style={{ width: '100%' }}
              ></div>
            </div>
            <div className="text-xs text-center text-muted-foreground break-words">
              Investment is actively generating daily profits
            </div>
          </div>
        </div>
        
        <div className="flex items-center justify-between text-xs sm:text-sm text-muted-foreground gap-2">
          <span>Started:</span>
          <span className="break-all">{formatDate(investmentPlan.start_time)}</span>
        </div>
        
        <Button 
          onClick={handleWithdraw}
          disabled={loading || withdrawn}
          variant="outline"
          className="w-full mt-4 text-xs sm:text-sm"
        >
          <span className="break-words">
            {withdrawn ? 'Withdrawn' : (loading ? 'Processing...' : 'Withdraw Investment')}
          </span>
        </Button>
      </CardContent>
    </Card>
  );
};

export default ActiveInvestment;