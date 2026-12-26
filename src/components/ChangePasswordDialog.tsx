import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Lock, Eye, EyeOff } from "lucide-react";

interface ChangePasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ChangePasswordDialog = ({ open, onOpenChange }: ChangePasswordDialogProps) => {
  const [loading, setLoading] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const reset = () => {
    setOldPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setShowOld(false);
    setShowNew(false);
    setShowConfirm(false);
  };

  const handleChangePassword = async () => {
    if (!oldPassword) {
      toast({ title: "Old password required", description: "Please enter your current password.", variant: "destructive" });
      return;
    }
    if (newPassword.length < 6) {
      toast({ title: "Password too short", description: "New password must be at least 6 characters.", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Passwords don't match", description: "Re-entered password does not match.", variant: "destructive" });
      return;
    }
    if (oldPassword === newPassword) {
      toast({ title: "Choose a different password", description: "New password must differ from old password.", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("change-password", {
        body: { oldPassword, newPassword },
      });
      if (error || (data && (data as any).error)) {
        const msg = (data as any)?.error || error?.message || "Failed to update password.";
        toast({ title: "Update failed", description: msg, variant: "destructive" });
      } else {
        toast({ title: "Password updated", description: "Your password has been changed successfully." });
        reset();
        onOpenChange(false);
      }
    } catch (e: any) {
      toast({ title: "Update failed", description: e?.message || "Unexpected error.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setForgotLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.email) {
        toast({ title: "No email on file", description: "Please contact support.", variant: "destructive" });
        return;
      }
      const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        toast({ title: "Could not send email", description: error.message, variant: "destructive" });
      } else {
        toast({
          title: "Reset link sent",
          description: "Check your email for a secure link to set a new password.",
        });
        onOpenChange(false);
      }
    } catch (e: any) {
      toast({ title: "Request failed", description: e?.message || "Unexpected error.", variant: "destructive" });
    } finally {
      setForgotLoading(false);
    }
  };

  const handleCancel = () => {
    reset();
    onOpenChange(false);
  };

  const PwInput = ({
    id, value, setValue, show, setShow, placeholder,
  }: {
    id: string; value: string; setValue: (v: string) => void;
    show: boolean; setShow: (v: boolean) => void; placeholder: string;
  }) => (
    <div className="relative">
      <Input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="pr-10"
        autoComplete="new-password"
      />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
        onClick={() => setShow(!show)}
        tabIndex={-1}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </Button>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5" />
            Change Password
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="oldPassword">Old Password</Label>
            <PwInput id="oldPassword" value={oldPassword} setValue={setOldPassword} show={showOld} setShow={setShowOld} placeholder="Enter old password" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="newPassword">New Password</Label>
            <PwInput id="newPassword" value={newPassword} setValue={setNewPassword} show={showNew} setShow={setShowNew} placeholder="Enter new password" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Re-enter New Password</Label>
            <PwInput id="confirmPassword" value={confirmPassword} setValue={setConfirmPassword} show={showConfirm} setShow={setShowConfirm} placeholder="Confirm new password" />
          </div>

          <div className="text-right">
            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={forgotLoading}
              className="text-xs font-medium text-primary hover:underline disabled:opacity-60"
            >
              {forgotLoading ? "Sending link..." : "Forgot Password?"}
            </button>
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              onClick={handleChangePassword}
              disabled={loading || !oldPassword || !newPassword || !confirmPassword}
              className="flex-1"
            >
              {loading ? "Updating..." : "Update Password"}
            </Button>
            <Button variant="outline" onClick={handleCancel} disabled={loading} className="flex-1">
              Cancel
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ChangePasswordDialog;
