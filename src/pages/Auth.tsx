import { useState, useEffect } from 'react';
import { supabase } from "@/integrations/supabase/client";
import { useNavigate, useSearchParams } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import AuthLoginForm from "@/components/auth/AuthLoginForm";
import AuthSignupFlow from "@/components/auth/AuthSignupFlow";

const Auth = () => {
  const [searchParams] = useSearchParams();
  const refFromUrl = searchParams.get('ref') || '';
  const [mode, setMode] = useState<'login' | 'signup'>(refFromUrl ? 'signup' : 'login');
  const [googlePendingSession, setGooglePendingSession] = useState<any>(null);
  const navigate = useNavigate();

  const handleSwitchToLogin = async () => {
    if (googlePendingSession) {
      await supabase.auth.signOut();
      setGooglePendingSession(null);
    }

    setMode('login');
  };

  useEffect(() => {
    const checkAndRedirect = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setGooglePendingSession(null);
        return;
      }

      await supabase.rpc('bootstrap_profile');

      const isOAuth = session.user.app_metadata?.provider === 'google' ||
                      session.user.identities?.some((i: any) => i.provider === 'google');

      if (isOAuth) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('username, phone')
          .eq('user_id', session.user.id)
          .maybeSingle();

        if (!profile?.username || !profile?.phone) {
          setGooglePendingSession(session);
          setMode('signup');
          return;
        }
      }

      setGooglePendingSession(null);
      navigate('/dashboard');
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        checkAndRedirect();
      }
    });

    checkAndRedirect();

    return () => subscription.unsubscribe();
  }, [navigate]);

  return (
    <div className="min-h-screen bg-[#0b0b0f] flex flex-col">
      {mode === 'login' && (
        <div className="flex-1 flex flex-col items-center justify-center pt-12 pb-6">
          <div className="flex items-center space-x-2 mb-2">
            <BrandLogo size={48} className="animate-pulse-neon" />
          </div>
          <h1 className="text-3xl font-bold text-white tracking-wide">
            TRON <span className="text-primary">Meta</span>
          </h1>
        </div>
      )}

      <div className={`bg-[#14141a] px-6 pb-8 flex flex-col ${mode === 'login' ? 'rounded-t-3xl pt-6 min-h-[60vh]' : 'rounded-t-3xl pt-4 min-h-screen'}`}>
        {mode === 'login' ? (
          <AuthLoginForm onSwitchToSignup={() => setMode('signup')} />
        ) : (
          <AuthSignupFlow
            refCode={refFromUrl}
            onSwitchToLogin={handleSwitchToLogin}
            googlePendingSession={googlePendingSession}
          />
        )}

        <div className="text-center mt-6 pt-4 border-t border-white/5">
          <button
            onClick={() => navigate('/landing')}
            className="text-xs text-muted-foreground hover:text-primary transition-colors"
          >
            About Tron Meta →
          </button>
        </div>
      </div>
    </div>
  );
};

export default Auth;
