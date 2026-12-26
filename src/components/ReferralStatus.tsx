import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Users, DollarSign, Copy } from "lucide-react";

interface ReferralData {
  referrer_id: string;
  referee_id: string;
  bonus_amount: number;
  created_at: string;
  referee_email?: string;
  referee_username?: string;
  total_deposits?: number;
}

interface ReferralStatusProps {
  profile: any;
  referredCount: number;
  commissionEarned: number;
  totalDeposited: number;
}

const ReferralStatus: React.FC<ReferralStatusProps> = ({ 
  profile, 
  referredCount: propReferredCount, 
  commissionEarned: propCommissionEarned,
  totalDeposited: propTotalDeposited
}) => {
  const [referralDetails, setReferralDetails] = useState<ReferralData[]>([]);
  const [loading, setLoading] = useState(true);
  const [actualStats, setActualStats] = useState({
    referredCount: 0,
    commissionEarned: 0,
    totalDeposited: 0
  });

  useEffect(() => {
    if (profile?.user_id) {
      fetchReferralDetails();
    }
  }, [profile?.user_id]);

  const fetchReferralDetails = async () => {
    if (!profile?.user_id) return;
    
    setLoading(true);
    try {
      // Call the referral-stats edge function to get detailed referral data
      const { data: statsData, error: statsError } = await supabase.functions.invoke('referral-stats');

      if (statsError) {
        console.error('Error fetching referral stats:', statsError);
        setReferralDetails([]);
        return;
      }

      console.log('Referral stats from backend:', statsData);
      console.log('Stats data structure:', {
        total_referrals: statsData?.total_referrals,
        total_deposited: statsData?.total_deposited,
        referral_details: statsData?.referral_details
      });

      if (statsData) {
        // Update actual stats from backend
        const newStats = {
          referredCount: parseInt(statsData.total_referrals || 0),
          commissionEarned: 0, // Will be calculated from referrals table
          totalDeposited: parseFloat(statsData.total_deposited || 0)
        };
        console.log('Setting actual stats to:', newStats);
        setActualStats(newStats);

        // Transform the referral_details from the backend
        if (statsData?.referral_details && Array.isArray(statsData.referral_details)) {
          const transformedDetails = statsData.referral_details.map((detail: any) => ({
            referrer_id: profile.user_id,
            referee_id: detail.user_id,
            referee_email: detail.email,
            referee_username: detail.display_name || detail.email || 'Anonymous User',
            total_deposits: detail.total_deposited || 0,
            created_at: detail.joined_at,
            bonus_amount: 0 // Will be calculated from referrals table
          }));
          
          setReferralDetails(transformedDetails);
        } else {
          setReferralDetails([]);
        }
      }

      // Fetch actual commission earned from referrals table
      const { data: referralsData, error: referralsError } = await supabase
        .from('referrals')
        .select('bonus_amount')
        .eq('referrer_id', profile.user_id);

      if (!referralsError && referralsData) {
        const totalCommission = referralsData.reduce((sum, ref) => sum + (ref.bonus_amount || 0), 0);
        console.log('Referrals data for commission:', referralsData);
        console.log('Calculated total commission:', totalCommission);
        setActualStats(prev => {
          const updatedStats = {
            ...prev,
            commissionEarned: totalCommission
          };
          console.log('Final actualStats after commission update:', updatedStats);
          return updatedStats;
        });
      }

    } catch (error) {
      console.error('Error fetching referral details:', error);
      setReferralDetails([]);
    } finally {
      setLoading(false);
    }
  };

  const copyReferralCode = () => {
    if (profile?.ref_code) {
      navigator.clipboard.writeText(profile.ref_code);
      toast({ 
        title: 'Copied!', 
        description: 'Referral code copied to clipboard' 
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Overview Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="card-neon">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Referrals</CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{actualStats.referredCount}</div>
            <p className="text-xs text-muted-foreground">Active referrals</p>
          </CardContent>
        </Card>

        <Card className="card-neon">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Commission Earned</CardTitle>
            <DollarSign className="h-4 w-4 text-secondary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-secondary">${actualStats.commissionEarned.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">5% on each deposit</p>
          </CardContent>
        </Card>

        <Card className="card-neon">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Deposited</CardTitle>
            <DollarSign className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-accent">${actualStats.totalDeposited.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">By all referred users</p>
          </CardContent>
        </Card>

        <Card className="card-neon">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Your Referral Code</CardTitle>
            <Copy className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <code className="text-sm font-mono bg-muted px-2 py-1 rounded">
                {profile?.ref_code || 'N/A'}
              </code>
              <Button
                variant="outline"
                size="sm"
                onClick={copyReferralCode}
                className="h-8"
              >
                <Copy className="h-3 w-3" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Referral Details */}
      <Card className="card-neon">
        <CardHeader>
          <CardTitle>Referral Status Dashboard</CardTitle>
          <CardDescription>
            Track your referred users and earnings from their deposits
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">
              Loading referral details...
            </div>
          ) : referralDetails.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No referrals yet. Share your referral code to start earning!
            </div>
          ) : (
            <div className="space-y-4">
              {referralDetails.map((referral, index) => (
                <div
                  key={referral.referee_id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-border rounded-lg bg-card/30"
                >
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">
                        {referral.referee_username}
                      </span>
                      <Badge variant="secondary" className="text-xs">
                        Referral #{index + 1}
                      </Badge>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Email: {referral.referee_email}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Joined: {new Date(referral.created_at).toLocaleDateString()}
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4 mt-2 sm:mt-0">
                    <div className="text-center">
                      <div className="text-sm text-muted-foreground">Total Deposited</div>
                      <div className="font-semibold text-primary">
                        ${(referral.total_deposits || 0).toFixed(2)}
                      </div>
                    </div>
                    
                    <div className="text-center">
                      <div className="text-sm text-muted-foreground">Your Bonus (5%)</div>
                      <div className="font-semibold text-secondary">
                        ${((referral.total_deposits || 0) * 0.05).toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ReferralStatus;