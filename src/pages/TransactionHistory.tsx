import { fmtCompact } from "@/lib/utils";
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type Tx = { id: string; amount: number; status: string; created_at: string; kind: 'deposit' | 'withdraw' };

const TransactionHistory = () => {
  const navigate = useNavigate();
  const [txs, setTxs] = useState<Tx[]>([]);
  const [tab, setTab] = useState<'all' | 'deposit' | 'withdraw'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }
      const [deps, wds] = await Promise.all([
        (supabase as any).from('deposits').select('id,amount,status,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(200),
        (supabase as any).from('withdrawals').select('id,amount,status,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(200),
      ]);
      const merged = [
        ...(deps.data || []).map((d: any) => ({ ...d, kind: 'deposit' as const })),
        ...(wds.data || []).map((w: any) => ({ ...w, kind: 'withdraw' as const })),
      ].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
      setTxs(merged);
      setLoading(false);
    })();
  }, []);

  const visible = tab === 'all' ? txs : txs.filter((t) => t.kind === tab);

  return (
    <div className="min-h-screen bg-background pb-24 text-foreground">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 pb-2 pt-4 sm:px-6">
        <Button variant="ghost" size="icon" onClick={() => navigate('/wallet')} className="text-muted-foreground" aria-label="Back to wallet">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <span className="text-lg font-semibold">Transaction History</span>
      </div>

      <main className="mx-auto max-w-5xl px-5 pb-2 pt-2 sm:px-6">
        <div className="no-scrollbar mb-3 flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(['all', 'deposit', 'withdraw'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`whitespace-nowrap rounded-sm px-3 py-1.5 text-xs font-medium transition-colors ${tab === t ? 'bg-foreground text-background' : 'bg-muted/40 text-muted-foreground hover:text-foreground'}`}
            >
              {t === 'all' ? 'All' : t === 'deposit' ? 'Deposits' : 'Withdrawals'}
            </button>
          ))}
        </div>

        <section className="rounded-lg border border-border/60 bg-card/60 p-4 sm:p-5">
          {loading ? (
            <div className="py-8 text-center text-xs text-muted-foreground">Loading...</div>
          ) : visible.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">No transactions yet</div>
          ) : (
            <div className="divide-y divide-border/40">
              {visible.map((t) => {
                const dep = t.kind === 'deposit';
                return (
                  <div key={t.kind + t.id} className="flex items-center gap-3 py-3">
                    {dep ? <ArrowDownLeft className="h-4 w-4 text-[#2ebd85]" /> : <ArrowUpRight className="h-4 w-4 text-[#f6465d]" />}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{dep ? 'Deposit' : 'Withdrawal'}</span>
                        <span className="text-[10px] capitalize text-[#8a8a8e]">{t.status}</span>
                      </div>
                      <div className="text-[11px] text-[#8a8a8e]">
                        {new Date(t.created_at).toLocaleDateString()} · {new Date(t.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                    <span className={`text-sm font-semibold tabular-nums ${dep ? 'text-[#2ebd85]' : 'text-[#f6465d]'}`}>
                      {dep ? '+' : '-'}{fmtCompact(Number(t.amount))}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default TransactionHistory;
