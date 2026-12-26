import { Button } from "@/components/ui/button";
import { Bot, CandlestickChart } from "lucide-react";

interface CoinTradeBarProps {
  onBotTrade: () => void;
  onSpotTrade?: () => void;
  symbol?: string;
}

const CoinTradeBar = ({ onBotTrade, onSpotTrade, symbol }: CoinTradeBarProps) => {
  return (
    <div className="fixed bottom-0 inset-x-0 z-40 border-t border-border/40 bg-background/95 backdrop-blur-xl px-4 py-3 sm:static sm:border-t-0 sm:bg-transparent sm:backdrop-blur-none sm:px-0 sm:py-0">
      <div className="flex gap-2">
        {onSpotTrade && (
          <Button
            onClick={onSpotTrade}
            className="h-12 flex-1 gap-2 rounded-lg text-sm font-bold shadow-glow hover:brightness-110"
            style={{
              background: 'var(--gradient-primary)',
              color: 'hsl(260 20% 99%)',
            }}
          >
            <CandlestickChart className="h-4 w-4" />
            BUY {symbol}
          </Button>
        )}
        <Button
          onClick={onBotTrade}
          className="h-12 flex-1 gap-2 rounded-lg border border-primary/45 bg-primary/10 text-sm font-bold text-primary shadow-lg hover:bg-primary/20 hover:brightness-110"
        >
          <Bot className="h-4 w-4" />
          AI Trade
        </Button>
      </div>
    </div>
  );
};

export default CoinTradeBar;
