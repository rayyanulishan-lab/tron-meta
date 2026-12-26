import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";

interface ChangeWithdrawalPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ChangeWithdrawalPasswordDialog = ({ open, onOpenChange }: ChangeWithdrawalPasswordDialogProps) => {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [loading, setLoading] = useState(false);

  const reset = () => {
    setOldPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setShowOld(false);
    setShowNew(false);
  };

  const handleSubmit = async () => {
    if (!oldPassword || !newPassword) {
      toast({ title: "All fields required", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Passwords do not match", variant: "destructive" });
      return;
    }
    if (!/^[A-Za-z0-9]{6,32}$/.test(newPassword)) {
      toast({
        title: "Invalid password",
        description: "Password must be 6-32 alphanumeric characters.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("change-withdrawal-password", {
        body: { oldPassword, newPassword },
      });
      const d = data as any;
      if (error || d?.error) {
        toast({
          title: "Failed to change password",
          description: d?.error || error?.message || "Please try again.",
          variant: "destructive",
        });
        return;
      }
      toast({
        title: "Password updated",
        description: "Your withdrawal password has been changed.",
      });
      reset();
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "Failed", description: e?.message || "Unexpected error.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (loading) return;
    reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5" />
            Change Withdrawal Password
          </DialogTitle>
          <DialogDescription>
            Enter your current withdrawal password and choose a new one.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label htmlFor="oldPwd">Current Password</Label>
            <div className="relative">
              <Input
                id="oldPwd"
                type={showOld ? "text" : "password"}
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className="pr-10"
                disabled={loading}
                autoComplete="off"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-0 top-0 h-full px-3"
                onClick={() => setShowOld((s) => !s)}
                tabIndex={-1}
              >
                {showOld ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="newPwd">New Password</Label>
            <div className="relative">
              <Input
                id="newPwd"
                type={showNew ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="6-32 alphanumeric characters"
                className="pr-10"
                disabled={loading}
                autoComplete="off"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-0 top-0 h-full px-3"
                onClick={() => setShowNew((s) => !s)}
                tabIndex={-1}
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPwd">Confirm New Password</Label>
            <Input
              id="confirmPwd"
              type={showNew ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={loading}
              autoComplete="off"
            />
          </div>

          <p className="text-xs text-muted-foreground">
            Your withdrawal password is permanent but can be changed anytime from your settings.
          </p>

          <div className="flex gap-3 pt-2">
            <Button onClick={handleSubmit} disabled={loading} className="flex-1">
              {loading ? (<><Loader2 className="h-4 w-4 mr-2 animate-spin" />Updating...</>) : "Update Password"}
            </Button>
            <Button variant="outline" onClick={handleClose} disabled={loading} className="flex-1">
              Cancel
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ChangeWithdrawalPasswordDialog;
