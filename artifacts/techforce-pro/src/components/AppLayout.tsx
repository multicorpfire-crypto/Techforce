import { Outlet } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { AppSidebar } from "./AppSidebar";
import { ChatWidget } from "./ChatWidget";
import { AIAssistant } from "./AIAssistant";
import { Flame } from "lucide-react";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "./ui/sidebar";

export function AppLayout() {
  const { user } = useAuth();
  const showAI = user?.role === "manager" || user?.role === "supervisor";

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="bg-background">
        {/* Mobile top bar */}
        <header className="flex h-14 items-center gap-3 px-4 md:hidden border-b border-border/60 bg-card sticky top-0 z-10">
          <SidebarTrigger className="text-foreground" />
          <div className="flex items-center gap-2">
            <div className="size-6 rounded-md bg-primary flex items-center justify-center">
              <Flame className="size-3.5 text-primary-foreground" />
            </div>
            <span className="font-semibold text-sm text-foreground">TechForce Pro</span>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6 lg:p-8">
          <Outlet />
        </main>
      </SidebarInset>
      <ChatWidget />
      {showAI && <AIAssistant />}
    </SidebarProvider>
  );
}
