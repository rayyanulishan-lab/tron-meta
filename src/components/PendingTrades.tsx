import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, TrendingUp } from "lucide-react";

interface PendingTrade {
  id: string;
  coin_symbol: string;
  trade_amount: number;
  status: string;
  placed_at: string;
  expire_at: string;
}

interface PendingTradesProps {
  pendingTrades: PendingTrade[];
}

const PendingTrades: React.FC<PendingTradesProps> = ({ pendingTrades }) => {
  const [timeLeft, setTimeLeft] = useState<{ [key: string]: string }>({});

  useEffect(() => {
    const updateCountdowns = () => {
      const newTimeLeft: { [key: string]: string } = {};
      
      pendingTrades.forEach(trade => {
        const now = new Date().getTime();
        const expireTime = new Date(trade.expire_at).getTime();
        const timeDiff = expireTime - now;
        
        if (timeDiff > 0) {
          const hours = Math.floor(timeDiff / (1000 * 60 * 60));
          const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
          const seconds = Math.floor((timeDiff % (1000 * 60)) / 1000);
          
          newTimeLeft[trade.id] = `${hours}h ${minutes}m ${seconds}s`;
        } else {
          newTimeLeft[trade.id] = 'Result pending from admin';
        }
      });
      
      setTimeLeft(newTimeLeft);
    };

    updateCountdowns();
    const interval = setInterval(updateCountdowns, 1000);

    return () => clearInterval(interval);
  }, [pendingTrades]);

  if (pendingTrades.length === 0) {
    return null;
  }

  return (
    <Card className="card-neon">
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Clock className="h-5 w-5 text-accent" />
          <span>Pending AI Trades</span>
        </CardTitle>
        <CardDescription>Your trades are being analyzed by our AI bot</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {pendingTrades.map(trade => (
          <div key={trade.id} className="border border-border rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                <span className="font-semibold">{trade.coin_symbol}</span>
                <Badge variant="outline" className="text-xs">
                  ${trade.trade_amount}
                </Badge>
              </div>
              <Badge 
                variant="secondary" 
                className={
                  timeLeft[trade.id]?.includes('Result pending') 
                    ? 'bg-yellow-500/20 text-yellow-400' 
                    : 'bg-blue-500/20 text-blue-400'
                }
              >
                {trade.status === 'pending' ? 'Analyzing' : 'Pending Result'}
              </Badge>
            </div>
            
            <div className="text-sm text-muted-foreground">
              <div className="flex items-center justify-between">
                <span>Bot Analysis:</span>
                <span className="font-mono">
                  {timeLeft[trade.id] || 'Calculating...'}
                </span>
              </div>
              {!timeLeft[trade.id]?.includes('Result pending') && (
                <div className="mt-1 text-xs text-accent">
                  Please wait while our AI bot analyzes the market...
                </div>
              )}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
};

export default PendingTrades;