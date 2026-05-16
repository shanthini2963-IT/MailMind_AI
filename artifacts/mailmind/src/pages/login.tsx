import { useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/components/auth";
import { Loader2 } from "lucide-react";

function MicrosoftIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 21 21" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  );
}

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const { isAuthenticated, isLoading, login } = useAuth();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      setLocation("/dashboard");
    }
  }, [isAuthenticated, isLoading, setLocation]);

  const params = new URLSearchParams(window.location.search);
  const errorMsg = params.get("error");

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <div className="flex-1 flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-border bg-card shadow-2xl">
          <CardHeader className="text-center space-y-2 pb-8">
            <div className="w-12 h-12 rounded bg-primary mx-auto flex items-center justify-center text-primary-foreground font-bold text-xl mb-2">
              M
            </div>
            <CardTitle className="text-2xl font-bold tracking-tight">MailMind AI</CardTitle>
            <CardDescription className="text-muted-foreground">
              Sign in to your enterprise command center
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {errorMsg && (
              <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-4 py-3">
                Authentication error: {decodeURIComponent(errorMsg)}
              </div>
            )}
            {isLoading ? (
              <div className="flex items-center justify-center h-12">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <Button
                variant="outline"
                className="w-full h-12 bg-[#2F2F2F] hover:bg-[#3F3F3F] text-white border-[#3F3F3F] flex items-center justify-center gap-3"
                onClick={login}
              >
                <MicrosoftIcon className="w-5 h-5" />
                Sign in with Microsoft
              </Button>
            )}
            <div className="text-center text-xs text-muted-foreground mt-2">
              Protected by Microsoft Enterprise SSO
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
