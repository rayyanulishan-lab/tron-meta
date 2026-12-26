import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useNavigate } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import ReferralStatus from "@/components/ReferralStatus";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Users, DollarSign, Share2, Trophy, Copy, Link, ExternalLink } from "lucide-react";

const APP_URL = import.meta.env.VITE_APP_URL || 'https://tronmeta.site';

const ReferralSystem = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<any>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = "Referral System | TRON Meta";
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      setIsLoggedIn(true);
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', session.user.id)
        .single();
      if (data) setProfile(data);
    }
    setLoading(false);
  };

  const referralLink = profile?.ref_code
    ? `${APP_URL}/register?ref=${profile.ref_code}`
    : '';

  const copyLink = () => {
    if (referralLink) {
      navigator.clipboard.writeText(referralLink);
      toast({ title: "Copied!", description: "Referral link copied to clipboard" });
    }
  };

  const copyCode = () => {
    if (profile?.ref_code) {
      navigator.clipboard.writeText(profile.ref_code);
      toast({ title: "Copied!", description: "Referral code copied to clipboard" });
    }
  };

  const handleShare = async () => {
    if (!referralLink) return;
    const shareData = {
      title: 'Join TRON Meta',
      text: `Join TRON Meta using my referral link and earn together! Sign up here:`,
      url: referralLink,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        // Fallback: copy link
        navigator.clipboard.writeText(`${shareData.text} ${referralLink}`);
        toast({ title: "Link copied!", description: "Share it with your friends" });
      }
    } catch {
      // User cancelled share
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-3 sm:px-4 py-3 flex justify-between items-center">
          <div className="flex items-center space-x-2 min-w-0">
            <BrandLogo size={24} className="cursor-pointer" title="TRON Meta" />
          </div>
          <Button onClick={() => navigate(isLoggedIn ? '/dashboard' : '/auth')} className="btn-neon text-xs sm:text-sm shrink-0">
            {isLoggedIn ? 'Dashboard' : 'Get Started'}
          </Button>
        </div>
      </nav>

      {/* Main Content */}
      <main className="container mx-auto px-3 sm:px-4 py-6 sm:py-16">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-2xl sm:text-4xl md:text-5xl font-bold text-gradient mb-6 sm:mb-8">Referral System</h1>

          {/* Referral Link Section - for logged in users */}
          {isLoggedIn && profile ? (
            <Card className="card-neon mb-6 sm:mb-8 border-primary/30">
              <CardHeader className="px-4 sm:px-6 pb-2 sm:pb-4">
                <CardTitle className="flex items-center gap-2 text-primary text-base sm:text-lg">
                  <Link className="h-4 w-4 sm:h-5 sm:w-5" />
                  Your Referral Link
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 sm:px-6 space-y-4">
                {/* Referral Link */}
                <div>
                  <label className="text-xs sm:text-sm text-muted-foreground mb-1 block">Share this link to earn 5% on every deposit</label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      readOnly
                      value={referralLink}
                      className="input-neon font-mono text-xs sm:text-sm bg-muted/30 w-full"
                    />
                    <Button onClick={copyLink} className="btn-neon shrink-0 w-full sm:w-auto h-10">
                      <Copy className="h-4 w-4 mr-1" /> Copy
                    </Button>
                  </div>
                </div>

                {/* Referral Code */}
                <div>
                  <label className="text-xs sm:text-sm text-muted-foreground mb-1 block">Your Referral Code</label>
                  <div className="flex gap-2">
                    <Input
                      readOnly
                      value={profile.ref_code || ''}
                      className="input-neon font-mono text-xs sm:text-sm bg-muted/30 max-w-[160px] sm:max-w-[200px]"
                    />
                    <Button variant="outline" onClick={copyCode} className="shrink-0 h-10 w-10">
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Share Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                  <Button onClick={handleShare} className="h-12 text-sm font-semibold bg-destructive hover:bg-destructive/90 text-destructive-foreground w-full">
                    <Share2 className="h-4 w-4 shrink-0" />
                    <span className="truncate">Share with Friends</span>
                  </Button>
                  <Button
                    className="h-12 text-sm font-semibold text-white w-full"
                    style={{ backgroundColor: '#25D366' }}
                    onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Join TRON Meta! ${referralLink}`)}`, '_blank')}
                  >
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                    <span>WhatsApp</span>
                  </Button>
                  <Button
                    className="h-12 text-sm font-semibold text-white w-full"
                    style={{ backgroundColor: '#0088CC' }}
                    onClick={() => window.open(`https://t.me/share/url?url=${encodeURIComponent(referralLink)}&text=${encodeURIComponent('Join TRON Meta!')}`, '_blank')}
                  >
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="currentColor"><path d="M11.944 0A12 12 0 000 12a12 12 0 0012 12 12 12 0 0012-12A12 12 0 0012 0h-.056zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 01.171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
                    <span>Telegram</span>
                  </Button>
                </div>

                <p className="text-[11px] sm:text-xs text-muted-foreground pt-2">
                  Anyone who signs up using your link will be automatically connected to you as a referral.
                </p>
              </CardContent>
            </Card>
          ) : !loading ? (
            <Card className="card-neon mb-6 sm:mb-8 border-primary/30">
              <CardContent className="p-6 sm:p-8 text-center">
                <Link className="h-8 w-8 sm:h-10 sm:w-10 text-primary mx-auto mb-4" />
                <h3 className="text-lg sm:text-xl font-semibold mb-2">Get Your Referral Link</h3>
                <p className="text-sm text-muted-foreground mb-4">Sign in to access your unique referral link and start earning commissions.</p>
                <Button onClick={() => navigate('/auth')} className="btn-neon">
                  Sign In / Register
                </Button>
              </CardContent>
            </Card>
          ) : null}

          {/* Referral Stats - for logged in users */}
          {isLoggedIn && profile && (
            <div className="mb-6 sm:mb-8">
              <ReferralStatus
                profile={profile}
                referredCount={0}
                commissionEarned={0}
                totalDeposited={0}
              />
            </div>
          )}

          {/* Description */}
          <Card className="card-neon mb-8 sm:mb-12">
            <CardContent className="p-5 sm:p-8">
              <p className="text-base sm:text-xl text-muted-foreground leading-relaxed mb-4 sm:mb-6">
                Invite your friends and earn 5% referral bonus on their deposits. Track your referrals and commissions directly from your dashboard.
              </p>
              <p className="text-sm sm:text-lg text-muted-foreground leading-relaxed">
                Our referral program is designed to reward you for sharing the TRON Meta platform. Every time someone you refer makes a deposit, you automatically receive 5% of that deposit amount as a bonus in your account.
              </p>
            </CardContent>
          </Card>

          {/* Feature Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 mb-8 sm:mb-12">
            <Card className="card-neon">
              <CardHeader className="p-3 sm:p-6 pb-1 sm:pb-2">
                <Users className="h-6 w-6 sm:h-8 sm:w-8 text-primary mb-1 sm:mb-2" />
                <CardTitle className="text-sm sm:text-base">Easy Sharing</CardTitle>
              </CardHeader>
              <CardContent className="p-3 sm:p-6 pt-0 sm:pt-0">
                <p className="text-xs sm:text-sm text-muted-foreground">Share your unique referral link with friends and family.</p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader className="p-3 sm:p-6 pb-1 sm:pb-2">
                <DollarSign className="h-6 w-6 sm:h-8 sm:w-8 text-secondary mb-1 sm:mb-2" />
                <CardTitle className="text-sm sm:text-base">5% Commission</CardTitle>
              </CardHeader>
              <CardContent className="p-3 sm:p-6 pt-0 sm:pt-0">
                <p className="text-xs sm:text-sm text-muted-foreground">Earn 5% bonus on every deposit made by your referrals.</p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader className="p-3 sm:p-6 pb-1 sm:pb-2">
                <Share2 className="h-6 w-6 sm:h-8 sm:w-8 text-accent mb-1 sm:mb-2" />
                <CardTitle className="text-sm sm:text-base">Real-time Tracking</CardTitle>
              </CardHeader>
              <CardContent className="p-3 sm:p-6 pt-0 sm:pt-0">
                <p className="text-xs sm:text-sm text-muted-foreground">Monitor your referrals and earnings in real-time.</p>
              </CardContent>
            </Card>

            <Card className="card-neon">
              <CardHeader className="p-3 sm:p-6 pb-1 sm:pb-2">
                <Trophy className="h-6 w-6 sm:h-8 sm:w-8 text-primary mb-1 sm:mb-2" />
                <CardTitle className="text-sm sm:text-base">Instant Rewards</CardTitle>
              </CardHeader>
              <CardContent className="p-3 sm:p-6 pt-0 sm:pt-0">
                <p className="text-xs sm:text-sm text-muted-foreground">Commissions are credited instantly to your account.</p>
              </CardContent>
            </Card>
          </div>

          <div className="text-center pb-6">
            <Button onClick={() => navigate(isLoggedIn ? '/dashboard' : '/auth')} className="btn-neon text-sm sm:text-lg px-6 sm:px-8 py-2.5 sm:py-3">
              {isLoggedIn ? 'Go to Dashboard' : 'Start Referring Today'}
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ReferralSystem;
