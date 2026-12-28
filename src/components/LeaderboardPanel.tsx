import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Crown, Trophy, Medal, Award } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useIsMobile } from "@/hooks/use-mobile";

interface Leader {
  id?: string;
  rank: number;
  name: string;
  earnings: number;
  country_code: string;
  country_flag: string;
  investment_amount: number;
}

const LeaderboardPanel = () => {
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [loading, setLoading] = useState(true);
  const isMobile = useIsMobile();

  useEffect(() => {
    const load = async () => {
      try {
        const { data, error } = await supabase
          .from('leaderboard')
          .select('*')
          .order('investment_amount', { ascending: false })
          .limit(50);
        
        if (error) {
          console.error('Error loading leaderboard:', error);
        } else {
          // Re-assign ranks based on investment amount order
          const sortedData = (data || []).map((leader, index) => ({
            ...leader,
            rank: index + 1,
            country_code: leader.country_code ?? 'US',
            country_flag: leader.country_flag ?? '',
            investment_amount: Number(leader.investment_amount ?? 0),
          }));
          setLeaders(sortedData);
        }
      } catch (error) {
        console.error('Error loading leaderboard:', error);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const getRankIcon = (rank: number) => {
    const iconSize = isMobile ? "h-3 w-3" : "h-5 w-5";
    const smallIconSize = isMobile ? "h-3 w-3" : "h-4 w-4";
    
    switch (rank) {
      case 1:
        return <Crown className={`${iconSize} text-yellow-500`} />;
      case 2:
        return <Trophy className={`${iconSize} text-gray-400`} />;
      case 3:
        return <Medal className={`${iconSize} text-amber-600`} />;
      default:
        return <Award className={`${smallIconSize} text-muted-foreground`} />;
    }
  };

  const getRankStyle = (rank: number) => {
    switch (rank) {
      case 1:
        return "bg-gradient-to-r from-yellow-500/20 to-amber-500/20 border-yellow-500/50";
      case 2:
        return "bg-gradient-to-r from-gray-400/20 to-slate-400/20 border-gray-400/50";
      case 3:
        return "bg-gradient-to-r from-amber-600/20 to-orange-500/20 border-amber-600/50";
      default:
        return "hover:bg-muted/50";
    }
  };

  if (loading) {
    return (
      <Card className="card-neon w-full max-w-full">
        <CardHeader className={isMobile ? "p-4" : ""}>
          <CardTitle className={`flex items-center gap-2 ${isMobile ? "text-lg" : ""}`}>
            <Trophy className={isMobile ? "h-4 w-4" : "h-5 w-5"} />
            Global Leaderboard
          </CardTitle>
          <CardDescription className={isMobile ? "text-xs" : ""}>
            Top 50 investors worldwide
          </CardDescription>
        </CardHeader>
        <CardContent className={isMobile ? "p-4 pt-0" : ""}>
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="card-neon w-full max-w-full">
      <CardHeader className={isMobile ? "p-4" : ""}>
        <CardTitle className={`flex items-center gap-2 ${isMobile ? "text-lg" : ""}`}>
          <Trophy className={isMobile ? "h-4 w-4" : "h-5 w-5"} />
          Global Leaderboard
        </CardTitle>
        <CardDescription className={isMobile ? "text-xs" : ""}>
          Top 50 investors worldwide
        </CardDescription>
      </CardHeader>
      <CardContent className={isMobile ? "p-4 pt-0" : ""}>
        {leaders.length === 0 ? (
          <div className={`text-muted-foreground text-center py-8 ${isMobile ? "text-xs" : "text-sm"}`}>
            No leaderboard data available.
          </div>
        ) : (
          <div className={isMobile ? "space-y-1.5" : "space-y-2"}>
            {leaders.map((leader) => (
              <div
                key={`${leader.rank}-${leader.name}`}
                className={`flex items-start justify-between rounded-lg border transition-colors ${getRankStyle(leader.rank)} ${
                  isMobile ? "p-2 sm:p-3" : "p-4"
                }`}
              >
                {/* Left section - Rank, Flag, Name */}
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {getRankIcon(leader.rank)}
                    <span className={`font-bold ${isMobile ? "text-sm" : "text-lg"}`}>
                      #{leader.rank}
                    </span>
                  </div>
                  
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className={isMobile ? "text-base" : "text-2xl"} style={{width: isMobile ? "16px" : "auto"}}>
                      {leader.country_flag}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className={`font-semibold truncate ${isMobile ? "text-sm" : ""}`}>
                        {leader.name}
                      </div>
                      <div className={`text-muted-foreground ${isMobile ? "text-xs" : "text-sm"}`}>
                        {leader.country_code}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right section - Investment, Earnings, ROI */}
                <div className="text-right space-y-1 flex-shrink-0 ml-2">
                  <div className="flex flex-col gap-1">
                    <Badge 
                      variant="secondary" 
                      className={`text-xs whitespace-nowrap ${isMobile ? "text-[10px] px-1.5 py-0.5" : ""}`}
                    >
                      ${Number(leader.investment_amount).toLocaleString()}
                    </Badge>
                    <Badge 
                      variant="default" 
                      className={`text-xs bg-green-500/20 text-green-400 border-green-500/50 whitespace-nowrap ${
                        isMobile ? "text-[10px] px-1.5 py-0.5" : ""
                      }`}
                    >
                      ${Number(leader.earnings).toLocaleString()}
                    </Badge>
                  </div>
                  <div className={`text-muted-foreground font-medium ${isMobile ? "text-[10px]" : "text-xs"}`}>
                    {((leader.earnings / leader.investment_amount) * 100).toFixed(1)}% ROI
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default LeaderboardPanel;