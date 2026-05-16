import { useQuery } from "@tanstack/react-query";
import {
  useGetAnalyticsSummary,
  useGetAnalyticsCategories,
  useGetUrgencyTrends,
  useGetAnalyticsSentiment,
  useGetAnalyticsDepartments,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Mail, Zap, AlertTriangle, AlertCircle, Inbox, TrendingUp, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const COLORS = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];

interface AiInsight {
  type: string;
  title: string;
  insight: string;
  severity: "info" | "warning" | "critical";
}

async function fetchInsights(): Promise<AiInsight[]> {
  const res = await fetch("/api/analytics/insights", { credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch insights");
  return res.json();
}

export default function DashboardPage() {
  const { data: summary, isLoading: isLoadingSummary } = useGetAnalyticsSummary();
  const { data: categories, isLoading: isLoadingCategories } = useGetAnalyticsCategories();
  const { data: urgencyTrends, isLoading: isLoadingUrgency } = useGetUrgencyTrends({ days: 7 });
  const { data: sentiment, isLoading: isLoadingSentiment } = useGetAnalyticsSentiment();
  const { data: departments, isLoading: isLoadingDepartments } = useGetAnalyticsDepartments();

  const {
    data: insights,
    isLoading: isLoadingInsights,
    refetch: refetchInsights,
    isFetching: isFetchingInsights,
  } = useQuery({
    queryKey: ["ai-insights"],
    queryFn: fetchInsights,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Command Center</h1>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <KpiCard title="Total Emails" value={summary?.totalEmails} icon={Mail} isLoading={isLoadingSummary} />
        <KpiCard title="Processed" value={summary?.processedEmails} icon={Zap} isLoading={isLoadingSummary} />
        <KpiCard title="Urgent Emails" value={summary?.urgentEmails} icon={AlertTriangle} isLoading={isLoadingSummary} />
        <KpiCard title="Unresolved Escalations" value={summary?.unresolvedEscalations} icon={AlertCircle} isLoading={isLoadingSummary} />
        <KpiCard title="Critical Emails" value={summary?.criticalEmails} icon={Inbox} isLoading={isLoadingSummary} />
      </div>

      {/* AI Insights Section */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold tracking-tight">AI Insights</h2>
            <Badge variant="outline" className="text-[10px] text-primary border-primary/30 bg-primary/5">Gemini AI</Badge>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-muted-foreground"
            onClick={() => refetchInsights()}
            disabled={isFetchingInsights}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetchingInsights ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        {isLoadingInsights ? (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            {[...Array(4)].map((_, i) => (
              <Card key={i} className="bg-card/50 border-border">
                <CardContent className="pt-4 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-5/6" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : insights && insights.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            {insights.map((insight, i) => (
              <InsightCard key={i} insight={insight} />
            ))}
          </div>
        ) : (
          <Card className="bg-card/50 border-border">
            <CardContent className="py-8 text-center text-muted-foreground text-sm">
              No insights available. Process some emails first, then click Refresh.
            </CardContent>
          </Card>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4 bg-card/50 backdrop-blur-sm border-border">
          <CardHeader>
            <CardTitle>Urgency Trends</CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
            {isLoadingUrgency ? (
              <Skeleton className="w-full h-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={urgencyTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--popover))", borderColor: "hsl(var(--border))", color: "hsl(var(--popover-foreground))" }} />
                  <Legend />
                  <Line type="monotone" dataKey="critical" stroke="hsl(var(--destructive))" strokeWidth={2} />
                  <Line type="monotone" dataKey="high" stroke="hsl(var(--chart-3))" strokeWidth={2} />
                  <Line type="monotone" dataKey="medium" stroke="hsl(var(--chart-1))" strokeWidth={2} />
                  <Line type="monotone" dataKey="low" stroke="hsl(var(--chart-2))" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-3 bg-card/50 backdrop-blur-sm border-border">
          <CardHeader>
            <CardTitle>Sentiment Analysis</CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
            {isLoadingSentiment ? (
              <Skeleton className="w-full h-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sentiment}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="count"
                    nameKey="sentiment"
                  >
                    {sentiment?.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--popover))", borderColor: "hsl(var(--border))", color: "hsl(var(--popover-foreground))" }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4 bg-card/50 backdrop-blur-sm border-border">
          <CardHeader>
            <CardTitle>Department Load</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingDepartments ? (
              <div className="space-y-2">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Department</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Escalations</TableHead>
                    <TableHead className="text-right">Urgent</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {departments?.map((dept) => (
                    <TableRow key={dept.department}>
                      <TableCell className="font-medium">{dept.department}</TableCell>
                      <TableCell className="text-right">{dept.total}</TableCell>
                      <TableCell className="text-right">{dept.escalations}</TableCell>
                      <TableCell className="text-right text-destructive font-medium">{dept.urgent}</TableCell>
                    </TableRow>
                  ))}
                  {departments?.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground h-24">
                        No data available
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-3 bg-card/50 backdrop-blur-sm border-border">
          <CardHeader>
            <CardTitle>Top Categories</CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
            {isLoadingCategories ? (
              <Skeleton className="w-full h-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categories} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                  <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis dataKey="category" type="category" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} width={100} />
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--popover))", borderColor: "hsl(var(--border))", color: "hsl(var(--popover-foreground))" }} />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function KpiCard({ title, value, icon: Icon, isLoading }: { title: string; value?: number; icon: any; isLoading: boolean }) {
  return (
    <Card className="bg-card/50 backdrop-blur-sm border-border">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-8 w-20" />
        ) : (
          <div className="text-2xl font-bold">{value !== undefined ? value.toLocaleString() : "0"}</div>
        )}
      </CardContent>
    </Card>
  );
}

const severityConfig = {
  info: { border: "border-l-primary", badge: "bg-primary/10 text-primary border-primary/20" },
  warning: { border: "border-l-amber-500", badge: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
  critical: { border: "border-l-destructive", badge: "bg-destructive/10 text-destructive border-destructive/20" },
};

const typeLabels: Record<string, string> = {
  trend: "Trend",
  recurring_issues: "Recurring Issues",
  department_activity: "Dept Activity",
  escalation_analysis: "Escalations",
};

function InsightCard({ insight }: { insight: AiInsight }) {
  const cfg = severityConfig[insight.severity] ?? severityConfig.info;
  return (
    <Card className={`bg-card/50 border-border border-l-4 ${cfg.border}`}>
      <CardContent className="pt-4 pb-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-semibold leading-tight">{insight.title}</p>
          <Badge variant="outline" className={`text-[10px] flex-shrink-0 ${cfg.badge}`}>
            {typeLabels[insight.type] ?? insight.type}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">{insight.insight}</p>
      </CardContent>
    </Card>
  );
}
