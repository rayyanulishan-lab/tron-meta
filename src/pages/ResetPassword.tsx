import { useState, useEffect, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { toast } from "@/hooks/use-toast";
import { Lock, Eye, EyeOff, Loader2 } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";

const SMTP_SETTINGS_URL = "https://supabase.com/dashboard/project/ebpmqkrredevjzwughbp/auth/smtp";
const URL_CONFIG_URL = "https://supabase.com/dashboard/project/ebpmqkrredevjzwughbp/auth/url-configuration";

const ResetPassword = () => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isRecovery, setIsRecovery] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const recoveryDetected = useRef(false);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        recoveryDetected.current = true;
        setIsRecovery(true);
        setChecking(false);
      } else if (event === 'SIGNED_IN' && session && recoveryDetected.current) {
        setIsRecovery(true);
        setChecking(false);
      }
    });

    const hash = window.location.hash;
    const hashParams = new URLSearchParams(hash.replace('#', ''));
    const searchParams = new URLSearchParams(window.location.search);

    const hashType = hashParams.get('type');
    const queryType = searchParams.get('type');
    const tokenHash = searchParams.get('token_hash');
    const accessToken = hashParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token');
    const errorCode = hashParams.get('error_code') || searchParams.get('error_code');
    const errorDescription = hashParams.get('error_description') || searchParams.get('error_description');

    if (errorCode || errorDescription) {
      setError(decodeURIComponent(errorDescription || 'The reset link is invalid or has expired.').replace(/\+/g, ' '));
      setChecking(false);
      subscription.unsubscribe();
      return;
    }

    const isRecoveryType = hashType === 'recovery' || queryType === 'recovery';
    if (isRecoveryType) {
      recoveryDetected.current = true;
    }

    if (accessToken && refreshToken && isRecoveryType) {
      const checkSession = async () => {
        await new Promise(r => setTimeout(r, 500));
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          setIsRecovery(true);
        } else {
          setError('Could not restore session from the reset link. It may have expired.');
        }
        setChecking(false);
      };
      checkSession();
      return () => subscription.unsubscribe();
    }

    if (tokenHash && queryType === 'recovery') {
      supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: 'recovery',
      }).then(({ data, error: otpError }) => {
        if (otpError) {
          setError(`Reset link is invalid or expired: ${otpError.message}`);
        } else if (data.session) {
          setIsRecovery(true);
        } else {
          setError('Could not verify the reset link.');
        }
        setChecking(false);
      });
      return () => subscription.unsubscribe();
    }

    const fallbackCheck = async () => {
      await new Promise(r => setTimeout(r, 1500));
      if (!recoveryDetected.current) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session && isRecoveryType) {
          setIsRecovery(true);
        }
        setChecking(false);
      }
    };
    fallbackCheck();

    return () => subscription.unsubscribe();
  }, []);

  const handleResetPassword = async () => {
    if (newPassword.length < 6) {
      toast({
        title: "Password too short",
        description: "Password must be at least 6 characters.",
        variant: "destructive"
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        title: "Passwords don't match",
        description: "Please make sure both passwords match.",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;

      toast({
        title: "Password updated!",
        description: "Your password has been reset successfully. Redirecting to login..."
      });

      await supabase.auth.signOut();
      setTimeout(() => navigate('/auth'), 2000);
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center grid-lines p-4">
        <div className="w-full max-w-md text-center">
          <div className="flex items-center justify-center space-x-2 mb-6">
            <BrandLogo size={40} className="animate-pulse-neon" />
            <h1 className="text-3xl font-bold text-gradient">TRON Meta</h1>
          </div>
          <Card className="card-neon">
            <CardContent className="pt-6 space-y-4 flex flex-col items-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-muted-foreground">Verifying your reset link...</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (error || !isRecovery) {
    return (
      <div className="min-h-screen flex items-center justify-center grid-lines p-4">
        <div className="w-full max-w-md text-center">
          <div className="flex items-center justify-center space-x-2 mb-6">
            <BrandLogo size={40} className="animate-pulse-neon" />
            <h1 className="text-3xl font-bold text-gradient">TRON Meta</h1>
          </div>
          <Card className="card-neon">
            <CardContent className="pt-6 space-y-4">
              <p className="text-muted-foreground">
                {error || 'Invalid or expired password reset link. Please request a new one.'}
              </p>
              <div className="space-y-3">
                <Button onClick={() => navigate('/auth')} className="w-full btn-neon">
                  Go to Login
                </Button>
                <Button asChild variant="outline" className="w-full">
                  <a href={SMTP_SETTINGS_URL} target="_blank" rel="noreferrer">Open SMTP Settings</a>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center grid-lines p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <BrandLogo size={40} className="animate-pulse-neon" />
            <h1 className="text-3xl font-bold text-gradient">TRON Meta</h1>
          </div>
          <p className="text-muted-foreground">Set your new password</p>
        </div>

        <Card className="card-neon">
          <CardHeader>
            <CardTitle className="text-primary">Update Password</CardTitle>
            <CardDescription>Enter your new password below</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">New Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="input-neon pl-10 pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-new-password">Confirm Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="confirm-new-password"
                  type="password"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="input-neon pl-10"
                />
              </div>
            </div>
            <Button
              onClick={handleResetPassword}
              disabled={loading || !newPassword || !confirmPassword}
              className="w-full btn-neon"
              size="lg"
            >
              {loading ? "Updating..." : "Update Password"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ResetPassword;
