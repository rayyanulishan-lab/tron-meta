import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Shield, Eye, EyeOff, Key } from "lucide-react";

interface SecurityDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SecurityDialog = ({ open, onOpenChange }: SecurityDialogProps) => {
  const [loading, setLoading] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [withdrawalPasswordLoading, setWithdrawalPasswordLoading] = useState(false);

  const handleChangePassword = async () => {
    if (newPassword.length < 6) {
      toast({
        title: "Password too short",
        description: "Password must be at least 6 characters long.",
        variant: "destructive"
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        title: "Passwords don't match",
        description: "Please make sure both password fields match.",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) {
        toast({
          title: "Password update failed",
          description: error.message || "Unable to update password.",
          variant: "destructive"
        });
      } else {
        toast({
          title: "Password updated successfully",
          description: "Your password has been changed successfully."
        });
        handleCancel();
      }
    } catch (error) {
      toast({
        title: "Update failed",
        description: "An unexpected error occurred.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRequestWithdrawalPassword = async () => {
    setWithdrawalPasswordLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-withdrawal-password');
      
      if (error) throw error;

      toast({
        title: "Withdrawal password requested",
        description: "New withdrawal password has been generated. Our team will email it to your registered email."
      });
    } catch (error) {
      console.error('Error requesting withdrawal password:', error);
      toast({
        title: "Request failed",
        description: "Failed to request withdrawal password. Please try again.",
        variant: "destructive"
      });
    } finally {
      setWithdrawalPasswordLoading(false);
    }
  };

  const handleCancel = () => {
    setNewPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirmPassword(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Security Settings
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-6 pt-4">
          {/* Change Password Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium">Change Password</h3>
            <div className="space-y-2">
              <Label htmlFor="newPassword">New Password</Label>
            <div className="relative">
              <Input
                id="newPassword"
                type={showPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Re-enter Password</Label>
            <div className="relative">
              <Input
                id="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
          
            <div className="flex gap-3 pt-4">
              <Button 
                onClick={handleChangePassword}
                disabled={loading || !newPassword || !confirmPassword}
                className="flex-1"
              >
                {loading ? "Updating..." : "Update Password"}
              </Button>
              <Button 
                variant="outline" 
                onClick={handleCancel}
                disabled={loading}
                className="flex-1"
              >
                Cancel
              </Button>
            </div>
          </div>

          {/* Withdrawal Password Section */}
          <div className="space-y-4 border-t pt-6">
            <h3 className="text-lg font-medium flex items-center gap-2">
              <Key className="h-5 w-5" />
              Withdrawal Password
            </h3>
            <p className="text-sm text-muted-foreground">
              Request a withdrawal password to secure your fund withdrawals. A password will be generated and sent to your email by our admin <span className="font-bold text-primary">within 24 hours</span>.
            </p>
            <Button 
              onClick={handleRequestWithdrawalPassword}
              disabled={withdrawalPasswordLoading}
              variant="outline"
              className="w-full"
            >
              {withdrawalPasswordLoading ? "Requesting..." : "Request Withdrawal Password"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SecurityDialog;