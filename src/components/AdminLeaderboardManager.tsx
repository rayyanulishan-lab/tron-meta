import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Pencil, Save, X, RefreshCw, Crown, Trophy, Medal } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

interface Leader {
  id: string;
  rank: number;
  name: string;
  earnings: number;
  country_code: string;
  country_flag: string;
  investment_amount: number;
  is_admin_edited: boolean;
}

interface EditingLeader {
  id: string;
  name: string;
  earnings: string;
  country_code: string;
  country_flag: string;
  investment_amount: string;
}

const countryOptions = [
  { code: 'US', flag: '🇺🇸', name: 'United States' },
  { code: 'CA', flag: '🇨🇦', name: 'Canada' },
  { code: 'GB', flag: '🇬🇧', name: 'United Kingdom' },
  { code: 'DE', flag: '🇩🇪', name: 'Germany' },
  { code: 'FR', flag: '🇫🇷', name: 'France' },
  { code: 'IT', flag: '🇮🇹', name: 'Italy' },
  { code: 'ES', flag: '🇪🇸', name: 'Spain' },
  { code: 'NL', flag: '🇳🇱', name: 'Netherlands' },
  { code: 'AU', flag: '🇦🇺', name: 'Australia' },
  { code: 'JP', flag: '🇯🇵', name: 'Japan' },
  { code: 'KR', flag: '🇰🇷', name: 'South Korea' },
  { code: 'SG', flag: '🇸🇬', name: 'Singapore' },
  { code: 'BR', flag: '🇧🇷', name: 'Brazil' },
  { code: 'MX', flag: '🇲🇽', name: 'Mexico' },
  { code: 'IN', flag: '🇮🇳', name: 'India' },
  { code: 'CN', flag: '🇨🇳', name: 'China' },
  { code: 'ZA', flag: '🇿🇦', name: 'South Africa' },
  { code: 'AE', flag: '🇦🇪', name: 'UAE' },
  { code: 'CH', flag: '🇨🇭', name: 'Switzerland' },
  { code: 'SE', flag: '🇸🇪', name: 'Sweden' },
];

const AdminLeaderboardManager = () => {
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<EditingLeader | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const loadLeaderboard = async () => {
    try {
      const { data, error } = await supabase
        .from('leaderboard')
        .select('*')
        .order('rank', { ascending: true });
      
      if (error) throw error;
      setLeaders(
        (data || []).map(row => ({
          ...row,
          country_code: row.country_code ?? 'US',
          country_flag: row.country_flag ?? '',
          investment_amount: Number(row.investment_amount ?? 0),
          is_admin_edited: row.is_admin_edited ?? false,
        }))
      );
    } catch (error) {
      console.error('Error loading leaderboard:', error);
      toast({
        title: "Error",
        description: "Failed to load leaderboard data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaderboard();
  }, []);

  const startEdit = (leader: Leader) => {
    setEditingId(leader.id);
    setEditForm({
      id: leader.id,
      name: leader.name,
      earnings: leader.earnings.toString(),
      country_code: leader.country_code,
      country_flag: leader.country_flag,
      investment_amount: leader.investment_amount.toString(),
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm(null);
  };

  const saveEdit = async () => {
    if (!editForm) return;

    try {
      const { error } = await supabase
        .from('leaderboard')
        .update({
          name: editForm.name,
          earnings: parseFloat(editForm.earnings),
          country_code: editForm.country_code,
          country_flag: editForm.country_flag,
          investment_amount: parseFloat(editForm.investment_amount),
          is_admin_edited: true,
        })
        .eq('id', editForm.id);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Leaderboard entry updated successfully",
      });

      await loadLeaderboard();
      cancelEdit();
    } catch (error) {
      console.error('Error updating leaderboard:', error);
      toast({
        title: "Error",
        description: "Failed to update leaderboard entry",
        variant: "destructive",
      });
    }
  };

  const triggerDailyUpdate = async () => {
    setUpdating(true);
    try {
      const { error } = await supabase.functions.invoke('daily-leaderboard-update');
      
      if (error) throw error;

      toast({
        title: "Success",
        description: "Daily leaderboard update triggered successfully",
      });

      await loadLeaderboard();
    } catch (error) {
      console.error('Error triggering update:', error);
      toast({
        title: "Error",
        description: "Failed to trigger daily update",
        variant: "destructive",
      });
    } finally {
      setUpdating(false);
    }
  };

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Crown className="h-4 w-4 text-yellow-500" />;
      case 2:
        return <Trophy className="h-4 w-4 text-gray-400" />;
      case 3:
        return <Medal className="h-4 w-4 text-amber-600" />;
      default:
        return <span className="text-xs">#{rank}</span>;
    }
  };

  const handleCountryChange = (countryCode: string) => {
    const country = countryOptions.find(c => c.code === countryCode);
    if (country && editForm) {
      setEditForm({
        ...editForm,
        country_code: country.code,
        country_flag: country.flag,
      });
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Leaderboard Management</CardTitle>
          <CardDescription>Manage fake leaderboard users</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Leaderboard Management</CardTitle>
        <CardDescription>Manage fake leaderboard users and trigger updates</CardDescription>
        <div className="flex gap-2">
          <Button onClick={triggerDailyUpdate} disabled={updating}>
            <RefreshCw className={`h-4 w-4 mr-2 ${updating ? 'animate-spin' : ''}`} />
            Trigger Daily Update
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Rank</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Country</TableHead>
                <TableHead>Investment</TableHead>
                <TableHead>Earnings</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leaders.map((leader) => (
                <TableRow key={leader.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getRankIcon(leader.rank)}
                    </div>
                  </TableCell>
                  
                  <TableCell>
                    {editingId === leader.id ? (
                      <Input
                        value={editForm?.name || ''}
                        onChange={(e) => setEditForm(prev => prev ? {...prev, name: e.target.value} : null)}
                        className="w-full"
                      />
                    ) : (
                      leader.name
                    )}
                  </TableCell>
                  
                  <TableCell>
                    {editingId === leader.id ? (
                      <Select value={editForm?.country_code} onValueChange={handleCountryChange}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {countryOptions.map((country) => (
                            <SelectItem key={country.code} value={country.code}>
                              {country.flag} {country.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span>{leader.country_flag}</span>
                        <span>{leader.country_code}</span>
                      </div>
                    )}
                  </TableCell>
                  
                  <TableCell>
                    {editingId === leader.id ? (
                      <Input
                        type="number"
                        value={editForm?.investment_amount || ''}
                        onChange={(e) => setEditForm(prev => prev ? {...prev, investment_amount: e.target.value} : null)}
                        className="w-full"
                      />
                    ) : (
                      `$${Number(leader.investment_amount).toLocaleString()}`
                    )}
                  </TableCell>
                  
                  <TableCell>
                    {editingId === leader.id ? (
                      <Input
                        type="number"
                        value={editForm?.earnings || ''}
                        onChange={(e) => setEditForm(prev => prev ? {...prev, earnings: e.target.value} : null)}
                        className="w-full"
                      />
                    ) : (
                      `$${Number(leader.earnings).toLocaleString()}`
                    )}
                  </TableCell>
                  
                  <TableCell>
                    <Badge variant={leader.is_admin_edited ? "default" : "secondary"}>
                      {leader.is_admin_edited ? "Admin Edited" : "Auto Generated"}
                    </Badge>
                  </TableCell>
                  
                  <TableCell>
                    {editingId === leader.id ? (
                      <div className="flex gap-2">
                        <Button size="sm" onClick={saveEdit}>
                          <Save className="h-3 w-3" />
                        </Button>
                        <Button size="sm" variant="outline" onClick={cancelEdit}>
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => startEdit(leader)}>
                        <Pencil className="h-3 w-3" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
};

export default AdminLeaderboardManager;