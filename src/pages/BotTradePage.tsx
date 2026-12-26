import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import BottomNavBar from '@/components/BottomNavBar';
import { ArrowLeft, Bot } from 'lucide-react';
import BotTradePanel from '@/components/bot-trade/BotTradePanel';
import BotTradeHistory from '@/components/bot-trade/BotTradeHistory';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import KycGate from '@/components/KycGate';

const BotTradePage = () => {
  const navigate = useNavigate();
  const [balance, setBalance] = useState(0);

  const fetchBalance = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { navigate('/auth'); return; }
    const { data } = await (supabase as any).from('profiles').select('balance').eq('user_id', user.id).single();
    if (data) setBalance(data.balance || 0);
  };

  useEffect(() => {
    fetchBalance();
  }, []);

  return (
    <div className="min-h-screen bg-[#0b0b0f] pb-20">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#0b0b0f]/95 backdrop-blur-md">
        <div className="flex items-center gap-3 px-4 py-3">
          <button onClick={() => navigate('/dashboard')} className="text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <Bot className="h-5 w-5 text-[hsl(var(--primary))]" />
          <h1 className="text-lg font-bold text-foreground">AI Trade</h1>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-0">
        <Tabs defaultValue="trade" className="w-full">
          <TabsList className="w-full bg-[#12121a] rounded-none border-b border-[#1e1e2e] h-10">
            <TabsTrigger value="trade" className="flex-1 text-xs data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:border-b-2 data-[state=active]:border-[hsl(var(--primary))] rounded-none">
              Trade
            </TabsTrigger>
            <TabsTrigger value="history" className="flex-1 text-xs data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:border-b-2 data-[state=active]:border-[hsl(var(--primary))] rounded-none">
              My Trades
            </TabsTrigger>
          </TabsList>
          <TabsContent value="trade" className="mt-0">
            <KycGate feature="AI Trade">
              <BotTradePanel userBalance={balance} onTradeComplete={fetchBalance} />
            </KycGate>
          </TabsContent>
          <TabsContent value="history" className="mt-0">
            <BotTradeHistory onTradeUpdate={fetchBalance} />
          </TabsContent>
        </Tabs>
      </div>

      <BottomNavBar />
    </div>
  );
};

export default BotTradePage;
