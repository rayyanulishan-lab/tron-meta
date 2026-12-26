import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { 
  Wallet, 
  DollarSign,
  Copy,
  CheckCircle,
  Clock
} from "lucide-react";

interface AdminWallet {
  id: string;
  method: string;
  address: string;
}

const DepositForm = () => {
  const [adminWallets, setAdminWallets] = useState<AdminWallet[]>([]);
  const [selectedMethod, setSelectedMethod] = useState<string>('');
  const [depositAmount, setDepositAmount] = useState<string>('');
  const [transactionHash, setTransactionHash] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState(1); // 1: Amount, 2: Payment Details, 3: Confirmation
  const [dupOpen, setDupOpen] = useState(false);

  useEffect(() => {
    fetchAdminWallets();
  }, []);

  const fetchAdminWallets = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('get-admin-wallets');
      if (error) throw error as any;

      const wallets = (data as any)?.wallets || [];
      setAdminWallets(wallets);
      if (wallets.length > 0) {
        setSelectedMethod(wallets[0].method);
      }
    } catch (error) {
      console.error('Error loading admin wallets:', error);
      toast({
        title: "Error",
        description: "Failed to load deposit methods",
        variant: "destructive"
      });
    }
  };

  const quickAmounts = [100, 200, 300, 500, 1000, 2500];

  const handleQuickAmount = (amount: number) => {
    setDepositAmount(amount.toString());
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied!",
      description: "Wallet address copied to clipboard",
    });
  };

  const handleContinue = () => {
    if (!depositAmount || parseFloat(depositAmount) <= 0) {
      toast({
        title: "Invalid Amount",
        description: "Please enter a valid deposit amount",
        variant: "destructive"
      });
      return;
    }
    setCurrentStep(2);
  };

  const handleSubmitDeposit = async () => {
    if (!transactionHash.trim()) {
      toast({
        title: "Missing Transaction Hash",
        description: "Please enter your transaction hash/ID",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const depositData = {
        user_id: user.id,
        amount: parseFloat(depositAmount),
        platform: selectedMethod,
        transaction_hash: transactionHash.trim(),
        wallet_method: selectedMethod,
        status: 'pending' as const
      };

      const { error } = await supabase
        .from('deposits')
        .insert([depositData]);

      if (error) {
        const msg = (error as any)?.message || '';
        if (msg.includes('DUPLICATE_TXID') || (error as any)?.code === '23505') {
          setDupOpen(true);
          return;
        }
        throw error;
      }

      // Send Telegram notification for new deposit
      try {
        await supabase.functions.invoke('telegram-notify', {
          body: {
            type: 'insert',
            table: 'deposits',
            record: depositData
          }
        });
      } catch (notifyError) {
        console.error('Telegram notification failed:', notifyError);
      }

      setCurrentStep(3);
      toast({
        title: "Deposit Request Submitted!",
        description: "Your deposit is being reviewed. You'll be notified once approved.",
      });

    } catch (error: any) {
      console.error('Deposit error:', error);
      toast({
        title: "Deposit Failed",
        description: error.message || "Unable to submit deposit request",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const selectedWallet = adminWallets.find(w => w.method === selectedMethod);

  if (currentStep === 3) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <Card className="card-neon">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 w-16 h-16 bg-gradient-primary rounded-full flex items-center justify-center">
              <CheckCircle className="h-8 w-8 text-white" />
            </div>
            <CardTitle className="text-2xl">Deposit Submitted Successfully!</CardTitle>
            <CardDescription>
              Your deposit request is now being reviewed by our team
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 bg-card/30 rounded-lg border border-border/50">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Amount:</span>
                  <div className="font-semibold">${depositAmount}</div>
                </div>
                <div>
                  <span className="text-muted-foreground">Method:</span>
                  <div className="font-semibold">{selectedMethod}</div>
                </div>
                <div className="col-span-2">
                  <span className="text-muted-foreground">Transaction Hash:</span>
                  <div className="font-mono text-xs break-all">{transactionHash}</div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center space-x-2 text-secondary">
              <Clock className="h-4 w-4" />
              <span className="text-sm">Processing time: 5 minutes - 24 hours</span>
            </div>

            <Button 
              className="w-full btn-neon"
              onClick={() => window.location.href = '/dashboard'}
            >
              Return to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Card className="card-neon">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Wallet className="h-6 w-6 text-primary" />
            <span>Add Funds</span>
          </CardTitle>
          <CardDescription>
            {currentStep === 1 ? 'Choose your deposit amount' : 'Complete your deposit'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {currentStep === 1 && (
            <>
              {/* Quick Amount Buttons */}
              <div>
                <Label className="text-base font-semibold">Quick Amounts</Label>
                <div className="grid grid-cols-3 gap-3 mt-2">
                  {quickAmounts.map((amount) => (
                    <Button
                      key={amount}
                      variant="outline"
                      onClick={() => handleQuickAmount(amount)}
                      className="h-12 text-lg font-semibold"
                    >
                      ${amount}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Manual Amount Input */}
              <div className="space-y-2">
                <Label htmlFor="amount-input">Custom Amount (USD)</Label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="amount-input"
                    type="number"
                    placeholder="0.00"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    className="pl-10 text-lg h-12"
                    min="1"
                    step="0.01"
                  />
                </div>
                <div className="text-xs text-muted-foreground">
                  Minimum deposit: $1.00
                </div>
              </div>

              {/* Payment Method Selection */}
              <div className="space-y-2">
                <Label>Payment Method</Label>
                <Select value={selectedMethod} onValueChange={setSelectedMethod}>
                  <SelectTrigger className="h-12">
                    <SelectValue placeholder="Choose payment method" />
                  </SelectTrigger>
                  <SelectContent>
                    {adminWallets.map((wallet) => (
                      <SelectItem key={wallet.id} value={wallet.method}>
                        {wallet.method} Wallet
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button 
                className="w-full btn-neon h-12 text-lg"
                onClick={handleContinue}
                disabled={!depositAmount || !selectedMethod}
              >
                Continue to Payment
              </Button>
            </>
          )}

          {currentStep === 2 && selectedWallet && (
            <>
              {/* Payment Instructions */}
              <div className="p-4 bg-gradient-to-r from-primary/10 to-secondary/10 rounded-lg border border-primary/20">
                <h3 className="font-semibold text-lg mb-2">Payment Instructions</h3>
                <div className="space-y-2 text-sm">
                  <p>1. Send exactly <strong>${depositAmount}</strong> to the wallet address below</p>
                  <p>2. Copy the transaction hash/ID after sending</p>
                  <p>3. Paste it in the form below and submit</p>
                </div>
              </div>

              {/* Wallet Address */}
              <div className="space-y-2">
                <Label>Send {selectedMethod} to this address:</Label>
                <div className="flex items-center space-x-2">
                  <Input
                    value={selectedWallet.address}
                    readOnly
                    className="font-mono text-sm"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copyToClipboard(selectedWallet.address)}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Amount Confirmation */}
              <div className="flex items-center justify-between p-3 bg-card/30 rounded-lg border border-border/50">
                <span className="text-sm text-muted-foreground">Amount to Send:</span>
                <Badge variant="secondary" className="bg-gradient-primary text-lg py-1 px-3">
                  <DollarSign className="mr-1 h-4 w-4" />
                  {depositAmount}
                </Badge>
              </div>

              {/* Transaction Hash Input */}
              <div className="space-y-2">
                <Label htmlFor="tx-hash">Transaction Hash/ID</Label>
                <Input
                  id="tx-hash"
                  placeholder="Paste your transaction hash here..."
                  value={transactionHash}
                  onChange={(e) => setTransactionHash(e.target.value)}
                  className="font-mono text-sm"
                />
                <div className="text-xs text-muted-foreground">
                  This is the unique ID of your blockchain transaction
                </div>
              </div>

              <div className="flex space-x-3">
                <Button 
                  variant="outline"
                  className="flex-1"
                  onClick={() => setCurrentStep(1)}
                >
                  Back
                </Button>
                <Button 
                  className="flex-1 btn-neon"
                  onClick={handleSubmitDeposit}
                  disabled={loading || !transactionHash.trim()}
                >
                  {loading ? 'Submitting...' : 'Submit Deposit'}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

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

export default DepositForm;