import { Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { AppTopNav } from "./AppTopNav";
import { ChatWidget } from "./ChatWidget";
import { AIAssistant } from "./AIAssistant";
import { CommandPalette } from "./CommandPalette";
import { NotificationBell } from "./NotificationBell";

export function AppLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const showAI = user?.role === "manager" || user?.role === "supervisor";

  return (
    <div className="min-h-screen bg-background">
      <AppTopNav />
      <main className="pt-14">
        <div className="p-4 md:p-6 lg:p-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
      <div className="no-print">
        <ChatWidget />
        {showAI && <AIAssistant />}
        <CommandPalette />
      </div>
    </div>
  );
}
