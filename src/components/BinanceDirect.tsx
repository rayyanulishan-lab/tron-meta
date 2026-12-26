import { useEffect, useLayoutEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { ArrowLeft, Check, Clipboard } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface BinanceDirectOption {
  id: string;
  amount: number;
  currency: string;
  link_url: string;
  active: boolean;
  sort_order: number;
}

const BinanceDirect = ({ onBack }: { onBack?: () => void }) => {
  const [options, setOptions] = useState<BinanceDirectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAmount, setSelectedAmount] = useState<number | null>(null);
  const [txHash, setTxHash] = useState('');
  const [submittingTx, setSubmittingTx] = useState(false);
  const [successMsg, setSuccessMsg] = useState(false);
  const [dupOpen, setDupOpen] = useState(false);

  const amounts = options.map(o => o.amount);

  const fetchOptions = async () => {
    try {
      const { data, error } = await supabase
        .from('binance_direct_options')
        .select('*')
        .eq('active', true)
        .order('sort_order', { ascending: true })
        .order('amount', { ascending: true });
      if (error) throw error;
      setOptions(data || []);
    } catch (error: any) {
      console.error('Failed to load Binance Direct options', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchOptions(); }, []);

  // Lock body scroll when this page is mounted
  useLayoutEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
      document.documentElement.style.overflow = '';
    };
  }, []);

  const handleContinue = () => {
    if (selectedAmount === null) {
      toast({ title: 'Select amount', description: 'Please select an amount first.', variant: 'destructive' });
      return;
    }
    const opt = options.find(o => o.amount === selectedAmount);
    if (!opt || !opt.link_url) {
      toast({ title: 'Not available', description: `No payment link configured for $${selectedAmount}.`, variant: 'destructive' });
      return;
    }
    window.location.href = opt.link_url;
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setTxHash(text);
    } catch {
      toast({ title: 'Paste failed', description: 'Allow clipboard access or paste manually.', variant: 'destructive' });
    }
  };

  const handleSubmitTxid = async () => {
    if (!txHash.trim()) {
      toast({ title: 'Enter TXID', description: 'Please paste your transaction ID.', variant: 'destructive' });
      return;
    }
    if (selectedAmount === null) {
      toast({ title: 'Select amount', description: 'Please select an amount first.', variant: 'destructive' });
      return;
    }
    setSubmittingTx(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('deposits')
        .insert({
          user_id: user.id,
          amount: selectedAmount,
          platform: 'BinanceDirect',
          wallet_method: 'Binance Direct',
          transaction_hash: txHash.trim(),
          status: 'pending'
        });
      if (error) throw error;
      setTxHash('');
      setSuccessMsg(true);
      toast({ title: 'Deposit request submitted', description: `$${selectedAmount} request sent — you'll be notified once it's approved.` });
      setTimeout(() => setSuccessMsg(false), 6000);
    } catch (error: any) {
      const msg = error?.message || '';
      if (msg.includes('DUPLICATE_TXID') || error?.code === '23505') {
        setDupOpen(true);
        return;
      }
      toast({ title: 'Submission failed', description: msg || 'Try again later', variant: 'destructive' });
    } finally {
      setSubmittingTx(false);
    }
  };

  return (
    <div className="h-screen relative overflow-hidden flex flex-col" style={{ background: '#0F0F0F' }}>
      {/* Blurred Binance diamond background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] opacity-[0.04]">
          <img src="/lovable-uploads/binance-logo-official.png" alt="" className="w-full h-full object-contain" style={{ filter: 'blur(8px)' }} />
        </div>
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full opacity-[0.03]" style={{ background: 'radial-gradient(circle, #F0B90B 0%, transparent 70%)' }} />
      </div>

      {/* Top banner: Add Fund - flush to absolute top with black bg */}
      <div className="w-full py-3" style={{ background: '#0F0F0F' }}>
        <div className="flex items-center justify-center gap-3 max-w-md mx-auto px-4">
          <BrandLogo size={32} />
          <div className="text-center">
            <p className="text-white text-[16px] font-bold leading-tight">Add Fund to your</p>
            <p className="text-white text-[16px] font-bold leading-tight">TRON Meta account</p>
          </div>
        </div>
      </div>

      <div className="relative z-10 w-full max-w-md mx-auto flex flex-col flex-1 px-4 pt-0 pb-3 overflow-hidden">
        {/* Binance Direct branding - centered, bigger */}
        <div className="flex items-center justify-center gap-3 mb-5 mt-2">
          <img src="/lovable-uploads/binance-logo-official.png" alt="Binance" className="w-8 h-8" />
          <div className="text-center">
            <span className="text-lg font-bold">
              <span style={{ color: '#F0B90B' }}>Binance</span>{' '}
              <span className="text-white">Direct</span>
            </span>
            <p className="text-[13px]" style={{ color: '#666' }}>
              Secured by <span style={{ color: '#F0B90B' }}>Binance</span>
            </p>
          </div>
        </div>

        {/* Main card */}
        <div className="rounded-2xl p-4 pb-4" style={{ background: '#161616' }}>
          {loading ? (
            <div className="text-center py-6 text-[#8a8a8e] text-sm">Loading...</div>
          ) : (
            <>
               {/* First 10 amounts in 5-col grid */}
               <div className="grid grid-cols-5 gap-1.5 mb-1.5">
                 {amounts.slice(0, 10).map((amt) => {
                   const isSelected = selectedAmount === amt;
                   return (
                     <button
                       key={amt}
                       onClick={() => setSelectedAmount(amt)}
                       className="h-[38px] rounded-lg text-xs font-bold transition-all duration-150"
                       style={{
                         background: isSelected ? '#F0B90B' : '#1e1e1e',
                         color: isSelected ? '#0F0F0F' : '#ffffff',
                         boxShadow: isSelected ? '0 0 14px rgba(240, 185, 11, 0.3)' : 'none',
                       }}
                     >
                       ${amt.toLocaleString()}
                     </button>
                   );
                 })}
               </div>
               {/* Remaining amounts in 4-col grid (bigger buttons) */}
               {amounts.length > 10 && (
                 <div className="grid grid-cols-4 gap-1.5 mb-4">
                   {amounts.slice(10).map((amt) => {
                     const isSelected = selectedAmount === amt;
                     return (
                       <button
                         key={amt}
                         onClick={() => setSelectedAmount(amt)}
                         className="h-[40px] rounded-lg text-xs font-bold transition-all duration-150"
                         style={{
                           background: isSelected ? '#F0B90B' : '#1e1e1e',
                           color: isSelected ? '#0F0F0F' : '#ffffff',
                           boxShadow: isSelected ? '0 0 14px rgba(240, 185, 11, 0.3)' : 'none',
                         }}
                       >
                         ${amt.toLocaleString()}
                       </button>
                     );
                   })}
                 </div>
               )}

              <div className="flex items-center gap-3 mb-4">
                <span className="text-sm font-semibold text-white whitespace-nowrap">Selected amount:</span>
                <div className="flex-1 h-10 rounded-lg px-4 flex items-center text-black font-bold text-base bg-white">
                  {selectedAmount !== null ? selectedAmount.toLocaleString() : '0'}
                </div>
              </div>

              <button
                onClick={handleContinue}
                disabled={selectedAmount === null}
                className="w-full h-[46px] rounded-lg font-bold text-base transition-all duration-200 hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
                style={{ background: '#F0B90B', color: '#0F0F0F' }}
              >
                Continue to Payment
              </button>
            </>
          )}
        </div>

        {/* TXID Section */}
        <div className="mt-3 rounded-2xl p-4" style={{ background: '#161616' }}>
          <p className="text-center mb-3">
            <span className="font-semibold text-sm" style={{ color: '#F0B90B' }}>Enter TXID/Order ID</span>
            <span className="text-sm text-[#8a8a8e]"> to complete your deposit</span>
          </p>

          <div className="flex gap-2 mb-3">
            <input
              type="text"
              placeholder="Paste Txid"
              value={txHash}
              onChange={(e) => setTxHash(e.target.value)}
              className="flex-1 h-10 rounded-lg px-3 text-sm text-white placeholder-[#555] font-mono outline-none"
              style={{ background: '#1e1e1e' }}
            />
            <button
              onClick={handlePaste}
              className="h-10 w-10 rounded-lg flex items-center justify-center transition-all hover:brightness-110"
              style={{ background: '#2a2a2a', color: '#ccc' }}
            >
              <Clipboard className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={handleSubmitTxid}
            disabled={submittingTx}
            className="w-full h-10 rounded-lg font-bold text-sm transition-all duration-200 hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
            style={{ background: '#F0B90B', color: '#0F0F0F' }}
          >
            {submittingTx ? 'Submitting...' : 'Submit'}
          </button>
        </div>

        {/* Back to Dashboard */}
        {onBack && (
          <button
            onClick={onBack}
            className="w-full flex items-center justify-center gap-2 py-3 mt-3 rounded-xl transition-colors hover:bg-[#1a1a1a]"
          >
            <ArrowLeft className="w-4 h-4 text-[#8a8a8e]" />
            <span className="text-sm text-[#8a8a8e] font-medium">Back to Dashboard</span>
          </button>
        )}
      </div>

      <AlertDialog open={dupOpen} onOpenChange={setDupOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deposit request already issued</AlertDialogTitle>
            <AlertDialogDescription>
              A deposit request with this transaction ID has already been submitted. Please wait for it to be reviewed, or use a new transaction ID.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setDupOpen(false)}>Got it</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default BinanceDirect;
