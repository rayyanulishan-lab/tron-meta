import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useNavigate } from "react-router-dom";
import { toast } from "@/hooks/use-toast";
import { Mail, Lock, Eye, EyeOff, ArrowLeft } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

// Always redirect back to the origin the user is actually on (preview, localhost or
// production). Hardcoding VITE_APP_URL sent every auth email to the live domain.
const getAppUrl = () => window.location.origin;

interface Props {
  onSwitchToSignup: () => void;
}

const AuthLoginForm = ({ onSwitchToSignup }: Props) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const navigate = useNavigate();

  const handleSignIn = async () => {
    if (!email || !password) {
      toast({ title: "Error", description: "Please fill in all fields", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      navigate('/dashboard');
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!resetEmail) {
      toast({ title: "Error", description: "Please enter your email", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
        redirectTo: `${getAppUrl()}/update-password`,
      });
      if (error) throw error;
      toast({ title: "Reset Email Sent!", description: "Check your inbox for password reset instructions." });
      setShowForgotPassword(false);
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      const result = await lovable.auth.signInWithOAuth('google', {
        redirect_uri: `${window.location.origin}/auth`,
      });
      if (result.error) throw result.error;
      if (result.redirected) return;
      navigate('/dashboard');
    } catch (error: any) {
      toast({ title: "Error", description: error?.message || "Google sign-in failed. Please try again.", variant: "destructive" });
    }
  };

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <ArrowLeft className="h-5 w-5 text-white/60 cursor-pointer hover:text-white transition-colors" onClick={() => navigate('/')} />
        <button
          onClick={onSwitchToSignup}
          className="text-primary font-semibold text-sm hover:text-primary/80 transition-colors"
        >
          Sign Up
        </button>
      </div>

      <h2 className="text-xl font-bold text-white mb-1">Log in to your account</h2>
      <p className="text-white/30 text-xs mb-5">Email</p>

      <div className="space-y-4 mb-4">
        <div className="relative">
          <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-white/30" />
          <Input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="bg-[#1e1e28] border-white/5 text-white placeholder:text-white/30 pl-10 h-12 rounded-xl focus:ring-primary/40"
          />
        </div>

        <div className="relative">
          <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-white/30" />
          <Input
            type={showPassword ? "text" : "password"}
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="bg-[#1e1e28] border-white/5 text-white placeholder:text-white/30 pl-10 pr-10 h-12 rounded-xl focus:ring-primary/40"
          />
          <button
            type="button"
            className="absolute right-3 top-3.5 text-white/30 hover:text-white/60 transition-colors"
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <div className="text-right mb-6">
        <button
          onClick={() => setShowForgotPassword(true)}
          className="text-sm text-accent hover:text-accent/80 transition-colors"
        >
          Having trouble logging in?
        </button>
      </div>

      <Button
        onClick={handleSignIn}
        disabled={loading}
        className="w-full h-12 rounded-xl bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-primary-foreground font-semibold text-base transition-all"
      >
        {loading ? "Logging in..." : "Login Now"}
      </Button>

      <div className="flex items-center gap-3 my-6">
        <div className="flex-1 h-px bg-white/10" />
        <span className="text-xs text-white/30">Or go with</span>
        <div className="flex-1 h-px bg-white/10" />
      </div>

      <button
        onClick={handleGoogleSignIn}
        className="w-auto mx-auto flex items-center gap-2 px-6 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-white text-sm font-medium transition-all"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
        </svg>
        Google
      </button>

      <Dialog open={showForgotPassword} onOpenChange={setShowForgotPassword}>
        <DialogContent className="bg-[#14141a] border-white/10">
          <DialogHeader>
            <DialogTitle className="text-primary">Reset Password</DialogTitle>
            <DialogDescription className="text-white/50">
              Enter your email and we'll send you a reset link.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-white/30" />
              <Input
                type="email"
                placeholder="Enter your email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                className="bg-[#1e1e28] border-white/5 text-white placeholder:text-white/30 pl-10 h-12 rounded-xl"
              />
            </div>
            <Button
              onClick={handleForgotPassword}
              disabled={loading || !resetEmail}
              className="w-full h-11 rounded-xl bg-gradient-to-r from-primary to-accent text-primary-foreground font-semibold"
            >
              {loading ? "Sending..." : "Send Reset Link"}
            </Button>
            <Button
              variant="ghost"
              onClick={() => setShowForgotPassword(false)}
              className="w-full text-white/50"
            >
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default AuthLoginForm;
