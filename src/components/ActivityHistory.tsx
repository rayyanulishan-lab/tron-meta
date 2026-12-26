
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Activity, TrendingUp, TrendingDown, DollarSign, Wallet, BarChart3, History } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface ActivityLog {
  id: string;
  activity_type: string;
  description: string;
  amount: number | null;
  timestamp: string;
}

export default function ActivityHistory() {
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState("7days");
  const [activeCategory, setActiveCategory] = useState("all");
  const { toast } = useToast();
  const navigate = useNavigate();

  const fetchActivityLogs = async (days: number, category: string = "all") => {
    try {
      setLoading(true);
      console.log("Fetching activity logs for days:", days, "category:", category);
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
      console.log("Start date:", startDate.toISOString());

      let query = supabase
        .from("user_activity_logs")
        .select("*")
        .gte("timestamp", startDate.toISOString());

      // Apply category filter
      if (category !== "all") {
        const categoryTypes = getCategoryTypes(category);
        query = query.in("activity_type", categoryTypes);
      }

      const { data, error } = await query.order("timestamp", { ascending: false });

      if (error) throw error;

      console.log("Fetched logs:", data?.length || 0);
      setActivityLogs(data || []);
    } catch (error) {
      console.error("Error fetching activity logs:", error);
      toast({
        title: "Error",
        description: "Failed to fetch activity history",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getCategoryTypes = (category: string): string[] => {
    switch (category) {
      case "deposit":
        return ["deposit", "deposit_approved", "balance_added"];
      case "withdrawal":
        return ["withdraw", "withdrawal_cancel", "withdraw_approved", "balance_deducted"];
      case "investment":
        return ["invest", "investment", "investment_withdraw", "start_investment_plan"];
      case "profit":
        return ["daily_profit", "referral_bonus", "bot_trade"];
      default:
        return [];
    }
  };

  useEffect(() => {
    const days = activeFilter === "today" ? 1 : activeFilter === "3days" ? 3 : activeFilter === "30days" ? 30 : 7;
    console.log("Active filter:", activeFilter, "Category:", activeCategory, "Days:", days);
    fetchActivityLogs(days, activeCategory);

    // Set up real-time subscription for activity logs
    const channel = supabase
      .channel('activity-logs')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'user_activity_logs'
        },
        () => {
          // Refetch logs when new activity is added
          fetchActivityLogs(days, activeCategory);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeFilter, activeCategory]);

  const getActivityIcon = (type: string) => {
    switch (type) {
      case "deposit":
      case "deposit_approved":
      case "balance_added":
        return <TrendingUp className="h-4 w-4 text-green-500" />;
      case "withdraw":
      case "withdrawal_cancel":
      case "withdraw_approved":
      case "balance_deducted":
        return <TrendingDown className="h-4 w-4 text-red-500" />;
      case "invest":
      case "investment":
      case "investment_withdraw":
      case "start_investment_plan":
        return <DollarSign className="h-4 w-4 text-blue-500" />;
      case "bot_trade":
        return <Activity className="h-4 w-4 text-purple-500" />;
      case "daily_profit":
        return <TrendingUp className="h-4 w-4 text-green-600" />;
      case "referral_bonus":
        return <DollarSign className="h-4 w-4 text-yellow-500" />;
      default:
        return <Activity className="h-4 w-4 text-gray-500" />;
    }
  };

  const getActivityBadgeColor = (type: string) => {
    switch (type) {
      case "deposit":
      case "deposit_approved":
      case "balance_added":
        return "bg-green-100 text-green-800";
      case "withdraw":
      case "withdrawal_cancel":
      case "withdraw_approved":
      case "balance_deducted":
        return "bg-red-100 text-red-800";
      case "invest":
      case "investment":
      case "investment_withdraw":
      case "start_investment_plan":
        return "bg-blue-100 text-blue-800";
      case "bot_trade":
        return "bg-purple-100 text-purple-800";
      case "daily_profit":
        return "bg-green-100 text-green-800";
      case "referral_bonus":
        return "bg-yellow-100 text-yellow-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-5 w-5" />
          Activity History
        </CardTitle>
        <CardDescription>
          Your recent activity on the platform
        </CardDescription>
        
        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2 mt-4">
          <Button 
            onClick={() => navigate('/wallet')} 
            className="bg-accent text-accent-foreground hover:bg-accent/90 text-xs sm:text-sm"
            size="sm"
          >
            <Wallet className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
            Wallet
          </Button>
          <Button 
            onClick={() => navigate('/dashboard')} 
            variant="outline"
            className="border-accent text-accent hover:bg-accent hover:text-accent-foreground text-xs sm:text-sm"
            size="sm"
          >
            <BarChart3 className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
            Trade
          </Button>
          <Button 
            variant="outline"
            className="border-primary text-primary text-xs sm:text-sm"
            size="sm"
            disabled
          >
            <History className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
            History
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {/* Category Tabs */}
        <Tabs value={activeCategory} onValueChange={setActiveCategory} className="w-full">
          <TabsList className="grid w-full grid-cols-5 mb-4 text-xs sm:text-sm">
            <TabsTrigger value="all" className="text-xs sm:text-sm">All History</TabsTrigger>
            <TabsTrigger value="deposit" className="text-xs sm:text-sm">Deposit</TabsTrigger>
            <TabsTrigger value="withdrawal" className="text-xs sm:text-sm">Withdrawal</TabsTrigger>
            <TabsTrigger value="investment" className="text-xs sm:text-sm">Investment</TabsTrigger>
            <TabsTrigger value="profit" className="text-xs sm:text-sm">Profit Claims</TabsTrigger>
          </TabsList>
          
          {/* Time Filter - Simple Button Layout */}
          <div className="flex flex-wrap gap-2 mb-4">
            <button
              onClick={() => setActiveFilter("today")}
              className={`px-3 py-2 text-sm rounded-md transition-colors ${
                activeFilter === "today" 
                  ? "bg-primary text-primary-foreground" 
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              Today
            </button>
            <button
              onClick={() => setActiveFilter("3days")}
              className={`px-3 py-2 text-sm rounded-md transition-colors ${
                activeFilter === "3days" 
                  ? "bg-primary text-primary-foreground" 
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              3 Days
            </button>
            <button
              onClick={() => setActiveFilter("7days")}
              className={`px-3 py-2 text-sm rounded-md transition-colors ${
                activeFilter === "7days" 
                  ? "bg-primary text-primary-foreground" 
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              7 Days
            </button>
            <button
              onClick={() => setActiveFilter("30days")}
              className={`px-3 py-2 text-sm rounded-md transition-colors ${
                activeFilter === "30days" 
                  ? "bg-primary text-primary-foreground" 
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              30 Days
            </button>
          </div>
            
          <div className="mt-4">
            {loading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
                ))}
              </div>
            ) : activityLogs.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No activity found for the selected period and category
              </div>
            ) : (
              <div className="space-y-3">
                {activityLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start justify-between p-3 sm:p-4 border rounded-lg hover:bg-muted/50 transition-colors gap-2"
                  >
                    <div className="flex items-start gap-2 sm:gap-3 min-w-0 flex-1">
                      {getActivityIcon(log.activity_type)}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge
                            variant="secondary"
                            className={`${getActivityBadgeColor(log.activity_type)} text-xs`}
                          >
                            {log.activity_type.replace("_", " ").toUpperCase()}
                          </Badge>
                        </div>
                        <p className="text-xs sm:text-sm text-muted-foreground break-words">
                          {log.description}
                        </p>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      {log.amount && (
                        <p className="font-medium text-xs sm:text-sm">
                          ${log.amount.toFixed(2)}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(log.timestamp), "MMM dd, HH:mm")}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Tabs>
      </CardContent>
    </Card>
  );
}
