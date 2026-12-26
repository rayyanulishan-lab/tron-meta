import React, { useState, useEffect } from 'react';
import { Badge } from "@/components/ui/badge";
import { Clock, TrendingUp, TrendingDown, Bot } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface BotTrade {
  id: string;
  coin_name: string;
  coin_symbol: string;
  amount: number;
  trade_time: string;
  status: string;
  profit_amount: number | null;
  net_profit: number | null;
  fee_amount: number | null;
  direction: string;
  resolved_at: string | null;
}

interface BotTradeHistoryProps {
  onTradeUpdate: () => void;
}

const BotTradeHistory: React.FC<BotTradeHistoryProps> = ({ onTradeUpdate }) => {
  const [trades, setTrades] = useState<BotTrade[]>([]);
  const [loading, setLoading] = useState(true);
  const [countdowns, setCountdowns] = useState<Record<string, string>>({});

  const fetchTrades = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await (supabase as any)
      .from('bot_trades')
      .select('*')
      .eq('user_id', user.id)
      .order('trade_time', { ascending: false })
      .limit(30);
    setTrades(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchTrades();
    const sub = supabase
      .channel('bot_trades_history')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bot_trades' }, (payload) => {
        fetchTrades();
        if (payload.eventType === 'UPDATE' && (payload.new as any)?.status === 'completed') {
          onTradeUpdate();
        }
      })
      .subscribe();
    return () => { sub.unsubscribe(); };
  }, [onTradeUpdate]);

  useEffect(() => {
    const update = () => {
      const c: Record<string, string> = {};
      trades.forEach(t => {
        if (t.status === 'pending') {
          const exp = new Date(new Date(t.trade_time).getTime() + 12 * 3600000);
          const left = exp.getTime() - Date.now();
          if (left <= 0) {
            c[t.id] = "Processing...";
          } else {
            const h = Math.floor(left / 3600000);
            const m = Math.floor((left % 3600000) / 60000);
            const s = Math.floor((left % 60000) / 1000);
            c[t.id] = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
          }
        }
      });
      setCountdowns(c);
    };
    update();
    const i = setInterval(update, 1000);
    return () => clearInterval(i);
  }, [trades]);

  const directionColor = (d: string) => {
    if (d === 'long') return 'text-green-400';
    if (d === 'short') return 'text-red-400';
    return 'text-purple-400';
  };

  if (loading) {
    return <div className="text-center py-12 text-muted-foreground text-sm">Loading trades...</div>;
  }

  if (trades.length === 0) {
    return (
      <div className="text-center py-16 px-4">
        <Bot className="h-10 w-10 mx-auto mb-3 text-muted-foreground/40" />
        <p className="text-muted-foreground text-sm">No trades yet</p>
        <p className="text-muted-foreground/60 text-xs mt-1">Place your first AI trade to get started</p>
      </div>
    );
  }

  return (
    <div className="px-4 py-3 space-y-2">
      {/* Header */}
      <div className="grid grid-cols-[1fr_auto_auto] gap-2 px-3 py-2 text-[10px] text-muted-foreground uppercase tracking-wider border-b border-[#1e1e2e]">
        <span>Pair / Amount</span>
        <span className="text-right w-24">P&L</span>
        <span className="text-right w-16">Status</span>
      </div>

      {trades.map((trade) => {
        const netProfit = trade.net_profit ?? trade.profit_amount;
        const isProfit = netProfit !== null && netProfit > 0;
        const isLoss = netProfit !== null && netProfit < 0;

        return (
          <div key={trade.id} className="grid grid-cols-[1fr_auto_auto] gap-2 items-center px-3 py-3.5 rounded-xl bg-[#12121a] border border-[#1e1e2e] hover:border-[#2a2a3e] transition-colors">
            {/* Pair & Amount */}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-foreground">
                  {trade.coin_symbol?.toUpperCase()}/USDT
                </span>
                <span className={`text-[10px] font-bold uppercase ${directionColor(trade.direction)}`}>
                  {trade.direction}
                </span>
              </div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                ${trade.amount.toFixed(2)} • {new Date(trade.trade_time).toLocaleDateString()}
              </div>
              {trade.status === 'pending' && (
                <div className="flex items-center gap-1 mt-1">
                  <Clock className="h-3 w-3 text-yellow-400" />
                  <span className="text-[10px] text-yellow-400 font-mono">{countdowns[trade.id] || 'Processing...'}</span>
                </div>
              )}
              {trade.status === 'completed' && trade.fee_amount != null && trade.fee_amount > 0 && (
                <div className="text-[10px] text-muted-foreground/60 mt-0.5">
                  Fee: -${trade.fee_amount.toFixed(2)}
                </div>
              )}
            </div>

            {/* P&L */}
            <div className="text-right w-24">
              {trade.status === 'completed' && netProfit !== null ? (
                <div className="flex items-center justify-end gap-1">
                  {isProfit ? (
                    <TrendingUp className="h-3.5 w-3.5 text-green-400" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5 text-red-400" />
                  )}
                  <span className={`text-sm font-bold ${isProfit ? 'text-green-400' : 'text-red-400'}`}>
                    {isProfit ? '+' : ''}${netProfit.toFixed(2)}
                  </span>
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">—</span>
              )}
            </div>

            {/* Status Badge */}
            <div className="text-right w-16">
              {trade.status === 'pending' ? (
                <Badge className="bg-yellow-500/15 text-yellow-400 border-yellow-500/20 text-[10px] px-2">Pending</Badge>
              ) : trade.status === 'completed' ? (
                isProfit ? (
                  <Badge className="bg-green-500/15 text-green-400 border-green-500/20 text-[10px] px-2">Profit</Badge>
                ) : (
                  <Badge className="bg-red-500/15 text-red-400 border-red-500/20 text-[10px] px-2">Loss</Badge>
                )
              ) : (
                <Badge className="bg-purple-500/15 text-purple-400 border-purple-500/20 text-[10px] px-2">{trade.status}</Badge>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default BotTradeHistory;
