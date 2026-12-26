import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import ProfileDialog from '@/components/ProfileDialog';
import ChangePasswordDialog from '@/components/ChangePasswordDialog';
import RequestWithdrawalPasswordDialog from '@/components/RequestWithdrawalPasswordDialog';
import JoinUsSection from '@/components/JoinUsSection';
import SupportSection from '@/components/SupportSection';
import { useContactInfo } from '@/hooks/useContactInfo';
import {
  ArrowLeft, User, Shield, Wallet, Bot, TrendingUp, History,
  MessageSquare, UserPlus, Headphones, LogOut, ChevronRight,
  Lock, KeyRound, Download, ChevronDown, Trophy, BadgeCheck, Copy,
  Palette, Sun, Moon, Gift,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface ProfileData {
  id: string;
  user_id: string;
  balance: number;
  ref_code: string;
  role: string;
  email?: string;
  username?: string;
  full_name?: string;
  avatar_url?: string | null;
  avatar_updated_at?: string | null;
  kyc_status?: 'unverified' | 'pending' | 'verified' | 'rejected';
  uid?: string | null;
}

type ThemeMode = 'light' | 'dark';

const maskEmail = (email?: string | null) => {
  if (!email) return '';
  const [name, domain] = email.split('@');
  if (!domain) return email;
  const visible = name.slice(0, 3);
  return `${visible}${'*'.repeat(Math.max(name.length - 3, 1))}@${'*'.repeat(Math.min(domain.length, 4))}`;
};

const isStandalone = () => {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true
  );
};

const Profile = () => {
  const navigate = useNavigate();
  const { contactInfo } = useContactInfo();
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [changePwOpen, setChangePwOpen] = useState(false);
  const [withdrawalPwOpen, setWithdrawalPwOpen] = useState(false);
  const [joinUsOpen, setJoinUsOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [securityExpanded, setSecurityExpanded] = useState(false);
  const [themeExpanded, setThemeExpanded] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() =>
    window.localStorage.getItem('tron-meta-theme') === 'light' ? 'light' : 'dark'
  );
  const [installAvailable, setInstallAvailable] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { navigate('/auth'); return; }
      setUser(user);
      const { data: prof } = await (supabase as any)
        .from('profiles').select('*').eq('user_id', user.id).single();
      if (prof) setProfile(prof);
    };
    load();
  }, [navigate]);

  useEffect(() => {
    const updateInstallable = () => {
      const hasPrompt = !!(window as any).__deferredInstallPrompt;
      setInstallAvailable(hasPrompt && !isStandalone());
    };
    updateInstallable();
    window.addEventListener('installpromptready', updateInstallable);
    window.addEventListener('appinstalled-cleared', updateInstallable);
    return () => {
      window.removeEventListener('installpromptready', updateInstallable);
      window.removeEventListener('appinstalled-cleared', updateInstallable);
    };
  }, []);

  const handleInstallApp = async () => {
    const prompt: any = (window as any).__deferredInstallPrompt;
    if (!prompt) return;
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch (e) {
      console.error('Install prompt failed', e);
    } finally {
      (window as any).__deferredInstallPrompt = null;
      setInstallAvailable(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };

  const changeTheme = (nextTheme: ThemeMode) => {
    document.documentElement.classList.remove('light', 'dark');
    document.documentElement.classList.add(nextTheme);
    document.documentElement.style.colorScheme = nextTheme;
    window.localStorage.setItem('tron-meta-theme', nextTheme);
    setTheme(nextTheme);
    toast.success(`${nextTheme === 'light' ? 'Light' : 'Dark'} theme applied`);
  };

  const handleWhatsApp = () => {
    const num = contactInfo?.whatsapp_number || '+1 (971)427-9817';
    window.open(`https://wa.me/${num.replace(/[^\d+]/g, '')}`, '_blank');
  };

  const displayName = profile?.username || profile?.full_name || (user?.email ? user.email.split('@')[0] : 'User');
  const masked = maskEmail(user?.email);
  const uid = profile?.uid || '';

  const copyUid = async () => {
    if (!uid) return;
    try {
      await navigator.clipboard.writeText(uid);
      toast.success('UID copied');
    } catch {
      toast.error('Could not copy UID');
    }
  };


  // Section: list rows
  const accountRows = [
    { icon: User, label: 'Profile', onClick: () => setProfileDialogOpen(true) },
    {
      icon: Shield,
      label: 'Security',
      onClick: () => setSecurityExpanded((v) => !v),
      isExpandable: true,
      expanded: securityExpanded,
    },
    { icon: BadgeCheck, label: 'Identity Verification (KYC)', onClick: () => navigate('/kyc') },
    { icon: Wallet, label: 'Wallet', onClick: () => navigate('/wallet') },
    { icon: Bot, label: 'AI Trade', onClick: () => navigate('/bot-trade') },
    { icon: TrendingUp, label: 'Active Investment', onClick: () => navigate('/active-investment') },
    { icon: Trophy, label: 'Rewards Hub', onClick: () => navigate('/events') },
    { icon: Gift, label: 'Referral System', onClick: () => navigate('/referral-system') },
    { icon: History, label: 'Activity History', onClick: () => navigate('/user-activity-history') },
    {
      icon: Palette,
      label: 'Change Theme',
      onClick: () => setThemeExpanded((value) => !value),
      isExpandable: true,
      expanded: themeExpanded,
    },
  ];

  const supportRows = [
    { icon: MessageSquare, label: 'WhatsApp Support', onClick: handleWhatsApp },
    { icon: UserPlus, label: 'Join Us', onClick: () => setJoinUsOpen(true) },
    { icon: Headphones, label: '24H Support', onClick: () => setSupportOpen(true) },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground pb-12">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-background/95 backdrop-blur-md">
        <div className="flex items-center justify-between px-4 py-3 max-w-2xl mx-auto">
          <button
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-muted/40 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="w-9 h-9" />
        </div>
      </header>

      <main className="px-4 max-w-2xl mx-auto space-y-4">
        {/* Identity Block */}
        <section className="flex items-center gap-4 pt-2 pb-4">
          <button
            type="button"
            onClick={() => setProfileDialogOpen(true)}
            aria-label="Edit profile picture"
            className="w-16 h-16 rounded-full bg-muted flex items-center justify-center overflow-hidden border border-border shrink-0"
          >
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <User className="h-8 w-8 text-muted-foreground" />
            )}
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold text-foreground truncate">{masked || displayName}</h1>
            <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
              <span className="font-mono">UID: {uid || '—'}</span>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={!uid} onClick={copyUid} aria-label="Copy UID" title="Copy UID"><Copy className="h-3.5 w-3.5" /></Button>
              <span className="text-border">|</span>
              <span className="truncate">@{displayName}</span>
            </div>
            <div className="flex items-center gap-2 mt-2">
              {(() => {
                const s = profile?.kyc_status ?? 'unverified';
                const map: Record<string, { text: string; cls: string }> = {
                  verified: { text: '✓ Verified', cls: 'bg-green-500/15 text-green-400' },
                  pending: { text: 'Verification pending', cls: 'bg-amber-500/15 text-amber-400' },
                   info_requested: { text: 'More information needed', cls: 'bg-amber-500/15 text-amber-400' },
                  rejected: { text: 'Verification rejected', cls: 'bg-destructive/15 text-destructive' },
                  unverified: { text: 'Not verified', cls: 'bg-muted/60 text-muted-foreground' },
                };
                const b = map[s] ?? map.unverified;
                return (
                  <button
                    onClick={() => navigate('/kyc')}
                    className={`inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full ${b.cls}`}
                  >
                    {b.text}
                  </button>
                );
              })()}
              {profile?.role === 'admin' && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full bg-primary/15 text-primary">
                  Admin
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Account Card */}
        <section className="bg-card border border-border rounded-2xl overflow-hidden">
          {accountRows.map((row, idx) => {
            const Icon = row.icon;
            const isLast = idx === accountRows.length - 1;
            return (
              <div key={row.label}>
                <button
                  onClick={row.onClick}
                  className={`w-full flex items-center gap-3 px-4 py-4 hover:bg-muted/40 transition-colors text-left ${
                    !isLast ? 'border-b border-border/50' : ''
                  }`}
                >
                  <Icon className="h-5 w-5 text-muted-foreground shrink-0" />
                  <span className="flex-1 text-[15px] font-medium text-foreground">{row.label}</span>
                  {row.isExpandable ? (
                    <ChevronDown
                      className={`h-4 w-4 text-muted-foreground transition-transform ${
                        row.expanded ? 'rotate-180' : ''
                      }`}
                    />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>

                {/* Security expanded sub-options */}
                {row.label === 'Security' && securityExpanded && (
                  <div className="bg-muted/20 border-b border-border/50">
                    <button
                      onClick={() => setChangePwOpen(true)}
                      className="w-full flex items-center gap-3 pl-12 pr-4 py-3.5 hover:bg-muted/40 transition-colors text-left border-b border-border/30"
                    >
                      <Lock className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span className="flex-1 text-sm text-foreground">Change Password</span>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </button>
                    <button
                      onClick={() => setWithdrawalPwOpen(true)}
                      className="w-full flex items-center gap-3 pl-12 pr-4 py-3.5 hover:bg-muted/40 transition-colors text-left"
                    >
                      <KeyRound className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span className="flex-1 text-sm text-foreground">Withdrawal Password</span>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </button>
                  </div>
                )}

                {row.label === 'Change Theme' && themeExpanded && (
                  <div className="grid grid-cols-2 gap-3 bg-muted/20 border-b border-border/50 px-4 py-4">
                    <Button
                      type="button"
                      variant={theme === 'light' ? 'default' : 'outline'}
                      onClick={() => changeTheme('light')}
                      className="h-12 justify-start gap-2"
                      aria-pressed={theme === 'light'}
                    >
                      <Sun className="h-4 w-4" />
                      Light
                    </Button>
                    <Button
                      type="button"
                      variant={theme === 'dark' ? 'default' : 'outline'}
                      onClick={() => changeTheme('dark')}
                      className="h-12 justify-start gap-2"
                      aria-pressed={theme === 'dark'}
                    >
                      <Moon className="h-4 w-4" />
                      Dark
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </section>

        {/* Support Card */}
        <section className="bg-card border border-border rounded-2xl overflow-hidden">
          {supportRows.map((row, idx) => {
            const Icon = row.icon;
            const isLast = idx === supportRows.length - 1;
            return (
              <button
                key={row.label}
                onClick={row.onClick}
                className={`w-full flex items-center gap-3 px-4 py-4 hover:bg-muted/40 transition-colors text-left ${
                  !isLast ? 'border-b border-border/50' : ''
                }`}
              >
                <Icon className="h-5 w-5 text-muted-foreground shrink-0" />
                <span className="flex-1 text-[15px] font-medium text-foreground">{row.label}</span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </button>
            );
          })}
        </section>

        {/* Install App Card (Chrome only, when prompt available) */}
        {installAvailable && (
          <section className="bg-card border border-border rounded-2xl overflow-hidden">
            <button
              onClick={handleInstallApp}
              className="w-full flex items-center gap-3 px-4 py-4 hover:bg-muted/40 transition-colors text-left"
            >
              <Download className="h-5 w-5 text-primary shrink-0" />
              <div className="flex-1">
                <p className="text-[15px] font-medium text-foreground">Install App</p>
                <p className="text-xs text-muted-foreground mt-0.5">Add Tron Meta to your home screen</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>
          </section>
        )}

        {/* Sign Out Card */}
        <section className="bg-card border border-border rounded-2xl overflow-hidden">
          <button
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-4 py-4 hover:bg-destructive/10 transition-colors text-left"
          >
            <LogOut className="h-5 w-5 text-destructive shrink-0" />
            <span className="flex-1 text-[15px] font-medium text-destructive">Sign Out</span>
          </button>
        </section>
      </main>

      <ProfileDialog
        open={profileDialogOpen}
        onOpenChange={setProfileDialogOpen}
        user={user}
        profile={profile as any}
        onProfileUpdated={() => {
          // refresh
          if (user?.id) {
            (supabase as any).from('profiles').select('*').eq('user_id', user.id).single()
              .then(({ data }: any) => data && setProfile(data));
          }
        }}
      />
      <ChangePasswordDialog open={changePwOpen} onOpenChange={setChangePwOpen} />
      <RequestWithdrawalPasswordDialog open={withdrawalPwOpen} onOpenChange={setWithdrawalPwOpen} />
      <JoinUsSection isOpen={joinUsOpen} onClose={() => setJoinUsOpen(false)} />
      <SupportSection isOpen={supportOpen} onClose={() => setSupportOpen(false)} />
    </div>
  );
};

export default Profile;
