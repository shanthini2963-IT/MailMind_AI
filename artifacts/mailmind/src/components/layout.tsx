import { Link, useLocation } from "wouter";
import { useAuth } from "./auth";
import { LayoutDashboard, Inbox, BarChart2, FileText, Bot, LogOut } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const navItems = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Email Insights", href: "/emails", icon: Inbox },
  { name: "Analytics", href: "/analytics", icon: BarChart2 },
  { name: "Reports", href: "/reports", icon: FileText },
  { name: "AI Assistant", href: "/ai-assistant", icon: Bot },
];

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { logout, user } = useAuth();

  const displayName = user?.displayName ?? "User";
  const displayEmail = user?.email ?? "";
  const initials = getInitials(displayName);

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <aside className="w-64 border-r border-border bg-sidebar flex flex-col">
        <div className="p-4 border-b border-border flex items-center gap-2">
          <div className="w-8 h-8 rounded bg-primary flex items-center justify-center text-primary-foreground font-bold">
            M
          </div>
          <span className="font-bold text-lg tracking-tight">MailMind AI</span>
        </div>

        <nav className="flex-1 overflow-y-auto p-2 space-y-1">
          {navItems.map((item) => {
            const isActive = location === item.href || location.startsWith(item.href + "/");
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${isActive ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"}`}
              >
                <item.icon className="w-4 h-4" />
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <Avatar className="w-8 h-8 rounded flex-shrink-0">
              <AvatarFallback className="rounded bg-secondary text-xs">{initials}</AvatarFallback>
            </Avatar>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-medium truncate">{displayName}</span>
              <span className="text-[10px] text-muted-foreground truncate">{displayEmail}</span>
            </div>
          </div>
          <button
            onClick={logout}
            className="text-muted-foreground hover:text-foreground p-1 rounded-md hover:bg-secondary transition-colors flex-shrink-0"
            title="Log out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden relative">
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </main>
    </div>
  );
}
