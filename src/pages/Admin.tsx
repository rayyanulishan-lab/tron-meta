import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useNavigate } from "react-router-dom";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { 
  Users, 
  DollarSign, 
  Settings,
  Check,
  X,
  ArrowLeft,
  Wallet,
  Activity
} from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import AdminBinanceDirect from "@/components/AdminBinanceDirect";
import AdminLeaderboardManager from "@/components/AdminLeaderboardManager";
import AdminContactManager from "@/components/AdminContactManager";
import AdminEventsManager from "@/components/AdminEventsManager";

const Admin = () => {
  const [loading, setLoading] = useState(false);
  const [deposits, setDeposits] = useState<any[]>([]);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [refCode, setRefCode] = useState('');
  const [targetUserId, setTargetUserId] = useState<string | null>(null);
  const [useTodayOverride, setUseTodayOverride] = useState(false);
  const [todayOverride, setTodayOverride] = useState(0);
  const [useTotalOverride, setUseTotalOverride] = useState(false);
  const [totalOverride, setTotalOverride] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    checkAdminAccess();
    fetchData();
  }, []);

  const checkAdminAccess = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      navigate('/auth');
      return;
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single();

    if (!profile || profile.role !== 'admin') {
      toast({
        title: "Access Denied",
        description: "You don't have admin privileges",
        variant: "destructive"
      });
      navigate('/dashboard');
      return;
    }

    setUserProfile(profile);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch deposits with user profiles
      const { data: depositsData } = await supabase
        .from('deposits')
        .select(`
          *,
          profiles!inner(ref_code, full_name)
        `)
        .order('created_at', { ascending: false });

      // Fetch withdrawals with user profiles
      const { data: withdrawalsData } = await supabase
        .from('withdrawals')
        .select(`
          *,
          profiles!inner(ref_code, full_name)
        `)
        .order('requested_at', { ascending: false });

      setDeposits(depositsData || []);
      setWithdrawals(withdrawalsData || []);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({
        title: "Error",
        description: "Failed to fetch data",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const approveDeposit = async (depositId: string) => {
    console.log('Approving deposit:', depositId);
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Get deposit details before approval for email
      const { data: depositData } = await supabase
        .from('deposits')
        .select('*')
        .eq('id', depositId)
        .single();

      console.log('Calling approve_deposit RPC with:', { depositId, userId: user.id });
      
      const { data, error } = await supabase.rpc('approve_deposit', {
        deposit_id: depositId,
        admin_user_id: user.id
      });

      console.log('RPC result:', { data, error });

      if (error) throw error;

      // Send deposit confirmation email (don't fail approval if email fails)
      if (depositData) {
        try {
          console.log('Sending deposit confirmation email...');
          const { error: emailError } = await supabase.functions.invoke('send-deposit-approval-email', {
            body: {
              deposit_id: depositId,
              user_id: depositData.user_id,
              amount: depositData.amount,
              transaction_hash: depositData.transaction_hash,
              wallet_method: depositData.wallet_method,
              created_at: depositData.created_at
            }
          });
          
          if (emailError) {
            console.error('Email sending failed:', emailError);
          } else {
            console.log('Deposit confirmation email sent successfully');
          }
        } catch (emailErr) {
          console.error('Email function error:', emailErr);
        }
      }

      toast({
        title: "Success",
        description: "Deposit approved successfully"
      });

      await fetchData(); // Refresh the data
    } catch (error: any) {
      console.error('Error approving deposit:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to approve deposit",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const rejectDeposit = async (depositId: string) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('deposits')
        .update({ status: 'rejected' })
        .eq('id', depositId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Deposit rejected"
      });

      await fetchData(); // Refresh the data
    } catch (error: any) {
      console.error('Error rejecting deposit:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to reject deposit",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const approveWithdrawal = async (withdrawalId: string) => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase.rpc('approve_withdrawal', {
        withdrawal_id: withdrawalId,
        admin_user_id: user.id
      });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Withdrawal approved successfully"
      });

      await fetchData(); // Refresh the data
    } catch (error: any) {
      console.error('Error approving withdrawal:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to approve withdrawal",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const rejectWithdrawal = async (withdrawalId: string) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('withdrawals')
        .update({ status: 'rejected' })
        .eq('id', withdrawalId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Withdrawal rejected"
      });

      await fetchData(); // Refresh the data
    } catch (error: any) {
      console.error('Error rejecting withdrawal:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to reject withdrawal",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  // Dashboard Overrides helpers
  const loadOverrides = async () => {
    setLoading(true);
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('user_id, ref_code, full_name')
        .eq('ref_code', refCode)
        .maybeSingle();

      if (!profile) {
        toast({ title: 'Not found', description: 'No user with that ref code', variant: 'destructive' });
        setTargetUserId(null);
        return;
      }

      setTargetUserId(profile.user_id);

      const { data: ovr } = await supabase
        .from('dashboard_overrides')
        .select('*')
        .eq('user_id', profile.user_id)
        .maybeSingle();

      if (ovr) {
        setUseTodayOverride(!!ovr.use_today_override);
        setTodayOverride(Number(ovr.today_profit_override || 0));
        setUseTotalOverride(!!ovr.use_total_override);
        setTotalOverride(Number(ovr.total_earnings_override || 0));
      } else {
        setUseTodayOverride(false);
        setTodayOverride(0);
        setUseTotalOverride(false);
        setTotalOverride(0);
      }

      toast({ title: 'Loaded', description: `Overrides for ${profile.ref_code}` });
    } catch (error: any) {
      console.error('Load overrides error:', error);
      toast({ title: 'Error', description: error.message || 'Failed to load overrides', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const saveOverrides = async () => {
    if (!targetUserId) {
      toast({ title: 'No user', description: 'Load a user first', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase
        .from('dashboard_overrides')
        .upsert(
          {
            user_id: targetUserId,
            use_today_override: useTodayOverride,
            today_profit_override: todayOverride,
            use_total_override: useTotalOverride,
            total_earnings_override: totalOverride,
          },
          { onConflict: 'user_id' }
        );

      if (error) throw error;

      toast({ title: 'Saved', description: 'Overrides updated successfully' });
    } catch (error: any) {
      console.error('Save overrides error:', error);
      toast({ title: 'Error', description: error.message || 'Failed to save overrides', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const colors = {
      pending: "bg-yellow-500/20 text-yellow-500",
      approved: "bg-green-500/20 text-green-500",
      rejected: "bg-red-500/20 text-red-500"
    };
    return colors[status as keyof typeof colors] || colors.pending;
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <Button 
              variant="outline" 
              onClick={() => navigate('/dashboard')}
              className="border-neon hover:bg-primary/20"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Button>
            <div className="flex items-center space-x-2">
              <BrandLogo size={28} />
              <Settings className="h-8 w-8 text-primary animate-pulse-neon" />
              <h1 className="text-2xl font-bold text-gradient">Admin Panel</h1>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <Button 
              variant="outline" 
              onClick={() => navigate('/admin/activity-logs')}
              className="border-neon hover:bg-primary/20"
            >
              <Activity className="mr-2 h-4 w-4" />
              Activity Logs
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        {/* Notice Card */}
        <Card className="card-neon mb-8 border-green-500/50">
          <CardHeader>
            <CardTitle className="text-green-500 flex items-center">
              <Settings className="mr-2 h-5 w-5" />
              Admin Panel Active
            </CardTitle>
            <CardDescription>
              You can now approve or reject deposit and withdrawal requests.
            </CardDescription>
          </CardHeader>
        </Card>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card className="card-neon">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Withdrawals</CardTitle>
              <Wallet className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">
                {withdrawals.filter(w => w.status === 'pending').length}
              </div>
            </CardContent>
          </Card>

          <Card className="card-neon">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Deposits</CardTitle>
              <DollarSign className="h-4 w-4 text-secondary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-secondary">
                {deposits.filter(d => d.status === 'pending').length}
              </div>
            </CardContent>
          </Card>

          <Card className="card-neon">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              <Users className="h-4 w-4 text-accent" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-accent">47</div>
            </CardContent>
          </Card>

          <Card className="card-neon">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">System Status</CardTitle>
              <BrandLogo size={16} />
            </CardHeader>
            <CardContent>
              <div className="text-sm font-bold text-green-500">Online</div>
            </CardContent>
          </Card>
        </div>

        <AdminBinanceDirect />
        
        <AdminLeaderboardManager />

        <AdminContactManager />

        <AdminEventsManager />

        {/* Dashboard Overrides Section */}
        <Card className="card-neon">
          <CardHeader>
            <CardTitle>Dashboard Overrides</CardTitle>
            <CardDescription>Set per-user Today's Profit and Total Earnings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="text-sm text-muted-foreground">User Ref Code</label>
                <Input
                  placeholder="e.g. TRXABC123"
                  value={refCode}
                  onChange={(e) => setRefCode(e.target.value)}
                />
              </div>
              <div className="flex items-end">
                <Button variant="outline" className="w-full" onClick={loadOverrides} disabled={loading || !refCode}>
                  Load
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3 rounded-lg border border-border/50 bg-card/30">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-sm font-medium">Today's Profit</div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Use override</span>
                    <Switch checked={useTodayOverride} onCheckedChange={setUseTodayOverride} />
                  </div>
                </div>
                <Input
                  type="number"
                  step="0.01"
                  value={todayOverride}
                  onChange={(e) => setTodayOverride(parseFloat(e.target.value || '0'))}
                  placeholder="0.00"
                />
              </div>

              <div className="p-3 rounded-lg border border-border/50 bg-card/30">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-sm font-medium">Total Earnings</div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Use override</span>
                    <Switch checked={useTotalOverride} onCheckedChange={setUseTotalOverride} />
                  </div>
                </div>
                <Input
                  type="number"
                  step="0.01"
                  value={totalOverride}
                  onChange={(e) => setTotalOverride(parseFloat(e.target.value || '0'))}
                  placeholder="0.00"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button onClick={saveOverrides} disabled={loading || !targetUserId}>
                Save Overrides
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Admin;
