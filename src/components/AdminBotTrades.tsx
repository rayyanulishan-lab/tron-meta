import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Clock, TrendingUp, TrendingDown, DollarSign } from "lucide-react";

interface BotTrade {
  id: string;
  user_id: string;
  coin_name: string;
  coin_symbol: string;
  amount: number;
  trade_time: string;
  status: string;
  profit_amount: number | null;
  resolved_at: string | null;
}

const AdminBotTrades: React.FC = () => {
  const [trades, setTrades] = useState<BotTrade[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingTrades, setUpdatingTrades] = useState<Set<string>>(new Set());

  const fetchPendingTrades = async () => {
    try {
      const { data, error } = await supabase
        .from('bot_trades')
        .select('*')
        .eq('status', 'pending')
        .order('trade_time', { ascending: true });

      if (error) throw error;
      setTrades(
        (data || []).map(t => ({
          ...t,
          coin_name: t.coin_name ?? 'Unknown',
          coin_symbol: t.coin_symbol ?? '—',
          amount: Number(t.amount ?? 0),
        }))
      );
    } catch (error) {
      console.error('Error fetching trades:', error);
      toast({
        title: "Error",
        description: "Failed to fetch pending trades",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPendingTrades();
  }, []);

  const updateTradeResult = async (tradeId: string, profitAmount: number) => {
    setUpdatingTrades(prev => new Set(prev).add(tradeId));

    try {
      const { data, error } = await supabase.functions.invoke('update-bot-trade-result', {
        body: {
          tradeId,
          profitAmount,
          status: 'completed'
        }
      });

      if (error) throw error;

      if (data.success) {
        toast({
          title: "Success",
          description: `Trade result updated. ${profitAmount > 0 ? 'Profit' : 'Loss'}: $${Math.abs(profitAmount).toFixed(2)}`,
          variant: "default"
        });
        
        // Remove the trade from pending list
        setTrades(prev => prev.filter(t => t.id !== tradeId));
      } else {
        throw new Error(data.error || 'Failed to update trade');
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update trade result",
        variant: "destructive"
      });
    } finally {
      setUpdatingTrades(prev => {
        const newSet = new Set(prev);
        newSet.delete(tradeId);
        return newSet;
      });
    }
  };

  const getTimeElapsed = (tradeTime: string) => {
    const tradeDate = new Date(tradeTime);
    const now = new Date();
    const elapsed = now.getTime() - tradeDate.getTime();
    const hours = Math.floor(elapsed / (1000 * 60 * 60));
    const minutes = Math.floor((elapsed % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m ago`;
  };

  const getTimeRemaining = (tradeTime: string) => {
    const tradeDate = new Date(tradeTime);
    const expiryTime = new Date(tradeDate.getTime() + 12 * 60 * 60 * 1000);
    const now = new Date();
    const timeLeft = expiryTime.getTime() - now.getTime();

    if (timeLeft <= 0) {
      return "Expired";
    }

    const hours = Math.floor(timeLeft / (1000 * 60 * 60));
    const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m left`;
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Pending AI Trades</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4">Loading trades...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Pending AI Trades ({trades.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        {trades.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No pending trades found.
          </div>
        ) : (
          <div className="space-y-4">
            {trades.map((trade) => (
              <TradeCard 
                key={trade.id} 
                trade={trade} 
                onUpdate={updateTradeResult}
                isUpdating={updatingTrades.has(trade.id)}
                getTimeElapsed={getTimeElapsed}
                getTimeRemaining={getTimeRemaining}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

interface TradeCardProps {
  trade: BotTrade;
  onUpdate: (tradeId: string, profitAmount: number) => void;
  isUpdating: boolean;
  getTimeElapsed: (time: string) => string;
  getTimeRemaining: (time: string) => string;
}

const TradeCard: React.FC<TradeCardProps> = ({ 
  trade, 
  onUpdate, 
  isUpdating, 
  getTimeElapsed, 
  getTimeRemaining 
}) => {
  const [profitInput, setProfitInput] = useState<string>('');

  const handleQuickProfit = (percentage: number) => {
    const profitAmount = (trade.amount * percentage) / 100;
    setProfitInput(profitAmount.toFixed(2));
  };

  const handleSubmit = () => {
    const profit = parseFloat(profitInput);
    if (isNaN(profit)) {
      toast({
        title: "Invalid Input",
        description: "Please enter a valid profit/loss amount",
        variant: "destructive"
      });
      return;
    }
    onUpdate(trade.id, profit);
    setProfitInput('');
  };

  return (
    <div className="border rounded-lg p-4 space-y-4">
      <div className="flex justify-between items-start">
        <div>
          <div className="font-semibold text-lg">
            {trade.coin_name} ({trade.coin_symbol})
          </div>
          <div className="text-sm text-muted-foreground">
            Trade Amount: ${trade.amount.toFixed(2)}
          </div>
          <div className="text-xs text-muted-foreground">
            User ID: {trade.user_id.slice(0, 8)}...
          </div>
        </div>
        <div className="text-right">
          <Badge variant="secondary">Pending</Badge>
          <div className="text-xs text-muted-foreground mt-1">
            {getTimeElapsed(trade.trade_time)}
          </div>
          <div className="text-xs text-orange-400">
            {getTimeRemaining(trade.trade_time)}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleQuickProfit(5)}
            className="text-green-400 border-green-400/30"
          >
            +5%
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleQuickProfit(10)}
            className="text-green-400 border-green-400/30"
          >
            +10%
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleQuickProfit(-3)}
            className="text-red-400 border-red-400/30"
          >
            -3%
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleQuickProfit(-7)}
            className="text-red-400 border-red-400/30"
          >
            -7%
          </Button>
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="number"
              placeholder="Enter profit/loss amount"
              value={profitInput}
              onChange={(e) => setProfitInput(e.target.value)}
              className="pl-10"
              step="0.01"
            />
          </div>
          <Button 
            onClick={handleSubmit}
            disabled={isUpdating || !profitInput}
            className="bg-primary hover:bg-primary/90"
          >
            {isUpdating ? 'Updating...' : 'Update Result'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default AdminBotTrades;