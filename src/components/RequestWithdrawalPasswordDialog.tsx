import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { KeyRound } from "lucide-react";

interface RequestWithdrawalPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const RequestWithdrawalPasswordDialog = ({ open, onOpenChange }: RequestWithdrawalPasswordDialogProps) => {
  const [loading, setLoading] = useState(false);

  const handleRequest = async () => {
    setLoading(true);
    try {
      const { error } = await supabase.functions.invoke("generate-withdrawal-password");
      if (error) throw error;
      toast({
        title: "Withdrawal password requested",
        description: "Our team will email your new withdrawal password within 24 hours.",
      });
      onOpenChange(false);
    } catch (e: any) {
      toast({
        title: "Request failed",
        description: e?.message || "Failed to request withdrawal password.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5" />
            Withdrawal Password
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-4">
          <p className="text-sm text-muted-foreground leading-relaxed">
            Request a withdrawal password to secure your fund withdrawals. A password will be generated and sent to your email by our admin{" "}
            <span className="font-bold text-primary">within 24 hours</span>.
          </p>
          <Button onClick={handleRequest} disabled={loading} className="w-full">
            {loading ? "Requesting..." : "Request Withdrawal Password"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default RequestWithdrawalPasswordDialog;
