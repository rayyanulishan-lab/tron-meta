import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { WithdrawalPasswordDialog } from "./WithdrawalPasswordDialog";
import { 
  ArrowUpRight, 
  DollarSign,
  CheckCircle,
  Clock,
  Wallet
} from "lucide-react";

interface WithdrawFormProps {
  userBalance: number;
  onWithdrawSubmitted: () => void;
}

const WithdrawForm = ({ userBalance, onWithdrawSubmitted }: WithdrawFormProps) => {
  const [withdrawalMethod, setWithdrawalMethod] = useState<'onchain' | 'binance' | ''>('');
  const [walletAddress, setWalletAddress] = useState<string>('');
  const [withdrawAmount, setWithdrawAmount] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);

  const quickAmounts = [50, 100, 250, 500, 1000];

  const handleQuickAmount = (amount: number) => {
    const maxAmount = Math.min(amount, userBalance);
    setWithdrawAmount(maxAmount.toString());
  };

  const handleSubmitWithdrawal = async () => {
    if (!withdrawalMethod || !walletAddress.trim() || !withdrawAmount) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields",
        variant: "destructive"
      });
      return;
    }

    const amount = parseFloat(withdrawAmount);
    if (amount < 10) {
      toast({
        title: "Amount Too Low",
        description: "Minimum withdrawal amount is $10",
        variant: "destructive"
      });
      return;
    }

    if (amount > userBalance) {
      toast({
        title: "Insufficient Balance",
        description: "Withdrawal amount exceeds your available balance",
        variant: "destructive"
      });
      return;
    }

    // Show password dialog for verification
    setShowPasswordDialog(true);
  };

  const handlePasswordSuccess = () => {
    setSubmitted(true);
    onWithdrawSubmitted();
  };

  if (submitted) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <Card className="card-neon">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 w-16 h-16 bg-gradient-primary rounded-full flex items-center justify-center">
              <CheckCircle className="h-8 w-8 text-white" />
            </div>
            <CardTitle className="text-2xl">Withdrawal Submitted Successfully!</CardTitle>
            <CardDescription>
              Your withdrawal request is now being reviewed by our team
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 bg-card/30 rounded-lg border border-border/50">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Amount:</span>
                  <div className="font-semibold">${withdrawAmount}</div>
                </div>
                <div>
                  <span className="text-muted-foreground">Method:</span>
                  <div className="font-semibold">{withdrawalMethod === 'onchain' ? 'On-Chain Withdrawal' : 'Binance Withdrawal'}</div>
                </div>
                <div className="col-span-2">
                  <span className="text-muted-foreground">
                    {withdrawalMethod === 'onchain' ? 'Wallet Address:' : 'Binance Email/ID:'}
                  </span>
                  <div className="font-mono text-xs break-all">{walletAddress}</div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center space-x-2 text-secondary">
              <Clock className="h-4 w-4" />
              <span className="text-sm">Processing time: 1-24 hours</span>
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
            <ArrowUpRight className="h-6 w-6 text-primary" />
            <span>Withdraw Funds</span>
          </CardTitle>
          <CardDescription>
            Request a withdrawal to your external wallet
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Available Balance */}
          <div className="flex items-center justify-between p-3 bg-card/30 rounded-lg border border-border/50">
            <span className="text-sm text-muted-foreground">Available Balance:</span>
            <Badge variant="secondary" className="bg-gradient-primary">
              <DollarSign className="mr-1 h-3 w-3" />
              ${userBalance.toFixed(2)}
            </Badge>
          </div>

          {/* Quick Amount Buttons */}
          <div>
            <Label className="text-base font-semibold">Quick Amounts</Label>
            <div className="grid grid-cols-5 gap-2 mt-2">
              {quickAmounts.map((amount) => (
                <Button
                  key={amount}
                  variant="outline"
                  size="sm"
                  onClick={() => handleQuickAmount(amount)}
                  disabled={userBalance < amount}
                  className="text-xs"
                >
                  ${amount}
                </Button>
              ))}
            </div>
          </div>

          {/* Withdrawal Amount */}
          <div className="space-y-2">
            <Label htmlFor="withdraw-amount">Withdrawal Amount (USD)</Label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="withdraw-amount"
                type="number"
                placeholder="0.00"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                className="pl-10 text-lg h-12"
                min="10"
                max={userBalance}
                step="0.01"
              />
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Min: $10.00</span>
              <span>Max: ${userBalance.toFixed(2)}</span>
            </div>
          </div>

          {/* Withdrawal Method Selection */}
          <div className="space-y-4">
            <Label>Withdrawal Method</Label>
            <div className="grid md:grid-cols-2 gap-4">
              <Button
                type="button"
                variant={withdrawalMethod === 'onchain' ? 'default' : 'outline'}
                className={`h-16 flex flex-col space-y-2 ${withdrawalMethod === 'onchain' ? 'btn-neon' : ''}`}
                onClick={() => setWithdrawalMethod('onchain')}
              >
                <Wallet className="h-5 w-5" />
                <span className="text-sm font-semibold">On-Chain Withdrawal</span>
              </Button>
              
              <Button
                type="button"
                variant={withdrawalMethod === 'binance' ? 'default' : 'outline'}
                className={`h-16 inline-flex items-center justify-center gap-3 ${
                  withdrawalMethod === 'binance' 
                    ? 'bg-black text-[#FCD535] border-black hover:bg-black/90' 
                    : 'bg-black text-[#FCD535] border-black hover:bg-black/90'
                }`}
                onClick={() => setWithdrawalMethod('binance')}
              >
                <img 
                  src="/lovable-uploads/f69604ab-8d17-4503-978f-81fd62e4e8a1.png" 
                  alt="Binance Logo" 
                  className="w-5 h-5 sm:w-6 sm:h-6"
                />
                <span className="text-sm font-semibold">Binance Withdrawal</span>
              </Button>
            </div>
          </div>

          {/* Address/ID Input */}
          {withdrawalMethod && (
            <div className="space-y-2">
              <Label htmlFor="wallet-address">
                {withdrawalMethod === 'onchain' ? 'Your TRC20 Wallet Address' : 'Binance Email or Binance ID'}
              </Label>
              <Input
                id="wallet-address"
                placeholder={
                  withdrawalMethod === 'onchain' 
                    ? "Enter your TRC20 wallet address..." 
                    : "Enter your Binance Email or Binance ID..."
                }
                value={walletAddress}
                onChange={(e) => setWalletAddress(e.target.value)}
                className={withdrawalMethod === 'onchain' ? 'font-mono text-sm' : 'text-sm'}
              />
              <div className="text-xs text-muted-foreground">
                {withdrawalMethod === 'onchain' 
                  ? 'Double-check your wallet address - incorrect addresses may result in lost funds'
                  : 'Enter the email address or ID associated with your Binance account'
                }
              </div>
            </div>
          )}

          {/* Warning Message */}
          <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
            <div className="flex items-start space-x-2">
              <div className="w-2 h-2 bg-yellow-500 rounded-full mt-2"></div>
              <div className="text-sm">
                <strong>Important:</strong> Withdrawals are processed manually by our team. 
                Please ensure your wallet address is correct and supports the currency you're withdrawing.
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <Button 
            className="w-full btn-neon h-11 text-sm sm:h-12 sm:text-base md:text-lg text-center"
            onClick={handleSubmitWithdrawal}
            disabled={loading || !withdrawalMethod || !walletAddress.trim() || !withdrawAmount || parseFloat(withdrawAmount || '0') < 10}
          >
            Proceed with Withdrawal
          </Button>
        </CardContent>
      </Card>

      {/* Withdrawal Password Dialog */}
      <WithdrawalPasswordDialog
        isOpen={showPasswordDialog}
        onClose={() => setShowPasswordDialog(false)}
        onSuccess={handlePasswordSuccess}
        amount={parseFloat(withdrawAmount) || 0}
        platform={withdrawalMethod}
        walletAddress={walletAddress.trim()}
      />
    </div>
  );
};

export default WithdrawForm;