import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Shield, Zap, BarChart3, ChevronRight } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="px-6 py-4 flex items-center justify-between border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded bg-primary flex items-center justify-center text-primary-foreground font-bold">
            M
          </div>
          <span className="font-bold text-lg tracking-tight">MailMind AI</span>
        </div>
        <Link href="/login">
          <Button variant="secondary" size="sm">Login</Button>
        </Link>
      </header>

      <main className="flex-1">
        <section className="py-24 px-6 text-center max-w-4xl mx-auto flex flex-col items-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary/50 text-secondary-foreground text-xs font-medium mb-6 border border-border">
            <span className="flex w-2 h-2 rounded-full bg-primary"></span>
            Enterprise Email Intelligence
          </div>
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-white mb-6 leading-tight">
            Transforms unstructured enterprise communication into actionable business intelligence.
          </h1>
          <p className="text-xl text-muted-foreground mb-10 max-w-2xl">
            MailMind AI acts as your organization's central nervous system. Discover insights, detect urgencies, and drive actions from your email firehose.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/login">
              <Button size="lg" className="h-12 px-8 text-base">
                Get Started <ChevronRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
            <Button variant="outline" size="lg" className="h-12 px-8 text-base">
              Request Demo
            </Button>
          </div>
        </section>

        <section className="py-24 bg-card/30 border-y border-border">
          <div className="max-w-5xl mx-auto px-6 grid md:grid-cols-3 gap-12">
            <div className="flex flex-col gap-4">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary border border-primary/20">
                <Zap className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-semibold">Real-time Analysis</h3>
              <p className="text-muted-foreground">Every incoming email is processed by advanced LLMs to extract action items, detect sentiment, and categorize topics instantly.</p>
            </div>
            <div className="flex flex-col gap-4">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary border border-primary/20">
                <BarChart3 className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-semibold">Data-forward Insights</h3>
              <p className="text-muted-foreground">Stop guessing what's happening. View clear metrics on escalation rates, departmental loads, and critical communications.</p>
            </div>
            <div className="flex flex-col gap-4">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary border border-primary/20">
                <Shield className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-semibold">Enterprise Grade</h3>
              <p className="text-muted-foreground">Built for the demands of modern ops teams. Secure, authoritative, and capable of processing vast volumes of data calmly.</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="py-8 text-center text-sm text-muted-foreground border-t border-border">
        &copy; {new Date().getFullYear()} MailMind AI. All rights reserved.
      </footer>
    </div>
  );
}
