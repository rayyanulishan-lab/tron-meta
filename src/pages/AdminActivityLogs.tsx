import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Activity, Search, Filter, Download } from "lucide-react";

interface ActivityLog {
  id: string;
  user_id: string;
  activity_type: string;
  description: string;
  amount: number | null;
  timestamp: string;
}

export default function AdminActivityLogs() {
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchUserId, setSearchUserId] = useState("");
  const [activityTypeFilter, setActivityTypeFilter] = useState("all");
  const [dateRange, setDateRange] = useState("7days");
  const { toast } = useToast();

  const fetchActivityLogs = async () => {
    try {
      setLoading(true);
      
      // Calculate date range
      const startDate = new Date();
      const days = dateRange === "today" ? 1 : dateRange === "3days" ? 3 : dateRange === "7days" ? 7 : 30;
      startDate.setDate(startDate.getDate() - days);

      let query = supabase
        .from("user_activity_logs")
        .select("*")
        .gte("timestamp", startDate.toISOString())
        .order("timestamp", { ascending: false });

      // Apply user filter
      if (searchUserId.trim()) {
        query = query.eq("user_id", searchUserId.trim());
      }

      // Apply activity type filter
      if (activityTypeFilter !== "all") {
        query = query.eq("activity_type", activityTypeFilter);
      }

      const { data, error } = await query.limit(1000);

      if (error) throw error;

      setActivityLogs(data || []);
    } catch (error) {
      console.error("Error fetching activity logs:", error);
      toast({
        title: "Error",
        description: "Failed to fetch activity logs",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActivityLogs();
  }, [dateRange, activityTypeFilter]);

  const handleSearch = () => {
    fetchActivityLogs();
  };

  const exportLogs = () => {
    const csvContent = [
      ["Timestamp", "User ID", "Activity Type", "Description", "Amount"],
      ...activityLogs.map(log => [
        format(new Date(log.timestamp), "yyyy-MM-dd HH:mm:ss"),
        log.user_id,
        log.activity_type,
        log.description,
        log.amount?.toString() || ""
      ])
    ].map(row => row.map(cell => `"${cell}"`).join(",")).join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `activity_logs_${format(new Date(), "yyyy-MM-dd")}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const getActivityBadgeColor = (type: string) => {
    switch (type) {
      case "deposit":
        return "bg-green-100 text-green-800";
      case "withdraw":
        return "bg-red-100 text-red-800";
      case "invest":
      case "investment":
        return "bg-blue-100 text-blue-800";
      case "bot_trade":
        return "bg-purple-100 text-purple-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="container mx-auto py-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Admin Activity Logs
          </CardTitle>
          <CardDescription>
            View and filter all user activity across the platform
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Filters */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div>
              <Label htmlFor="userId">User ID</Label>
              <div className="flex gap-2">
                <Input
                  id="userId"
                  placeholder="Enter user ID"
                  value={searchUserId}
                  onChange={(e) => setSearchUserId(e.target.value)}
                />
                <Button onClick={handleSearch} size="icon">
                  <Search className="h-4 w-4" />
                </Button>
              </div>
            </div>
            
            <div>
              <Label>Activity Type</Label>
              <Select value={activityTypeFilter} onValueChange={setActivityTypeFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="deposit">Deposit</SelectItem>
                  <SelectItem value="withdraw">Withdraw</SelectItem>
                  <SelectItem value="invest">Investment</SelectItem>
                  <SelectItem value="bot_trade">AI Trade</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label>Date Range</Label>
              <Select value={dateRange} onValueChange={setDateRange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">Today</SelectItem>
                  <SelectItem value="3days">3 Days</SelectItem>
                  <SelectItem value="7days">7 Days</SelectItem>
                  <SelectItem value="30days">30 Days</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="flex items-end">
              <Button onClick={exportLogs} variant="outline" className="w-full">
                <Download className="h-4 w-4 mr-2" />
                Export CSV
              </Button>
            </div>
          </div>

          {/* Activity Logs */}
          {loading ? (
            <div className="space-y-3">
              {[...Array(10)].map((_, i) => (
                <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
              ))}
            </div>
          ) : activityLogs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No activity found for the selected criteria
            </div>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-5 gap-4 p-3 border-b font-medium text-sm">
                <div>Timestamp</div>
                <div>User ID</div>
                <div>Activity</div>
                <div>Description</div>
                <div>Amount</div>
              </div>
              {activityLogs.map((log) => (
                <div
                  key={log.id}
                  className="grid grid-cols-5 gap-4 p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <div className="text-sm">
                    {format(new Date(log.timestamp), "MMM dd, HH:mm")}
                  </div>
                  <div className="text-sm font-mono text-muted-foreground">
                    {log.user_id.slice(0, 8)}...
                  </div>
                  <div>
                    <Badge
                      variant="secondary"
                      className={getActivityBadgeColor(log.activity_type)}
                    >
                      {log.activity_type.replace("_", " ")}
                    </Badge>
                  </div>
                  <div className="text-sm">
                    {log.description}
                  </div>
                  <div className="text-sm font-medium">
                    {log.amount ? `$${log.amount.toFixed(2)}` : "—"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}