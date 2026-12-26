import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import RequestWithdrawalPasswordDialog from "./RequestWithdrawalPasswordDialog";
import ChangeWithdrawalPasswordDialog from "./ChangeWithdrawalPasswordDialog";

interface WithdrawalPasswordDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  amount: number;
  platform: string;
  walletAddress: string;
}

export const WithdrawalPasswordDialog = ({
  isOpen,
  onClose,
  onSuccess,
  amount,
  platform,
  walletAddress,
}: WithdrawalPasswordDialogProps) => {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showRequest, setShowRequest] = useState(false);
  const [showChange, setShowChange] = useState(false);

  const reset = () => {
    setPassword("");
    setShowPassword(false);
  };

  const handleVerifyAndSubmit = async () => {
    if (!password.trim()) {
      toast({
        title: "Password required",
        description: "Please enter your withdrawal password.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      // Verify password
      const verify = await supabase.functions.invoke("verify-withdrawal-password", {
        body: { password: password.trim() },
      });
      const verifyData = verify.data as any;
      if (verify.error || verifyData?.error) {
        const msg = verifyData?.error || verify.error?.message || "Incorrect withdrawal password.";
        toast({ title: "Verification failed", description: msg, variant: "destructive" });
        return;
      }

      // Submit withdrawal
      const submit = await supabase.functions.invoke("request-withdrawal", {
        body: {
          amount,
          platform,
          walletAddress,
          withdrawal_password: password.trim(),
        },
      });
      const submitData = submit.data as any;
      if (submit.error || submitData?.error) {
        const msg = submitData?.error || submit.error?.message || "Failed to submit withdrawal.";
        toast({ title: "Withdrawal failed", description: msg, variant: "destructive" });
        return;
      }

      toast({
        title: "Withdrawal submitted",
        description: "Your withdrawal request has been submitted for review.",
      });
      reset();
      onSuccess();
      onClose();
    } catch (e: any) {
      toast({ title: "Request failed", description: e?.message || "Unexpected error.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (loading) return;
    reset();
    onClose();
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(v) => !v && handleClose()}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5" />
              Confirm Withdrawal
            </DialogTitle>
            <DialogDescription>
              Enter your withdrawal password to authorize this transaction.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm space-y-1">
              <div className="flex justify-between"><span className="text-muted-foreground">Amount</span><span className="font-semibold">${amount.toFixed(2)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Method</span><span className="font-medium uppercase">{platform}</span></div>
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">To</span><span className="font-mono text-xs truncate max-w-[60%]">{walletAddress}</span></div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="withdrawalPassword">Withdrawal Password</Label>
              <div className="relative">
                <Input
                  id="withdrawalPassword"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your withdrawal password"
                  className="pr-10"
                  autoComplete="off"
                  disabled={loading}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowPassword((s) => !s)}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Your withdrawal password is permanent but can be changed anytime from your settings.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <Button type="button" variant="link" size="sm" className="px-0 h-auto" onClick={() => setShowRequest(true)} disabled={loading}>
                Request Withdrawal Password
              </Button>
              <span className="text-muted-foreground">·</span>
              <Button type="button" variant="link" size="sm" className="px-0 h-auto" onClick={() => setShowChange(true)} disabled={loading}>
                Change Password
              </Button>
            </div>

            <div className="flex gap-3 pt-2">
              <Button onClick={handleVerifyAndSubmit} disabled={loading || !password.trim()} className="flex-1">
                {loading ? (<><Loader2 className="h-4 w-4 mr-2 animate-spin" />Submitting...</>) : "Confirm Withdrawal"}
              </Button>
              <Button variant="outline" onClick={handleClose} disabled={loading} className="flex-1">
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <RequestWithdrawalPasswordDialog open={showRequest} onOpenChange={setShowRequest} />
      <ChangeWithdrawalPasswordDialog open={showChange} onOpenChange={setShowChange} />
    </>
  );
};

export default WithdrawalPasswordDialog;
