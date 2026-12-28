import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, TrendingUp, TrendingDown, BarChart3 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface BotTrade {
  id: string;
  coin_name: string;
  coin_symbol: string;
  amount: number;
  trade_time: string;
  status: string;
  profit_amount: number | null;
  resolved_at: string | null;
}

interface MyBotTradesProps {
  userBalance: number;
  onTradeUpdate: () => void;
}

const MyBotTrades: React.FC<MyBotTradesProps> = ({ userBalance, onTradeUpdate }) => {
  const [trades, setTrades] = useState<BotTrade[]>([]);
  const [loading, setLoading] = useState(true);
  const [countdowns, setCountdowns] = useState<{ [key: string]: string }>({});

  const fetchTrades = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('bot_trades')
        .select('*')
        .eq('user_id', user.id)
        .order('trade_time', { ascending: false })
        .limit(10);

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
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrades();
    
    // Set up real-time subscription for trade updates
    const subscription = supabase
      .channel('bot_trades_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'bot_trades' },
        (payload) => {
          fetchTrades();
          // If a trade was completed, trigger balance update
          if (payload.eventType === 'UPDATE' && payload.new?.status === 'completed') {
            onTradeUpdate();
          }
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [onTradeUpdate]);

  // Real-time countdown updates
  useEffect(() => {
    const updateCountdowns = () => {
      const newCountdowns: { [key: string]: string } = {};
      
      trades.forEach(trade => {
        if (trade.status === 'pending') {
          const tradeDate = new Date(trade.trade_time);
          const expiryTime = new Date(tradeDate.getTime() + 12 * 60 * 60 * 1000);
          const now = new Date();
          const timeLeft = expiryTime.getTime() - now.getTime();
          
          if (timeLeft <= 0) {
            newCountdowns[trade.id] = "Awaiting Bot result";
          } else {
            const hours = Math.floor(timeLeft / (1000 * 60 * 60));
            const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);
            newCountdowns[trade.id] = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
          }
        }
      });
      
      setCountdowns(newCountdowns);
    };

    updateCountdowns();
    const interval = setInterval(updateCountdowns, 1000);

    return () => clearInterval(interval);
  }, [trades]);

  const getTimeRemaining = (tradeId: string) => {
    return countdowns[tradeId] || "Calculating...";
  };

  const getStatusBadge = (status: string, profitAmount: number | null) => {
    switch (status) {
      case 'pending':
        return <Badge className="bg-blue-500/20 text-blue-300 border-blue-500/30">Pending</Badge>;
      case 'completed':
        return profitAmount && profitAmount > 0 ? 
          <Badge className="badge-positive">Profit</Badge> :
          <Badge className="badge-negative">Loss</Badge>;
      case 'expired':
        return <Badge className="bg-purple-500/20 text-purple-300 border-purple-500/30">Expired</Badge>;
      default:
        return <Badge className="bg-purple-500/20 text-purple-300 border-purple-500/30">{status}</Badge>;
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>My AI Trades</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4">Loading trades...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="ai-trades-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base sm:text-lg ai-trades-header">
          <Clock className="h-4 w-4 sm:h-5 sm:w-5" />
          My AI Trades
        </CardTitle>
      </CardHeader>
      <CardContent>
        {trades.length === 0 ? (
          <div className="text-center py-8 text-blue-200">
            No AI trades yet. Place your first trade to get started!
          </div>
        ) : (
          <div className="space-y-4">
            {trades.map((trade) => (
              <div key={trade.id} className="ai-trade-item rounded-lg p-3 sm:p-4 space-y-3">
                <div className="flex justify-between items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm sm:text-base truncate text-blue-300">{trade.coin_name} ({trade.coin_symbol})</div>
                    <div className="text-xs sm:text-sm text-blue-200">
                      Amount: ${trade.amount.toFixed(2)}
                    </div>
                    <div className="text-xs text-blue-200/70">
                      {new Date(trade.trade_time).toLocaleString()}
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    {getStatusBadge(trade.status, trade.profit_amount)}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 sm:gap-0">
                  <div className="text-xs sm:text-sm min-w-0 flex-1">
                    {trade.status === 'pending' ? (
                      <div className="flex items-center gap-2">
                        <Clock className="h-3 w-3 sm:h-4 sm:w-4 flex-shrink-0 text-blue-400" />
                        <span className="break-words text-blue-200">Expires in: {getTimeRemaining(trade.id)}</span>
                      </div>
                    ) : trade.status === 'completed' && trade.profit_amount !== null ? (
                      <div className="flex items-center gap-2">
                        {trade.profit_amount > 0 ? (
                          <TrendingUp className="h-3 w-3 sm:h-4 sm:w-4 price-positive flex-shrink-0" />
                        ) : (
                          <TrendingDown className="h-3 w-3 sm:h-4 sm:w-4 price-negative flex-shrink-0" />
                        )}
                        <span className={`break-words ${trade.profit_amount > 0 ? 'price-positive' : 'price-negative'}`}>
                          {trade.profit_amount > 0 ? '+' : ''}${trade.profit_amount.toFixed(2)}
                        </span>
                      </div>
                    ) : (
                      <span className="text-blue-200/70 break-words">No result received</span>
                    )}
                  </div>

                  <div className="text-xs sm:text-sm text-blue-200/70 flex-shrink-0">
                    {trade.status === 'pending' ? (
                      <span className="break-words">Waiting for result...</span>
                    ) : trade.status === 'expired' ? (
                      <span className="break-words">Marked as expired</span>
                    ) : (
                      <span className="break-words">Completed</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default MyBotTrades;