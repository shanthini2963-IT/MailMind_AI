import { useState, useRef, useEffect } from "react";
import { useAiChat } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Bot, Send, User, Loader2, Search } from "lucide-react";
import type { ChatMessage } from "@workspace/api-client-react/src/generated/api.schemas";

const SUGGESTIONS = [
  "What are the top recurring issues this month?",
  "Which department has the most escalations?",
  "Show me critical email trends",
  "Summarize sentiment for the latest product launch"
];

export default function AiAssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([{
    role: "assistant",
    content: "Hello Alex. I'm MailMind AI. I have full access to your organization's email intelligence. What would you like to know?"
  }]);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const chatMutation = useAiChat({
    mutation: {
      onSuccess: (data) => {
        setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
      },
      onError: () => {
        setMessages((prev) => [...prev, { role: "assistant", content: "I encountered an error accessing the intelligence data. Please try again." }]);
      }
    }
  });

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = (text: string) => {
    if (!text.trim() || chatMutation.isPending) return;

    const newHistory = [...messages, { role: "user", content: text }];
    setMessages(newHistory);
    setInput("");

    // The API expects history in a specific format, but we just pass the previous messages
    chatMutation.mutate({
      data: {
        message: text,
        history: messages.slice(-10) // Send last 10 messages for context
      }
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSend(input);
  };

  return (
    <div className="h-full flex flex-col max-w-4xl mx-auto">
      <div className="mb-4">
        <h1 className="text-3xl font-bold tracking-tight">AI Assistant</h1>
        <p className="text-muted-foreground mt-1">Query your enterprise email intelligence using natural language.</p>
      </div>

      <Card className="flex-1 flex flex-col bg-card border-border overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 space-y-6" ref={scrollRef}>
          {messages.map((msg, i) => (
            <div key={i} className={`flex gap-4 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
              <Avatar className={`w-8 h-8 rounded border border-border shrink-0 ${msg.role === "user" ? "bg-secondary text-secondary-foreground" : "bg-primary text-primary-foreground"}`}>
                <AvatarFallback className="rounded bg-transparent">
                  {msg.role === "user" ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </AvatarFallback>
              </Avatar>
              <div className={`flex flex-col max-w-[80%] ${msg.role === "user" ? "items-end" : "items-start"}`}>
                <div className="text-xs text-muted-foreground mb-1 font-medium px-1">
                  {msg.role === "user" ? "You" : "MailMind AI"}
                </div>
                <div 
                  className={`p-3 rounded-lg text-sm whitespace-pre-wrap leading-relaxed shadow-sm
                    ${msg.role === "user" 
                      ? "bg-secondary text-secondary-foreground" 
                      : "bg-muted/50 text-foreground border border-border"}`}
                >
                  {msg.content}
                </div>
              </div>
            </div>
          ))}
          {chatMutation.isPending && (
            <div className="flex gap-4">
              <Avatar className="w-8 h-8 rounded bg-primary text-primary-foreground border border-border">
                <AvatarFallback className="rounded bg-transparent">
                  <Bot className="w-4 h-4" />
                </AvatarFallback>
              </Avatar>
              <div className="flex items-center gap-2 text-muted-foreground text-sm p-3">
                <Loader2 className="w-4 h-4 animate-spin" /> analyzing intelligence...
              </div>
            </div>
          )}
        </div>

        <div className="p-4 bg-muted/20 border-t border-border space-y-4">
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((suggestion) => (
              <Button 
                key={suggestion} 
                variant="outline" 
                size="sm" 
                className="text-xs bg-card hover:bg-secondary border-border h-8 rounded-full"
                onClick={() => handleSend(suggestion)}
                disabled={chatMutation.isPending}
              >
                <Search className="w-3 h-3 mr-1.5 text-muted-foreground" />
                {suggestion}
              </Button>
            ))}
          </div>
          <form onSubmit={handleSubmit} className="relative flex items-center gap-2">
            <div className="relative flex-1">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about your organization's email intelligence..."
                className="pr-12 h-12 bg-background border-border"
                disabled={chatMutation.isPending}
              />
              <Button 
                type="submit" 
                size="icon" 
                className="absolute right-1.5 top-1.5 h-9 w-9" 
                disabled={!input.trim() || chatMutation.isPending}
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </form>
        </div>
      </Card>
    </div>
  );
}
