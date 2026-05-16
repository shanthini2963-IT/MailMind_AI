import { useState, useMemo } from "react";
import {
  useListEmails,
  useProcessEmail,
  useBatchProcessEmails,
  getListEmailsQueryKey,
} from "@workspace/api-client-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Search, Zap, Loader2, Bot, Info, RefreshCw, Mail, Sparkles, Copy, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import type { Email } from "@workspace/api-client-react/src/generated/api.schemas";

async function syncOutlook(userEmail: string, limit: number) {
  const res = await fetch("/api/outlook/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userEmail, limit }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Sync failed");
  return data as { imported: number; skipped: number; total: number };
}

export default function EmailsPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [urgency, setUrgency] = useState<string>("all");
  const [sentiment, setSentiment] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);
  const [syncDialogOpen, setSyncDialogOpen] = useState(false);
  const [syncEmail, setSyncEmail] = useState("");
  const [syncLimit, setSyncLimit] = useState("50");
  const [draftReply, setDraftReply] = useState<string | null>(null);
  const [isDraftLoading, setIsDraftLoading] = useState(false);
  const [draftCopied, setDraftCopied] = useState(false);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const syncMutation = useMutation({
    mutationFn: () => syncOutlook(syncEmail.trim(), parseInt(syncLimit) || 50),
    onSuccess: (result) => {
      toast({ title: `Outlook sync complete: ${result.imported} new emails imported, ${result.skipped} already present` });
      setSyncDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: getListEmailsQueryKey(queryParams) });
    },
    onError: (err: Error) => {
      toast({ title: `Sync failed: ${err.message}`, variant: "destructive" });
    },
  });

  const queryParams = useMemo(() => ({
    search: search || undefined,
    category: category !== "all" ? category : undefined,
    urgency: urgency !== "all" ? urgency : undefined,
    sentiment: sentiment !== "all" ? sentiment : undefined,
  }), [search, category, urgency, sentiment]);

  const { data, isLoading } = useListEmails(queryParams);
  const emails = data?.emails || [];

  const processEmailMutation = useProcessEmail({
    mutation: {
      onSuccess: () => {
        toast({ title: "Email processed successfully" });
        queryClient.invalidateQueries({ queryKey: getListEmailsQueryKey(queryParams) });
        if (selectedEmail) {
          // Soft refresh the selected email if it's open
          const updated = queryClient.getQueryData<any>(getListEmailsQueryKey(queryParams))?.emails?.find((e: any) => e.id === selectedEmail.id);
          if (updated) setSelectedEmail(updated);
        }
      },
      onError: () => {
        toast({ title: "Failed to process email", variant: "destructive" });
      }
    }
  });

  const batchProcessMutation = useBatchProcessEmails({
    mutation: {
      onSuccess: (result) => {
        toast({ title: `Batch processed: ${result.processed} success, ${result.failed} failed` });
        setSelectedIds(new Set());
        queryClient.invalidateQueries({ queryKey: getListEmailsQueryKey(queryParams) });
      },
      onError: () => {
        toast({ title: "Failed to batch process emails", variant: "destructive" });
      }
    }
  });

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(emails.map(e => e.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectOne = (id: number, checked: boolean) => {
    const newSet = new Set(selectedIds);
    if (checked) newSet.add(id);
    else newSet.delete(id);
    setSelectedIds(newSet);
  };

  const handleBatchProcess = () => {
    if (selectedIds.size === 0) return;
    batchProcessMutation.mutate({ data: { ids: Array.from(selectedIds) } });
  };

  const handleGenerateDraft = async (emailId: number) => {
    setIsDraftLoading(true);
    setDraftReply(null);
    try {
      const res = await fetch(`/api/emails/${emailId}/draft-reply`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setDraftReply(data.draft);
    } catch {
      toast({ title: "Failed to generate draft reply", variant: "destructive" });
    } finally {
      setIsDraftLoading(false);
    }
  };

  const handleCopyDraft = () => {
    if (draftReply) {
      navigator.clipboard.writeText(draftReply);
      setDraftCopied(true);
      setTimeout(() => setDraftCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-6 flex flex-col h-full">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Email Insights</h1>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => setSyncDialogOpen(true)}
            className="gap-2"
          >
            <Mail className="w-4 h-4" />
            Sync from Outlook
          </Button>
          {selectedIds.size > 0 && (
            <Button
              onClick={handleBatchProcess}
              disabled={batchProcessMutation.isPending}
              className="gap-2"
            >
              {batchProcessMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
              Batch Process ({selectedIds.size})
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4 bg-card/50 p-4 rounded-lg border border-border">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Search emails..." 
            className="pl-9 bg-background"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            <SelectItem value="Support">Support</SelectItem>
            <SelectItem value="Sales">Sales</SelectItem>
            <SelectItem value="Internal">Internal</SelectItem>
            <SelectItem value="Alert">Alert</SelectItem>
          </SelectContent>
        </Select>

        <Select value={urgency} onValueChange={setUrgency}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Urgency" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Urgency</SelectItem>
            <SelectItem value="Critical">Critical</SelectItem>
            <SelectItem value="High">High</SelectItem>
            <SelectItem value="Medium">Medium</SelectItem>
            <SelectItem value="Low">Low</SelectItem>
          </SelectContent>
        </Select>

        <Select value={sentiment} onValueChange={setSentiment}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Sentiment" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sentiment</SelectItem>
            <SelectItem value="Positive">Positive</SelectItem>
            <SelectItem value="Neutral">Neutral</SelectItem>
            <SelectItem value="Negative">Negative</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="border border-border rounded-md bg-card flex-1 overflow-hidden flex flex-col">
        <div className="overflow-auto flex-1">
          <Table>
            <TableHeader className="bg-muted/50 sticky top-0 z-10 backdrop-blur-sm">
              <TableRow>
                <TableHead className="w-[50px] text-center">
                  <Checkbox 
                    checked={emails.length > 0 && selectedIds.size === emails.length}
                    onCheckedChange={handleSelectAll}
                  />
                </TableHead>
                <TableHead>Sender</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Urgency</TableHead>
                <TableHead>Sentiment</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center h-24">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : emails.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center h-24 text-muted-foreground">
                    No emails found.
                  </TableCell>
                </TableRow>
              ) : (
                emails.map((email) => (
                  <TableRow 
                    key={email.id} 
                    className="cursor-pointer hover:bg-muted/30 transition-colors"
                    onClick={() => setSelectedEmail(email)}
                  >
                    <TableCell onClick={e => e.stopPropagation()} className="text-center">
                      <Checkbox 
                        checked={selectedIds.has(email.id)}
                        onCheckedChange={(checked) => handleSelectOne(email.id, checked as boolean)}
                      />
                    </TableCell>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {!email.isProcessed && <span className="w-2 h-2 rounded-full bg-primary" title="Unprocessed" />}
                        {email.sender}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[300px] truncate">{email.subject}</TableCell>
                    <TableCell><Badge variant="outline">{email.category || 'Unknown'}</Badge></TableCell>
                    <TableCell>
                      <UrgencyBadge urgency={email.urgency} />
                    </TableCell>
                    <TableCell>
                      <SentimentBadge sentiment={email.sentiment} />
                    </TableCell>
                    <TableCell className="text-muted-foreground whitespace-nowrap">
                      {format(new Date(email.receivedAt), "MMM d, h:mm a")}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <Sheet open={!!selectedEmail} onOpenChange={(open) => { if (!open) { setSelectedEmail(null); setDraftReply(null); } }}>
        <SheetContent className="sm:max-w-xl overflow-y-auto bg-card border-l-border">
          {selectedEmail && (
            <>
              <SheetHeader className="mb-6">
                <SheetTitle className="text-xl pr-8">{selectedEmail.subject}</SheetTitle>
                <SheetDescription>
                  From: {selectedEmail.sender} &lt;{selectedEmail.senderEmail}&gt; <br />
                  Received: {format(new Date(selectedEmail.receivedAt), "PPp")}
                </SheetDescription>
              </SheetHeader>

              {!selectedEmail.isProcessed ? (
                <div className="bg-muted/30 p-6 rounded-lg border border-border text-center flex flex-col items-center gap-4 my-6">
                  <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center text-primary">
                    <Bot className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold">Unprocessed Email</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      Process this email to extract insights, sentiment, and action items.
                    </p>
                  </div>
                  <Button 
                    onClick={() => processEmailMutation.mutate({ id: selectedEmail.id })}
                    disabled={processEmailMutation.isPending}
                    className="w-full mt-2"
                  >
                    {processEmailMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Zap className="w-4 h-4 mr-2" />}
                    Process with MailMind AI
                  </Button>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-card p-3 rounded border border-border">
                      <div className="text-xs text-muted-foreground mb-1">Urgency</div>
                      <UrgencyBadge urgency={selectedEmail.urgency} />
                    </div>
                    <div className="bg-card p-3 rounded border border-border">
                      <div className="text-xs text-muted-foreground mb-1">Sentiment</div>
                      <SentimentBadge sentiment={selectedEmail.sentiment} />
                    </div>
                    <div className="bg-card p-3 rounded border border-border">
                      <div className="text-xs text-muted-foreground mb-1">Category</div>
                      <Badge variant="outline">{selectedEmail.category || 'Unknown'}</Badge>
                    </div>
                    <div className="bg-card p-3 rounded border border-border">
                      <div className="text-xs text-muted-foreground mb-1">Department</div>
                      <div className="font-medium text-sm">{selectedEmail.department || 'Unknown'}</div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h4 className="text-sm font-semibold flex items-center gap-2">
                      <Bot className="w-4 h-4 text-primary" /> AI Summary
                    </h4>
                    <div className="bg-primary/5 border border-primary/20 p-4 rounded-md text-sm leading-relaxed">
                      {selectedEmail.summary || "No summary available."}
                    </div>
                  </div>

                  {selectedEmail.actionItems && selectedEmail.actionItems.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="text-sm font-semibold flex items-center gap-2">
                        <Zap className="w-4 h-4 text-amber-500" /> Action Items
                      </h4>
                      <ul className="space-y-2">
                        {selectedEmail.actionItems.map((item, i) => (
                          <li key={i} className="flex gap-2 text-sm items-start bg-card p-3 border border-border rounded-md">
                            <div className="w-5 h-5 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center text-xs flex-shrink-0 mt-0.5">
                              {i + 1}
                            </div>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* AI Draft Reply */}
              <div className="mt-6 pt-6 border-t border-border">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary" /> AI Draft Reply
                  </h4>
                  {draftReply && (
                    <button
                      onClick={handleCopyDraft}
                      className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
                    >
                      {draftCopied ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
                      {draftCopied ? "Copied" : "Copy"}
                    </button>
                  )}
                </div>
                {!draftReply ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-2"
                    onClick={() => handleGenerateDraft(selectedEmail.id)}
                    disabled={isDraftLoading}
                  >
                    {isDraftLoading ? (
                      <><Loader2 className="w-4 h-4 animate-spin" /> Generating draft...</>
                    ) : (
                      <><Sparkles className="w-4 h-4 text-primary" /> Generate AI Reply Draft</>
                    )}
                  </Button>
                ) : (
                  <div className="space-y-2">
                    <div className="bg-primary/5 border border-primary/20 p-4 rounded-md text-sm whitespace-pre-wrap leading-relaxed">
                      {draftReply}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs text-muted-foreground gap-1"
                      onClick={() => handleGenerateDraft(selectedEmail.id)}
                      disabled={isDraftLoading}
                    >
                      <RefreshCw className="w-3 h-3" /> Regenerate
                    </Button>
                  </div>
                )}
              </div>

              <div className="mt-6 pt-6 border-t border-border">
                <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <Info className="w-4 h-4 text-muted-foreground" /> Original Body
                </h4>
                <div className="bg-muted/20 p-4 rounded-md text-sm whitespace-pre-wrap font-mono text-muted-foreground">
                  {selectedEmail.body || "No body content available."}
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <Dialog open={syncDialogOpen} onOpenChange={setSyncDialogOpen}>
        <DialogContent className="sm:max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RefreshCw className="w-5 h-5 text-primary" />
              Sync from Outlook
            </DialogTitle>
            <DialogDescription>
              Import your latest emails directly from your Microsoft Outlook inbox via Microsoft Graph API.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="sync-email">Your Outlook email address</Label>
              <Input
                id="sync-email"
                type="email"
                placeholder="you@yourcompany.com"
                value={syncEmail}
                onChange={(e) => setSyncEmail(e.target.value)}
                className="bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sync-limit">Number of emails to import (max 100)</Label>
              <Input
                id="sync-limit"
                type="number"
                min={1}
                max={100}
                value={syncLimit}
                onChange={(e) => setSyncLimit(e.target.value)}
                className="bg-background"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Already-imported emails are skipped automatically. After sync, select unprocessed emails and use Batch Process to run AI analysis.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSyncDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending || !syncEmail.trim()}
              className="gap-2"
            >
              {syncMutation.isPending ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Syncing...</>
              ) : (
                <><RefreshCw className="w-4 h-4" /> Sync Now</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function UrgencyBadge({ urgency }: { urgency?: string | null }) {
  if (!urgency) return <Badge variant="outline">Unknown</Badge>;
  const lower = urgency.toLowerCase();
  
  if (lower === "critical") return <Badge className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Critical</Badge>;
  if (lower === "high") return <Badge className="bg-amber-600 text-white hover:bg-amber-700">High</Badge>;
  if (lower === "medium") return <Badge className="bg-primary/80 text-primary-foreground hover:bg-primary">Medium</Badge>;
  return <Badge className="bg-slate-500 text-white hover:bg-slate-600">Low</Badge>;
}

function SentimentBadge({ sentiment }: { sentiment?: string | null }) {
  if (!sentiment) return <Badge variant="outline">Unknown</Badge>;
  const lower = sentiment.toLowerCase();
  
  if (lower === "positive") return <Badge className="bg-green-600/20 text-green-500 hover:bg-green-600/30 border-green-600/20">Positive</Badge>;
  if (lower === "negative") return <Badge className="bg-red-600/20 text-red-500 hover:bg-red-600/30 border-red-600/20">Negative</Badge>;
  return <Badge className="bg-slate-500/20 text-slate-400 hover:bg-slate-500/30 border-slate-500/20">Neutral</Badge>;
}
