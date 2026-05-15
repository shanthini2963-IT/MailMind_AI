import { useState } from "react";
import { useListReports, useGenerateReport, getListReportsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { format } from "date-fns";
import { FileText, Download, Plus, Loader2, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function ReportsPage() {
  const { data: reports, isLoading } = useListReports();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  // Form State
  const [reportName, setReportName] = useState("");
  const [reportType, setReportType] = useState("Weekly Analytics");
  const [department, setDepartment] = useState("all");

  const generateMutation = useGenerateReport({
    mutation: {
      onSuccess: () => {
        toast({ title: "Report generation started" });
        setOpen(false);
        queryClient.invalidateQueries({ queryKey: getListReportsQueryKey() });
      },
      onError: () => {
        toast({ title: "Failed to generate report", variant: "destructive" });
      }
    }
  });

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportName.trim()) {
      toast({ title: "Report name is required", variant: "destructive" });
      return;
    }
    
    generateMutation.mutate({
      data: {
        reportName,
        reportType,
        department: department !== "all" ? department : undefined,
      }
    });
  };

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: getListReportsQueryKey() });
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
          <p className="text-muted-foreground mt-1">Generate and download analytical reports.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={handleRefresh} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="w-4 h-4" /> New Report
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Generate Report</DialogTitle>
                <DialogDescription>
                  Create a new analytical report. It may take a few moments to compile.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleGenerate} className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Report Name</Label>
                  <Input 
                    id="name" 
                    value={reportName} 
                    onChange={(e) => setReportName(e.target.value)} 
                    placeholder="e.g. Q3 Customer Success Review"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="type">Report Type</Label>
                  <Select value={reportType} onValueChange={setReportType}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Weekly Analytics">Weekly Analytics</SelectItem>
                      <SelectItem value="Unresolved Escalations">Unresolved Escalations</SelectItem>
                      <SelectItem value="Department Report">Department Report</SelectItem>
                      <SelectItem value="Urgent Communications">Urgent Communications</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="department">Department Filter</Label>
                  <Select value={department} onValueChange={setDepartment}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Departments</SelectItem>
                      <SelectItem value="Support">Support</SelectItem>
                      <SelectItem value="Sales">Sales</SelectItem>
                      <SelectItem value="Engineering">Engineering</SelectItem>
                      <SelectItem value="HR">HR</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <DialogFooter className="pt-4">
                  <Button type="submit" disabled={generateMutation.isPending} className="w-full">
                    {generateMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Generate Report
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card className="bg-card border-border">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Report Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Date Created</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center h-24">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : reports?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center h-24 text-muted-foreground">
                    No reports generated yet.
                  </TableCell>
                </TableRow>
              ) : (
                reports?.map((report) => (
                  <TableRow key={report.id}>
                    <TableCell className="font-medium flex items-center gap-2">
                      <FileText className="w-4 h-4 text-primary" />
                      {report.reportName}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{report.reportType}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {format(new Date(report.createdAt), "MMM d, yyyy h:mm a")}
                    </TableCell>
                    <TableCell>
                      {report.status === "completed" ? (
                        <Badge className="bg-green-600/20 text-green-500 border-green-600/20 hover:bg-green-600/30">Ready</Badge>
                      ) : (
                        <Badge variant="outline" className="text-amber-500 border-amber-500/30 bg-amber-500/10">
                          <Loader2 className="w-3 h-3 mr-1 animate-spin" /> Pending
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {report.status === "completed" && report.downloadUrl ? (
                        <a href={report.downloadUrl} download target="_blank" rel="noreferrer">
                          <Button variant="ghost" size="sm" className="gap-2">
                            <Download className="w-4 h-4" /> Download
                          </Button>
                        </a>
                      ) : (
                        <Button variant="ghost" size="sm" disabled className="opacity-50 gap-2">
                          <Download className="w-4 h-4" /> Download
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
